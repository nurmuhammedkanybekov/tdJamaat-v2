import React, { useContext, useState } from 'react';
import { AppContext } from './context';
import { createPortal } from 'react-dom';
import { go } from './route';
import { SALAWAT_IDS } from './practice';
import { loadZikr, saveZikr } from '../utils/zikr';
import type { ZikrStore } from '../utils/zikr';
import { CountFixer } from './CountFixer';
import { Check, Copy } from 'lucide-react';
import { figure, t, getLang } from '../i18n';
import { formatWeekRange } from '../utils/weekDates';
import type { WeekTotals } from './practice';
import { weekText } from './useWeekTotals';

export const MyWeek: React.FC<{ totals: WeekTotals; synced?: boolean }> = ({ totals, synced }) => {
    const [copied, setCopied] = useState(false);
    const staff = useContext(AppContext).signedIn;
    const rows: Array<[string, string, number]> = [
        ['СВТ', t('Салават'), totals.salawat],
        ['ИСТГ', t('Истигфар, зикир'), totals.zikr],
        ['ТСП', t('Тасбихат'), totals.tasbihat],
        ['К-К', t('Куран (бет)'), totals.pages]
    ];
    const share = async () => {
        try { await navigator.clipboard.writeText(weekText(totals)); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch {}
    };
    return (
        <div>
            <ul>
                {rows.map(([code, name, value]) => (
                    <li key={code} className="flex items-baseline gap-3 py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
                        {getLang() === 'ky' && <span className="w-12 text-[0.78rem] font-semibold tracking-[0.08em]" style={{ color: 'var(--text-muted)' }}>{code}</span>}
                        <span className="text-[0.95rem]" style={{ color: 'var(--text-secondary)' }}>{name}</span>
                        <span className="leader" />
                        <span className="font-display text-[1.45rem] tabular leading-none" style={{ color: value > 0 ? 'var(--text-primary)' : 'var(--text-muted)' }}>{value}</span>
                    </li>
                ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
                <span className="text-[0.8rem]" style={{ color: 'var(--text-muted)' }}>{t('{0} · бейшембиден шаршембиге', formatWeekRange(totals.start, totals.end))}{synced && <><br />{t('Бул сандарды капитаныңыз да көрөт.')}</>}</span>
                {!synced && staff && <button className="btn btn-ghost" onClick={share}>{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? t('Көчүрүлдү') : t('Капитанга көчүрүү')}</button>}
            </div>
        </div>
    );
};

export const CopyWeek: React.FC<{ totals: WeekTotals }> = ({ totals }) => {
    const [copied, setCopied] = useState(false);
    const staff = useContext(AppContext).signedIn;
    const share = async () => {
        try { await navigator.clipboard.writeText(weekText(totals)); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch {}
    };
    if (!staff) return null;
    return (
        <button className="inline-flex items-center gap-1.5 py-2 text-[0.72rem] tracking-[0.16em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: copied ? 'var(--gold)' : 'var(--text-secondary)' }} onClick={share}>
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? t('Көчүрүлдү') : t('Капитанга көчүрүү')}
        </button>
    );
};

export const WeekCard: React.FC<{ totals: WeekTotals; synced: boolean; zikrToday: number }> = ({ totals, synced, zikrToday }) => {
    const [fixing, setFixing] = useState(false);
    const staff = useContext(AppContext).signedIn;
    const [, bump] = useState(0);
    const zikr = loadZikr();
    const plan = zikr.weekPlan ?? {};
    const salawatPlan = Object.entries(plan).filter(([id]) => SALAWAT_IDS.has(id)).reduce((n, [, v]) => n + v, 0);
    const zikrPlan = Object.entries(plan).filter(([id]) => !SALAWAT_IDS.has(id)).reduce((n, [, v]) => n + v, 0);
    const rows = [
        { key: 'svt', name: t('Салават'), total: totals.salawat, plan: salawatPlan, to: '#/zikr/salawat' },
        { key: 'istg', name: t('Зикир'), total: totals.zikr, plan: zikrPlan, to: '#/zikr' },
        { key: 'tsp', name: t('Тасбихат'), total: totals.tasbihat, plan: 35, to: '#/tasbihat' },
        { key: 'kk', name: t('Куран'), total: totals.pages, plan: 0, to: '#/quran' }
    ];
    return (
        <div className="wk7">
            <div className="wkn">
                {rows.map(r => (
                    <button type="button" key={r.key} onClick={() => go(r.to)}>
                        <b className="font-display tabular" data-zero={!r.total || undefined} data-long={figure(r.total).length > 4 || undefined}>{figure(r.total)}</b>
                        <span>{r.name}</span>
                        <small className="tabular">{r.plan > 0 ? (r.total >= r.plan ? t('план толду') : t('{0} ичинен', figure(r.plan))) : r.key === 'kk' ? t('бет') : ' '}</small>
                        <span className="hl" aria-hidden="true"><i style={{ width: `${r.plan > 0 ? Math.min(100, (r.total / r.plan) * 100) : 0}%` }} /></span>
                    </button>
                ))}
            </div>
            <div className="wk7-foot">
                <span>{synced && !staff ? <em>{t('Бул сандарды капитаныңыз да көрөт.')}</em> : t('{0}, бүгүн {1} зикир', formatWeekRange(totals.start, totals.end), figure(zikrToday))}</span>
                <span className="wk7-acts">
                    <button type="button" onClick={() => setFixing(true)}>{t('Оңдоо')}</button>
                    {!synced && <CopyWeek totals={totals} />}
                </span>
            </div>
            {fixing && createPortal(<CountFixer store={zikr} update={(fn: (s: ZikrStore) => ZikrStore) => { saveZikr(fn(loadZikr())); bump(n => n + 1); window.dispatchEvent(new Event('tdjamaat-practice')); }} onClose={() => { setFixing(false); bump(n => n + 1); }} />, document.body)}
        </div>
    );
};
