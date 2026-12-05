// The month challenge across the jamaat, for the admin and the captains: who
// chose which level, and how each house is going against where it should be
// by today. One request for the whole month; a house opens to its people
// (the same rows the captain sees on the plans page), where the captain of
// that house (or the admin) may change a person's targets.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { t } from '../i18n';
import type { Challenge, Level } from '../utils/challenges';
import { LEVELS, LEVEL_NAME, MONTH_NAME, currentChallenge, expectedPct, linesOf, overall } from '../utils/challenges';
import { fetchChallenges } from '../services/challengeService';
import { loadCalendar } from '../app/fasting';
import { ChallengeDesk, LevelMark } from './MonthChallenge';

interface House { id: string; name: string; members: Array<{ id: string; name: string }> }

export const ChallengeBoard: React.FC<{ houses: House[]; ownHouse: string | null; admin: boolean }> = ({ houses, ownHouse, admin }) => {
    const offset = useMemo(() => loadCalendar().offset, []);
    const cur = useMemo(() => currentChallenge(new Date(), offset), [offset]);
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
        return { h, chosen: mine.length, total: h.members.length, avg, levels, behind: day ? mine.filter(c => pctOf(c) < should).length : 0 };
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
                <div><dt className="eyebrow">{t('Тандады')}</dt><dd className="font-display tabular">{chosen}<small> / {everyone}</small></dd></div>
                <div>
                    <dt className="eyebrow">{t('Деңгээлдер')}</dt>
                    <dd className="mcb-lv">{LEVELS.map(l => <span key={l} title={LEVEL_NAME[l]()}><LevelMark level={l} size={10} /><b className="tabular">{levelsAll[l]}</b></span>)}</dd>
                </div>
                {day > 0
                    ? <div><dt className="eyebrow">{t('Орточо')}</dt><dd className="font-display tabular" style={{ color: jamaatAvg >= should ? 'var(--gold)' : 'var(--text-primary)' }}>{jamaatAvg}<small>% / {should}%</small></dd></div>
                    : <div><dt className="eyebrow">{t('Тандай элек')}</dt><dd className="font-display tabular">{everyone - chosen}</dd></div>}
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
                                    <p className="mcb-sub tabular">
                                        {t('{0} / {1} тандады', r.chosen, r.total)}{day > 0 && r.chosen > 0 ? ` · ${t('артта: {0}', r.behind)}` : ''}
                                    </p>
                                    <ChallengeDesk people={r.h.members} canAct={canAct} list={all} onChanged={reload} bare />
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
            {day > 0 && <p className="mcb-foot">{t('Сызык: бүгүнкү күнгө чейин болушу керек болгон үлүш.')}</p>}
        </section>
    );
};
