// "This week" at the top of My plans: each running plan, what it asks for
// this week to keep its date (a day's share of it today), and how it stands —
// ahead, behind, late, quiet. The one place to look before opening the rest.
import React, { useMemo } from 'react';
import type { JattooGoal, JattooRecord } from '../utils/jattoo';
import { unitLabel } from '../utils/jattoo';
import type { PlanState, PlanView, StudyEntry } from '../utils/plans';
import { attention, planView } from '../utils/plans';
import { t } from '../i18n';

const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const STATE: Partial<Record<PlanState, () => string>> = {
    ontrack: () => t('план боюнча'), behind: () => t('артта калды'), overdue: () => t('мөөнөтү өттү'), stalled: () => t('көптөн бери жазылган жок'), open: () => t('мөөнөтү жок')
};
const unit = (v: PlanView, n: number) => (v.track === 'hifz' ? unitLabel(v.plan.category, n) : v.track === 'reading' ? t('{0} бет', n) : t('{0} бет', n));

export const PlanFocus: React.FC<{ jattoo: { records: JattooRecord[]; goals: JattooGoal[]; log?: StudyEntry[] }; memberId: string }> = ({ jattoo, memberId }) => {
    const today = todayKey();
    const views = useMemo(() => jattoo.goals
        .filter(g => g.memberId === memberId)
        .map(g => planView(g, jattoo.records, jattoo.log ?? [], today))
        .filter(v => v.state !== 'done' && v.state !== 'dropped' && v.state !== 'paused')
        .sort((a, b) => attention(b) - attention(a)), [jattoo, memberId, today]);
    if (!views.length) return null;
    return (
        <section className="pf" aria-label={t('Бул жума')}>
            <div className="pf-h"><span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Бул жума')}</span><i aria-hidden="true" /></div>
            <ul>
                {views.map(v => {
                    const week = v.perWeek ?? null;
                    const day = week ? Math.max(1, Math.ceil(week / 7)) : null;
                    return (
                        <li key={v.plan.id} data-state={v.state}>
                            <span className="pf-gem" aria-hidden="true" />
                            <span className="min-w-0 flex-1">
                                <b className="font-display">{v.plan.title}</b>
                                <small>{STATE[v.state]?.() ?? ''}{v.pending > 0 ? ` · ${t('{0} угула элек', unit(v, v.pending))}` : ''}</small>
                            </span>
                            <span className="pf-share">
                                {week ? <><b className="tabular">{unit(v, week)}</b><small>{t('бул жумада · күнүнө {0}', day!)}</small></>
                                    : <><b className="tabular">{v.pct}%</b><small>{t('{0} / {1}', v.done, v.target)}</small></>}
                            </span>
                            <span className="pf-bar" aria-hidden="true"><i style={{ width: `${v.pct}%` }} /></span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};
