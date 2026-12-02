// "My week": what this phone counted in the jamaat week (Thursday → Wednesday),
// in the captain's own terms — СВТ, ИСТГ, ТСП, Куран pages — with one tap to
// copy it into a message to the captain.
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { PenLine } from 'lucide-react';
import { go } from './route';
import { loadPractice, SALAWAT_IDS } from './practice';
import { dayKey, loadZikr, saveZikr } from '../utils/zikr';
import type { ZikrStore } from '../utils/zikr';
import { CountFixer } from './CountFixer';
import { Check, Copy } from 'lucide-react';
import { t, getLang } from '../i18n';
import { formatWeekRange } from '../utils/weekDates';
import type { WeekTotals } from './practice';
import { weekText } from './useWeekTotals';

export const MyWeek: React.FC<{ totals: WeekTotals; synced?: boolean }> = ({ totals, synced }) => {
    const [copied, setCopied] = useState(false);
    const rows: Array<[string, string, number]> = [
        ['СВТ', t('Салават'), totals.salawat],
        ['ИСТГ', t('Истигфар, зикир'), totals.zikr],
        ['ТСП', t('Тасбихат'), totals.tasbihat],
        ['К-К', t('Куран (бет)'), totals.pages]
    ];
    const share = async () => {
        try { await navigator.clipboard.writeText(weekText(totals)); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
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
                <span className="text-[0.8rem]" style={{ color: 'var(--text-muted)' }}>{t('{0} · бейшембиден шаршембиге', formatWeekRange(totals.start, totals.end))}{synced && <><br />{t('Капитаныңыз бул сандарды өзү көрөт.')}</>}</span>
                {/* Synced (a member signed in, or a captain who is their own person):
                    the numbers reach the form by themselves — no copying. */}
                {!synced && <button className="btn btn-ghost" onClick={share}>{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? t('Көчүрүлдү') : t('Капитанга көчүрүү')}</button>}
            </div>
        </div>
    );
};

/** Just the button: the week as a message for the captain. */
export const CopyWeek: React.FC<{ totals: WeekTotals }> = ({ totals }) => {
    const [copied, setCopied] = useState(false);
    const share = async () => {
        try { await navigator.clipboard.writeText(weekText(totals)); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
    };
    return (
        <button className="inline-flex items-center gap-1.5 py-2 text-[0.72rem] tracking-[0.16em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: copied ? 'var(--gold)' : 'var(--text-secondary)' }} onClick={share}>
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? t('Көчүрүлдү') : t('Капитанга көчүрүү')}
        </button>
    );
};

/** My week on My Day: four lines (salawat, dhikr, tasbihat, Quran pages),
 *  each with the seven days Thursday → Wednesday as small marks, the total,
 *  and the week's plan when there is one. A miscount is fixed in one tap
 *  (the dhikr counts of any of the last days), the rest open their page. */
export const WeekCard: React.FC<{ totals: WeekTotals; synced: boolean; zikrToday: number }> = ({ totals, synced, zikrToday }) => {
    const [fixing, setFixing] = useState(false);
    const [, bump] = useState(0);
    const zikr = loadZikr(), practice = loadPractice();
    const days = useMemo(() => { const [y, m, d] = totals.start.split('-').map(Number); return Array.from({ length: 7 }, (_, i) => new Date(y, m - 1, d + i, 12)); }, [totals.start]);
    const todayKey = dayKey(new Date());
    const per = (fn: (k: string) => number) => days.map(d => fn(dayKey(d)));
    const sumOf = (k: string, pick: (id: string) => boolean) => Object.entries(zikr.days[k] ?? {}).reduce((n, [id, v]) => n + (pick(id) ? v : 0), 0);
    const plan = zikr.weekPlan ?? {};
    const salawatPlan = Object.entries(plan).filter(([id]) => SALAWAT_IDS.has(id)).reduce((n, [, v]) => n + v, 0);
    const zikrPlan = Object.entries(plan).filter(([id]) => !SALAWAT_IDS.has(id)).reduce((n, [, v]) => n + v, 0);
    const rows = [
        { key: 'svt', code: 'СВТ', name: t('Салават'), total: totals.salawat, plan: salawatPlan, days: per(k => sumOf(k, id => SALAWAT_IDS.has(id))), to: '#/zikr/salawat' },
        { key: 'istg', code: 'ИСТГ', name: t('Зикир'), total: totals.zikr, plan: zikrPlan, days: per(k => sumOf(k, id => !SALAWAT_IDS.has(id))), to: '#/zikr' },
        { key: 'tsp', code: 'ТСП', name: t('Тасбихат'), total: totals.tasbihat, plan: 35, days: per(k => (practice.tasbihat[k] ?? []).length), to: '#/tasbihat' },
        { key: 'kk', code: 'К-К', name: t('Куран, бет'), total: totals.pages, plan: 0, days: per(k => (practice.pages[k] ?? []).length), to: '#/quran' }
    ];
    const WD = [t('Жш'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];
    const dayNo = Math.min(7, days.findIndex(d => dayKey(d) === todayKey) + 1 || 7);
    return (
        <div className="wkc">
            <div className="wkc-days" aria-hidden="true">
                <span />
                {days.map((d, i) => <small key={i} data-today={dayKey(d) === todayKey || undefined}>{WD[d.getDay()]}</small>)}
                <span />
            </div>
            <ul>
                {rows.map(r => {
                    const max = Math.max(1, ...r.days);
                    const pct = r.plan ? Math.min(1, r.total / r.plan) : 0;
                    return (
                        <li key={r.key}>
                            <button type="button" className="wkc-row" onClick={() => go(r.to)}>
                                <span className="wkc-name"><b>{r.name}</b>{getLang() === 'ky' && <small>{r.code}</small>}</span>
                                {r.days.map((v, i) => {
                                    const future = dayKey(days[i]) > todayKey;
                                    return <i key={i} className="wkc-cell" data-future={future || undefined} data-today={dayKey(days[i]) === todayKey || undefined} title={String(v)}><em style={{ height: `${v ? 18 + (v / max) * 82 : 0}%` }} /></i>;
                                })}
                                <span className="wkc-n">
                                    <b className="font-display tabular" data-zero={r.total === 0 || undefined}>{r.total.toLocaleString()}</b>
                                    {r.plan > 0 && <small className="tabular">/ {r.plan.toLocaleString()}</small>}
                                    {r.plan > 0 && <span className="wkc-bar"><i style={{ width: `${pct * 100}%` }} /></span>}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
            <div className="wkc-foot">
                <span>{t('{0}-күн / 7 · бүгүн {1} зикир', dayNo, zikrToday)}{synced ? <><br /><em>{t('Капитаныңыз бул сандарды өзү көрөт.')}</em></> : null}</span>
                <span className="wkc-acts">
                    <button type="button" onClick={() => setFixing(true)}><PenLine className="w-3.5 h-3.5" />{t('Оңдоо')}</button>
                    {!synced && <CopyWeek totals={totals} />}
                </span>
            </div>
            {fixing && createPortal(<CountFixer store={zikr} update={(fn: (s: ZikrStore) => ZikrStore) => { saveZikr(fn(loadZikr())); bump(n => n + 1); window.dispatchEvent(new Event('tdjamaat-practice')); }} onClose={() => { setFixing(false); bump(n => n + 1); }} />, document.body)}
        </div>
    );
};
