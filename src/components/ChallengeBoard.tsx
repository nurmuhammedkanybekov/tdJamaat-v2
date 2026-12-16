// The month challenge across the jamaat, for the admin and the captains: who
// chose which level, and how each house is going against where it should be
// by today. One request for the whole month; a house opens to its people
// (the same rows the captain sees on the plans page), where the captain of
// that house (or the admin) may change a person's targets.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useToday } from '../hooks/useNow';
import { ChevronDown } from 'lucide-react';
import { t } from '../i18n';
import type { Challenge, Level } from '../utils/challenges';
import { LEVELS, LEVEL_NAME, MONTH_NAME, currentChallenge, expectedPct, linesOf, overall } from '../utils/challenges';
import { fetchChallenges } from '../services/challengeService';
import { loadCalendar } from '../app/fasting';
import { ChallengeDesk, LevelMark } from './MonthChallenge';
import type { RoundRow } from '../services/tahajjudService';
import { fetchRounds } from '../services/tahajjudService';
import { ruleOf } from '../utils/tahajjud';

interface House { id: string; name: string; members: Array<{ id: string; name: string }> }

/** `selfId`: a captain's own person (whose level only the admin changes). */
export const ChallengeBoard: React.FC<{ houses: House[]; ownHouse: string | null; admin: boolean; selfId?: string | null }> = ({ houses, ownHouse, admin, selfId }) => {
    const offset = useMemo(() => loadCalendar().offset, []);
    const today = useToday();
    const cur = useMemo(() => currentChallenge(today, offset), [today, offset]);
    const span = cur?.span ?? null;
    const [all, setAll] = useState<Challenge[] | null>(null);
    const [open, setOpen] = useState<string | null>(ownHouse);
    const reload = useCallback(() => {
        if (!span) return;
        fetchChallenges([span.key]).then(x => setAll(x ?? null)).catch(() => setAll(null));
    }, [span]);
    useEffect(() => { reload(); }, [reload]);
    if (!cur || !span || all === null || !houses.length) return null;

    const day = cur.state === 'now' ? cur.day : 0;
    const should = day ? expectedPct(day, span.days) : 0;
    const byId = new Map(all.map(c => [c.memberId, c]));
    const pctOf = (c: Challenge) => overall(linesOf(c, span, day));
    const rows = houses.map(h => {
        const mine = h.members.map(m => byId.get(m.id)).filter((c): c is Challenge => !!c);
        const avg = mine.length ? Math.round(mine.reduce((s, c) => s + pctOf(c), 0) / mine.length) : 0;
        const levels = Object.fromEntries(LEVELS.map(l => [l, mine.filter(c => c.level === l).length])) as Record<Level, number>;
        return { h, chosen: mine.length, total: h.members.length, avg, levels };
    });
    const everyone = houses.reduce((s, h) => s + h.members.length, 0);
    const chosen = rows.reduce((s, r) => s + r.chosen, 0);
    const counted = rows.filter(r => r.chosen);
    const jamaatAvg = counted.length ? Math.round(counted.reduce((s, r) => s + r.avg * r.chosen, 0) / Math.max(1, chosen)) : 0;
    const levelsAll = Object.fromEntries(LEVELS.map(l => [l, rows.reduce((s, r) => s + r.levels[l], 0)])) as Record<Level, number>;
    // The captain's own house first, then the houses by how they are going.
    const order = [...rows].sort((a, b) => (a.h.id === ownHouse ? -1 : b.h.id === ownHouse ? 1 : day ? b.avg - a.avg : b.chosen / Math.max(1, b.total) - a.chosen / Math.max(1, a.total)));

    return (
        <section className="mcb" aria-label={t('{0} чакырыгы', MONTH_NAME[span.month]())}>
            <div className="mcb-h">
                <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('{0} чакырыгы', MONTH_NAME[span.month]())} · {t('Жамаат')}</span>
                <span className="mcb-when tabular">{day ? t('{0}-күн · {1} күн калды', day, cur.daysLeft) : t('{0} күндөн кийин башталат', cur.daysLeft)}</span>
            </div>
            <dl className="mcb-facts">
                <div><dt>{t('Тандады')}</dt><dd className="font-display tabular">{chosen}<small> / {everyone}</small></dd></div>
                <div>
                    <dt>{t('Деңгээлдер')}</dt>
                    <dd className="mcb-lv">{LEVELS.map(l => <span key={l} title={LEVEL_NAME[l]()}><LevelMark level={l} size={10} /><b className="tabular">{levelsAll[l]}</b></span>)}</dd>
                </div>
                {day > 0
                    ? <div><dt>{t('Орточо')}</dt><dd className="font-display tabular" style={{ color: jamaatAvg >= should ? 'var(--gold)' : 'var(--text-primary)' }}>{jamaatAvg}<small>% / {should}%</small></dd></div>
                    : <div><dt>{t('Тандай элек')}</dt><dd className="font-display tabular">{everyone - chosen}</dd></div>}
            </dl>
            <ul className="mcb-list">
                {order.map(r => {
                    const isOpen = open === r.h.id;
                    const canAct = admin || r.h.id === ownHouse;
                    return (
                        <li key={r.h.id} data-open={isOpen || undefined} data-own={r.h.id === ownHouse || undefined}>
                            <button type="button" className="mcb-row" onClick={() => setOpen(isOpen ? null : r.h.id)} aria-expanded={isOpen}>
                                <span className="mcb-name font-display">{r.h.name}</span>
                                <span className="mcb-lvs" aria-label={LEVELS.map(l => `${LEVEL_NAME[l]()} ${r.levels[l]}`).join(', ')}>
                                    {LEVELS.map(l => r.levels[l] ? <span key={l}><LevelMark level={l} size={8} /><small className="tabular">{r.levels[l]}</small></span> : null)}
                                </span>
                                {day > 0 && r.chosen > 0
                                    ? <span className="mcb-meter" aria-hidden="true"><i style={{ width: `${r.avg}%` }} /><u style={{ left: `${should}%` }} /></span>
                                    : <span className="mcb-meter is-empty" aria-hidden="true" />}
                                <b className="mcb-v tabular" data-behind={(day > 0 && r.chosen > 0 && r.avg < should) || undefined}>
                                    {day > 0 && r.chosen > 0 ? `${r.avg}%` : `${r.chosen}/${r.total}`}
                                </b>
                                <ChevronDown className="mcb-chev w-4 h-4" aria-hidden="true" />
                            </button>
                            {isOpen && (
                                <div className="mcb-open">
                                    <ChallengeDesk people={r.h.members} canAct={canAct} list={all} onChanged={reload} bare selfId={selfId} />
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};

/* ── The Tahajjud forty across the jamaat ─────────────────────────────── */

const dayK = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusDays = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); return dayK(new Date(y, m - 1, d + n)); };
const daysFrom = (a: string, b: string) => { const [y1, m1, d1] = a.split('-').map(Number); const [y2, m2, d2] = b.split('-').map(Number); return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86400000); };

/** Who joined the round on now (or the coming one), and how each house goes:
 *  the nights against forty, and against where they should be by today. */
export const TahajjudBoard: React.FC<{ houses: House[]; ownHouse: string | null }> = ({ houses, ownHouse }) => {
    const [rows, setRows] = useState<RoundRow[] | null | 'off'>(null);
    const [open, setOpen] = useState<string | null>(ownHouse);
    const today = dayK(new Date());
    useEffect(() => { fetchRounds(plusDays(today, -120)).then(r => setRows(r ?? 'off')).catch(() => setRows('off')); }, [today]);
    if (rows === null || rows === 'off' || !houses.length) return null;
    // The round: the one running today, else the coming one, else the last.
    const starts = [...new Set(rows.map(r => r.start))].sort();
    const offset = loadCalendar().offset;
    const running = starts.filter(s => s <= today && plusDays(s, ruleOf(s, offset).span - 1) >= today).pop();
    const start = running ?? starts.find(s => s > today) ?? starts[starts.length - 1];
    if (!start) return null;
    // The round's own rule: seventy of the holy months' ninety, or the older forty of sixty.
    const { goal: TH_GOAL, span: TH_SPAN } = ruleOf(start, offset);
    const these = rows.filter(r => r.start === start);
    const byMember = new Map(these.map(r => [r.memberId, r.nights.length]));
    const day = today < start ? 0 : Math.min(TH_SPAN, daysFrom(start, today) + 1);
    const should = Math.round((TH_GOAL * day) / TH_SPAN);
    const everyone = houses.reduce((n, h) => n + h.members.length, 0);
    const joined = these.length;
    const avg = joined ? Math.round(these.reduce((n, r) => n + r.nights.length, 0) / joined) : 0;
    const won = these.filter(r => r.nights.length >= TH_GOAL).length;
    const list = houses.map(h => {
        const mine = h.members.filter(m => byMember.has(m.id));
        const a = mine.length ? Math.round(mine.reduce((n, m) => n + (byMember.get(m.id) ?? 0), 0) / mine.length) : 0;
        return { h, n: mine.length, avg: a };
    }).sort((x, y) => (x.h.id === ownHouse ? -1 : y.h.id === ownHouse ? 1 : y.avg - x.avg));
    return (
        <section className="mcb" aria-label={t('Тахажжуд · {0} түн', TH_GOAL)}>
            <div className="mcb-h">
                <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Тахажжуд · {0} түн', TH_GOAL)} · {t('Жамаат')}</span>
                <span className="mcb-when tabular">{day ? t('{0}-күн · {1} күн калды', day, TH_SPAN - day) : t('{0} күндөн кийин башталат', daysFrom(today, start))}</span>
            </div>
            <dl className="mcb-facts">
                <div><dt>{t('Кошулду')}</dt><dd className="font-display tabular">{joined}<small> / {everyone}</small></dd></div>
                <div><dt>{t('Орточо түн')}</dt><dd className="font-display tabular">{avg}<small>{day ? ` / ${should}` : ` / ${TH_GOAL}`}</small></dd></div>
                <div><dt>{t('Айлампаны бүтүргөндөр')}</dt><dd className="font-display tabular" style={{ color: won ? 'var(--gold)' : undefined }}>{won}</dd></div>
            </dl>
            <ul className="mcb-list">
                {list.map(r => {
                    const isOpen = open === r.h.id;
                    return (
                        <li key={r.h.id} data-open={isOpen || undefined} data-own={r.h.id === ownHouse || undefined}>
                            <button type="button" className="mcb-row" onClick={() => setOpen(isOpen ? null : r.h.id)} aria-expanded={isOpen}>
                                <span className="mcb-name font-display">{r.h.name}</span>
                                <span className="mcb-lvs"><small className="tabular">{r.n}/{r.h.members.length}</small></span>
                                <span className={`mcb-meter${r.n ? '' : ' is-empty'}`} aria-hidden="true">{r.n > 0 && <><i style={{ width: `${(r.avg / TH_GOAL) * 100}%` }} />{day > 0 && <u style={{ left: `${(should / TH_GOAL) * 100}%` }} />}</>}</span>
                                <b className="mcb-v tabular">{r.n ? r.avg : '—'}</b>
                                <ChevronDown className="mcb-chev w-4 h-4" aria-hidden="true" />
                            </button>
                            {isOpen && (
                                <ul className="mcb-open mcd-list">
                                    {r.h.members.map(m => {
                                        const c = byMember.get(m.id);
                                        return (
                                            <li key={m.id}>
                                                <div className="mcd-row">
                                                    <span className="mcd-name">{m.name}</span>
                                                    {c === undefined ? <em>{t('кошулган жок')}</em> : <>
                                                        <span className="mcd-bar" aria-hidden="true"><i style={{ width: `${(c / TH_GOAL) * 100}%` }} />{day > 0 && <u style={{ left: `${(should / TH_GOAL) * 100}%` }} />}</span>
                                                        <b className="tabular" data-behind={(day > 0 && c < should) || undefined}>{c}<small>/{TH_GOAL}</small></b>
                                                    </>}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};
