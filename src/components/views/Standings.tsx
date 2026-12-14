// The league tables: houses and people, for one week or for the season so
// far. Used by the Week tab (scope "week") and the Season tab ("season").
import React, { useMemo, useState } from 'react';
import { ChevronDown, Clock3, Lock } from 'lucide-react';
import type { Role, WeekData } from '../../types';
import type { Insights } from '../../utils/insights';
import { houseNameAt, movement, ROLE_LABEL, roleAt } from '../../utils/insights';
import { CITIES, houseStandings, personStandings } from '../../utils/standings';
import type { City, Scope } from '../../utils/standings';
import { TEAM_COLORS } from '../../utils/scoring';
import { Avatar } from '../Avatar';
import { Movement, SectionHeader } from '../ui';
import { CountUp } from '../motion';
import { t } from '../../i18n';

const ROLE_FILTER_LABEL: Record<'all' | Role, string> = { all: t('Бардыгы'), imam: t('Капитандар'), zam: t('Орун басарлар'), member: t('Мүчөлөр') };
const fmt = (n: number) => (Math.round(n * 10) / 10).toString();
const pad2 = (n: number) => String(n).padStart(2, '0');
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** Houses, best first, each with a bar in its colour. In a week, a house that
 *  hasn't entered says so in its own row. */
