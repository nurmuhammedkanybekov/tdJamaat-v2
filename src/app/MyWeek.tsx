// "My week": what this phone counted in the jamaat week (Thursday → Wednesday),
// in the captain's own terms — СВТ, ИСТГ, ТСП, Куран pages — with one tap to
// copy it into a message to the captain.
import React, { useContext, useMemo, useState } from 'react';
import { AppContext } from './context';
import { createPortal } from 'react-dom';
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
    // Copying for a captain only means something inside the jamaat (a staff
    // login); a visitor or a personal account is not told about captains.
    const staff = useContext(AppContext).signedIn;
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
                <span className="text-[0.8rem]" style={{ color: 'var(--text-muted)' }}>{t('{0} · бейшембиден шаршембиге', formatWeekRange(totals.start, totals.end))}{synced && <><br />{t('Бул сандарды капитаныңыз да көрөт.')}</>}</span>
                {/* Synced (a member signed in, or a captain who is their own person):
                    the numbers reach the form by themselves — no copying. */}
                {!synced && staff && <button className="btn btn-ghost" onClick={share}>{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? t('Көчүрүлдү') : t('Капитанга көчүрүү')}</button>}
            </div>
        </div>
    );
};

/** Just the button: the week as a message for the captain. */
export const CopyWeek: React.FC<{ totals: WeekTotals }> = ({ totals }) => {
    const [copied, setCopied] = useState(false);
    const staff = useContext(AppContext).signedIn;
    const share = async () => {
        try { await navigator.clipboard.writeText(weekText(totals)); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
    };
    if (!staff) return null;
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
    const dayNo = Math.min(7, days.findIndex(d => dayKey(d) === todayKey) + 1 || 7);
    return (
        <div className="wk7">
            {/* The week itself: seven marks, gold on a day something was kept,
                hollow on a day gone without; today ringed. */}
            <ol className="wk7-days" aria-label={t('{0}-күн / 7', dayNo)}>
                {days.map((d, i) => <li key={i} data-past={(i < dayNo && rows.some(r => r.days[i] > 0)) || undefined} data-empty={(i < dayNo - 1 && !rows.some(r => r.days[i] > 0)) || undefined} data-today={i === dayNo - 1 || undefined}><i /><small>{[t('Жк'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')][d.getDay()]}</small></li>)}
            </ol>
            <div className="wk7-figs">
                {rows.map(r => {
                    const max = Math.max(1, ...r.days);
                    return (
                        <button key={r.key} type="button" className="wk7-fig" onClick={() => go(r.to)}>
                            <b className="font-display tabular" data-zero={r.total === 0 || undefined}>{r.total.toLocaleString()}</b>
                            <span className="wk7-name">{r.name}{r.plan > 0 && <em className="tabular"> / {r.plan.toLocaleString()}{r.total >= r.plan && ' ✓'}</em>}</span>
                            {/* how far toward the week's plan, as one gold hairline */}
                            {r.plan > 0 && <span className="wk7-bar" data-met={r.total >= r.plan || undefined} aria-hidden="true"><i style={{ width: `${Math.min(100, (r.total / r.plan) * 100)}%` }} /></span>}
                            {/* the seven days under the number, as fine strokes */}
                            <span className="wk7-spark" data-none={r.total === 0 || undefined} aria-hidden="true">{r.days.map((v, i) => <i key={i} data-future={i >= dayNo || undefined} style={{ height: `${v ? 25 + (v / max) * 75 : 0}%` }} />)}</span>
                        </button>
                    );
                })}
            </div>
            <div className="wk7-foot">
                <span>{synced ? <em>{t('Бул сандарды капитаныңыз да көрөт.')}</em> : t('Бүгүн {0} зикир', zikrToday)}</span>
                <span className="wk7-acts">
                    <button type="button" onClick={() => setFixing(true)}>{t('Оңдоо')}</button>
                    {!synced && <CopyWeek totals={totals} />}
                </span>
            </div>
            {fixing && createPortal(<CountFixer store={zikr} update={(fn: (s: ZikrStore) => ZikrStore) => { saveZikr(fn(loadZikr())); bump(n => n + 1); window.dispatchEvent(new Event('tdjamaat-practice')); }} onClose={() => { setFixing(false); bump(n => n + 1); }} />, document.body)}
        </div>
    );
};
