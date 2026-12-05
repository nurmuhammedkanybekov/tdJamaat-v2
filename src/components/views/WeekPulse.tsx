// The week's story under the podium: not only who is ahead, but why. For each
// thing that is counted, the house that did it best (points per person, and
// how many of its people met the plan there), and the people who rose most
// since the week before.
import React, { useMemo } from 'react';
import { ArrowUp } from 'lucide-react';
import type { DataFile } from '../../types';
import type { Insights } from '../../utils/insights';
import { METRICS, movement, weekCounts, weekOf } from '../../utils/insights';
import { houseBreakdown } from '../../utils/breakdown';
import { metricName } from '../../utils/metrics';
import { TEAM_COLORS } from '../../utils/scoring';
import { t } from '../../i18n';

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export const WeekPulse: React.FC<{ data: DataFile; insights: Insights; weekIndex: number; onOpenProfile: (id: string) => void }> = ({ data, insights, weekIndex, onOpenProfile }) => {
    const week = data.weeks[weekIndex];
    const leaders = useMemo(() => {
        if (!week) return [];
        const counted = week.teams
            .filter(team => weekCounts(week, team))
            .map(team => ({ team, b: houseBreakdown(team) }))
            .filter((x): x is { team: typeof x.team; b: NonNullable<typeof x.b> } => !!x.b);
        if (counted.length < 2) return [];
        return METRICS.map(m => {
            const ranked = counted
                .map(x => ({ id: x.team.id, name: x.team.name, points: x.b.rows.find(r => r.metric === m)?.points ?? 0, plan: x.b.rows.find(r => r.metric === m)?.plan ?? 0, met: x.b.atPlan[m].met, people: x.b.people }))
                .sort((a, b) => b.points - a.points);
            const [first, second] = ranked;
            return { metric: m, first, gap: first.points - (second?.points ?? 0) };
        }).filter(x => x.first.points > 0 && x.first.plan > 0);
    }, [week]);
    const risers = useMemo(() => [...insights.members.values()]
        .map(s => ({ s, up: movement(s.weeks, weekIndex), w: weekOf(s.weeks, weekIndex) }))
        .filter((x): x is { s: typeof x.s; up: number; w: NonNullable<typeof x.w> } => x.up !== null && x.up > 0 && !!x.w && x.w.rank !== null)
        .sort((a, b) => b.up - a.up || (a.w.rank ?? 99) - (b.w.rank ?? 99))
        .slice(0, 3), [insights, weekIndex]);
    if (!leaders.length && !risers.length) return null;
    const colorOf = (id: string) => TEAM_COLORS[(insights.houses.get(id)?.colorIndex ?? 0) % TEAM_COLORS.length];
    return (
        <section className="wp" aria-label={t('Ар бир иштин алдыңкысы')}>
            <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('{0}-апта', week.weekNumber)}</div>
            <h2 className="font-display wp-title">{t('Ар бир иштин алдыңкысы')}</h2>
            <p className="wp-sub">{t('Ар бир иште кайсы үй мыкты болду, анан кимдер эң көп көтөрүлдү.')}</p>
            {leaders.length > 0 && (
                // The figure first (the best house's points against the plan),
                // then what it is and who; a figure that met the plan is gold.
                <ol className="wp-acts">
                    {leaders.map(({ metric, first, gap }) => (
                        <li key={metric}>
                            <span className={`wp-acts-n font-display tabular ${first.points >= first.plan ? 'is-met' : ''}`}>{fmt(first.points)}<small>/{fmt(first.plan)}</small></span>
                            <span className="wp-acts-who min-w-0">
                                <span className="wp-acts-m font-display">{metricName(metric)}</span>
                                <span className="wp-acts-h">{first.name} · {t('{0} / {1} адам планда', first.met, first.people)}{gap > 0.05 ? ` · +${fmt(gap)}` : ''}</span>
                                <i style={{ background: colorOf(first.id) }} aria-hidden="true" />
                            </span>
                        </li>
                    ))}
                </ol>
            )}
            {risers.length > 0 && (
                <div className="wp-rise">
                    <div className="eyebrow">{t('Эң көп көтөрүлгөндөр')}</div>
                    <ul>
                        {risers.map(({ s, up, w }) => (
                            <li key={s.id}>
                                <button type="button" onClick={() => onOpenProfile(s.id)}>
                                    <span className="wp-up tabular"><ArrowUp className="w-3.5 h-3.5" />{up}</span>
                                    <b>{s.name}</b>
                                    <small>{s.houseName} · {t('{0}-орун', w.rank!)} · {fmt(w.score)}</small>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
};