export const HouseTable: React.FC<{ insights: Insights; weekIndex: number; scope: Scope; week?: WeekData }> = ({ insights, weekIndex, scope, week }) => {
    const [city, setCity] = useState<City | 'all'>('all');
    const rows = useMemo(() => houseStandings(insights, weekIndex, scope, city), [insights, weekIndex, scope, city]);
    const leaderValue = rows.find(r => r.rank === 1)?.value ?? null;
    const second = rows.find(r => r.rank === 2)?.value ?? null;
    // One scale for all, from just under the lowest to just over the highest:
    // close ratings sit apart, a real gap shows as one.
    const vals = rows.filter(r => r.value !== null && !(scope === 'week' && week?.teams.find(it => it.id === r.h.id)?.submitted === false)).map(r => r.value!);
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = Math.max(0.5, (hi - lo) * 0.18);
    const at = (v: number) => vals.length < 2 || hi === lo ? 50 : ((v - (lo - pad)) / (hi - lo + 2 * pad)) * 100;
    const secondName = rows.find(r => r.rank === 2)?.h.name;
    const showMovement = scope === 'week' && city === 'all';
    const entered = week ? week.teams.filter(it => it.submitted).length : 0;
    return (
        <section aria-label={t('Үйлөр')}>
            <SectionHeader
                eyebrow={scope === 'week' && week ? t('{0}-апта · {1} / {2} киргизди', week.weekNumber, entered, week.teams.length) : t('Орточо рейтинг')}
                title={t('Үйлөр')}
                className="mb-3!"
            />
            <div className="chip-row mb-4" role="group" aria-label={t('Шаар')}>
                <button className="chip" aria-pressed={city === 'all'} onClick={() => setCity('all')}>{t('Бардык шаарлар')}</button>
                {CITIES.map(c => <button key={c.id} className="chip" aria-pressed={city === c.id} onClick={() => setCity(c.id)}>{c.label}</button>)}
            </div>
            {/* A race: the place, the house, its rating as a line in the house's
                colour measured from zero, the figure at the end (the leader's
                larger, in gold); under the name, how far ahead or behind. */}
            <ol key={`${scope}-${city}-${weekIndex}`} className="hr stagger">
                {rows.map(({ h, rank, value, weeks }, i) => {
                    const color = TEAM_COLORS[h.colorIndex % TEAM_COLORS.length];
                    const team = week?.teams.find(it => it.id === h.id);
                    const waiting = scope === 'week' && team && !team.submitted;
                    const lead = rank === 1 && value !== null && !waiting;
                    const gap = !lead && leaderValue !== null && value !== null ? Math.round((leaderValue - value) * 10) / 10 : null;
                    const note = waiting ? null
                        : lead ? (second !== null ? (secondName ? t('{0} упай алдыда · {1}', fmt(value! - second), secondName) : t('{0} упай алдыда', fmt(value! - second))) : t('алдыда'))
                            : gap !== null ? t('алдыңкыдан −{0}', fmt(gap)) : '';
                    return (
                        <li key={h.id} className={`hr-row${lead ? ' is-lead' : ''}${waiting || value === null ? ' is-quiet' : ''}`} style={{ '--house': color } as React.CSSProperties}>
                            <span className="hr-rank font-display" aria-label={rank ? t('{0}-орун', rank) : undefined}>{rank ? ROMAN[rank - 1] ?? rank : '·'}</span>
                            <span className="hr-who min-w-0">
                                <span className="hr-name font-display"><span className="truncate">{h.name}</span>{showMovement && !waiting && <Movement delta={movement(h.weeks, weekIndex)} />}</span>
                                <span className="hr-note">
                                    {waiting
                                        ? <span className="inline-flex items-center gap-1.5" style={{ color: week?.locked ? 'var(--danger)' : undefined }}>{week?.locked ? <Lock className="w-3.5 h-3.5" /> : <Clock3 className="w-3.5 h-3.5" />}{week?.locked ? t('киргизилген жок') : t('күтүлүүдө')}</span>
                                        : note}
                                    {scope === 'season' && value !== null ? ` · ${t('{0} апта', weeks)}` : ''}
                                </span>
                            </span>
                            <span className="hr-track" aria-hidden="true" style={value !== null && !waiting ? { '--at': `${at(value)}%` } as React.CSSProperties : undefined}>
                                {value !== null && !waiting && <i style={{ left: `${at(value)}%`, animationDelay: `${150 + i * 90}ms` }} />}
                            </span>
                            <span className="hr-num font-display tabular">
                                {waiting || value === null ? '—' : <CountUp value={value} duration={1100} className={lead ? 'gold-sheen' : undefined} />}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
};

/** Everyone, best first, filterable by the role they had at that week. */
export const PeopleTable: React.FC<{ insights: Insights; weekIndex: number; scope: Scope; title: string; onOpenProfile: (id: string) => void; limit?: number; columns?: boolean }> = ({ insights, weekIndex, scope, title, onOpenProfile, limit, columns }) => {
    const [role, setRole] = useState<'all' | Role>('all');
    const [showWaiting, setShowWaiting] = useState(false);
    const [showAll, setShowAll] = useState(false);
    const weeksSoFar = weekIndex + 1;
    const people = useMemo(() => personStandings(insights, weekIndex, scope, 'all', weeksSoFar), [insights, weekIndex, scope, weeksSoFar]);
    // The role each person had at this week (a new captain is listed as a
    // captain only from the week the change started).
    const filtered = role === 'all' ? people : people.filter(p => roleAt(p.s, weekIndex) === role);
    const listed = filtered.filter(p => p.value !== null || p.excused);
    const waiting = filtered.filter(p => p.value === null && !p.excused);
    const waitingHouses = [...new Set(waiting.map(p => p.week?.houseName ?? p.s.houseName))];
    const minWeeks = Math.max(1, Math.ceil(weeksSoFar / 2));
    const shown = (showWaiting ? [...listed, ...waiting] : listed).slice(0, limit && !showAll ? limit : undefined);
    return (
        <section aria-label={title}>
            <SectionHeader
                eyebrow={scope === 'week' ? t('{0} адам', listed.length) : t('кеминде {0} апта', minWeeks)}
                title={title}
                className="mb-3!"
            />
            <div className="chip-row mb-4" role="group" aria-label={t('Ролу боюнча')}>
                {(['all', 'imam', 'zam', 'member'] as const).map(r => (
                    <button key={r} className="chip" aria-pressed={role === r} onClick={() => setRole(r)}>{ROLE_FILTER_LABEL[r]}</button>
                ))}
            </div>
            <ol className={columns ? 'lg:columns-2 lg:gap-x-16' : undefined}>
                {shown.map(({ s, rank, value, weeks, week: w, excused }) => (
                    <li key={s.id} className="break-inside-avoid">
                        <button
                            onClick={() => onOpenProfile(s.id)}
                            className="row-link w-[calc(100%+1rem)] flex items-center gap-3 sm:gap-4 px-2 -mx-2 py-3 text-left"
                            style={{ borderBottom: '1px solid var(--border)' }}
                        >
                            <span className="w-6 text-[0.75rem] tabular flex-shrink-0" style={{ color: 'var(--gold-dim)' }}>{rank ? pad2(rank) : '—'}</span>
                            <Avatar name={s.name} role={roleAt(s, weekIndex)} photoUrl={w?.member.photoUrl ?? s.photoUrl} size="sm" />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[1rem]" style={{ color: 'var(--text-primary)' }}>{s.name}</span>
                                <span className="block text-[0.78rem] italic truncate" style={{ color: 'var(--text-muted)' }}>{w?.houseName ?? houseNameAt(s, weekIndex)} · {ROLE_LABEL[roleAt(s, weekIndex)].toLowerCase()}</span>
                            </span>
                            {scope === 'week' && <Movement delta={movement(s.weeks, weekIndex)} />}
                            {scope === 'season' && value !== null && <span className="text-[0.75rem] italic flex-shrink-0" style={{ color: 'var(--text-muted)' }}>{t('{0} апта', weeks)}</span>}
                            <span className="w-14 text-right font-display text-[1.3rem] tabular flex-shrink-0" style={{ color: value !== null && (rank !== null || scope === 'week') ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                                {excused ? <span className="text-[0.8rem] italic" style={{ color: 'var(--text-muted)' }}>{t('себептүү')}</span> : value !== null ? fmt(value) : '—'}
                            </span>
                        </button>
                    </li>
                ))}
            </ol>
            {limit !== undefined && listed.length > limit && (
                <button onClick={() => setShowAll(v => !v)} aria-expanded={showAll} className="w-full flex items-center justify-between gap-3 py-3.5 text-left transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>
                    <span className="text-[0.9rem] italic">{showAll ? t('Кыскартуу') : t('Баарын көрсөтүү ({0})', listed.length)}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showAll ? 'rotate-180' : ''}`} />
                </button>
            )}
            {waiting.length > 0 && (!limit || showAll) && (
                <button onClick={() => setShowWaiting(v => !v)} aria-expanded={showWaiting} className="w-full flex items-center gap-3 py-3.5 text-left transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>
                    <span className="w-6 text-[0.75rem]">—</span>
                    <span className="flex-1 min-w-0 text-[0.9rem]">
                        <span className="italic">{scope === 'week' ? t('Киргизиле элек') : t('Азырынча эсеп жок')}</span>
                        {scope === 'week' && <span> · {waitingHouses.join(', ')}</span>}
                        <span> · {t('{0} адам', waiting.length)}</span>
                    </span>
                    <ChevronDown className={`w-4 h-4 flex-shrink-0 transition-transform ${showWaiting ? 'rotate-180' : ''}`} />
                </button>
            )}
        </section>
    );
};
