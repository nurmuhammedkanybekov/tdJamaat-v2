// A week's eight practices against the plan, one readable row each: the full
// name, done / plan, a bar up to the plan and how far past it (×2.9 rather
// than a column cut off at 200%). Used on the member's own page and in the
// profile sheet.
import React from 'react';
import { t } from '../i18n';
import type { MemberWeek } from '../utils/insights';
import { METRICS } from '../utils/insights';
import { weekBreakdown } from '../utils/breakdown';
import { metricName } from '../utils/metrics';

const fmt = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

export const PlanRows: React.FC<{ w: MemberWeek; points?: boolean }> = ({ w, points = true }) => {
    const pts = new Map((weekBreakdown(w)?.rows ?? []).map(r => [r.metric, r.points]));
    // The eight measures as the Challenges page draws them: the name in small
    // capitals, done over the plan, one gold line, and how it counts.
    return (
        <div className="chg plan-grid">
            {METRICS.map(k => {
                const done = w.member.actual[k] ?? 0, plan = w.member.target[k] ?? 0, pct = w.pct[k];
                const met = plan > 0 && done >= plan;
                const zero = plan > 0 && done === 0;
                const times = plan > 0 && pct >= 200 ? `×${(pct / 100).toFixed(pct >= 1000 ? 0 : 1)}` : null;
                return (
                    <div key={k} className="chg-cell" data-met={met || undefined} data-zero={zero || undefined}>
                        <span className="chg-name">{metricName(k)}</span>
                        <span className="chg-fig font-display tabular">{done}<small>/{plan || '—'}</small></span>
                        <span className="chg-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, pct)}%` }} /></span>
                        <small className="chg-line tabular"><b>{plan > 0 ? times ?? `${Math.round(pct)}%` : t('план жок')}</b>{points && <> · {t('{0} упай', fmt(pts.get(k) ?? 0))}</>}</small>
                    </div>
                );
            })}
        </div>
    );
};
