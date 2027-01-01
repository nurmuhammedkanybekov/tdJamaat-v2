import React from 'react';
import { t } from '../i18n';

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();
const RECENT = 8;

export const SumTerm: React.FC<{ value: string; of?: number; label: string; strong?: boolean }> = ({ value, of, label, strong }) => (
    <span className="house-sum-term">
        <span className="font-display tabular leading-none house-sum-value" style={{ color: strong ? 'var(--gold)' : 'var(--text-primary)' }}>
            {value}{of !== undefined && <span className="house-sum-of"> / {of}</span>}
        </span>
        <span className="house-sum-label">{label}</span>
    </span>
);

export const Trajectory: React.FC<{ weeks: Array<{ weekIndex: number; weekNumber: number; avg: number; rank: number | null; submitted: boolean }>; current: number; color: string; label?: string; axis?: string }> = ({ weeks: all, current, color, label, axis }) => {
    const weeks = all.slice(-RECENT);
    const showRank = weeks.some(w => w.rank !== null);
    if (weeks.length < 2) return null;
    const vals = weeks.filter(w => w.submitted).map(w => w.avg);
    if (vals.length === 0) return null;
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const span = hi - lo || 1;
    const n = weeks.length;
    const x = (i: number) => ((i + 0.5) / n) * 100;
    const y = (v: number) => 82 - ((v - lo) / span) * 64;
    const segs: string[] = [];
    let cur: string[] = [];
    weeks.forEach((w, i) => {
        if (w.submitted) cur.push(`${x(i)},${y(w.avg)}`);
        else { if (cur.length > 1) segs.push(cur.join(' ')); cur = []; }
    });
    if (cur.length > 1) segs.push(cur.join(' '));
    return (
        <div className="house-trajectory">
            <div className="eyebrow mb-4">{label ?? t('Апта сайын')}</div>
            <div className="relative h-[132px] mb-3">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
                    {segs.map((pts, i) => <polyline key={i} points={pts} fill="none" stroke={color} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />)}
                </svg>
                {weeks.map((w, i) => {
                    const now = w.weekIndex === current;
                    // a number stands on the free side of the line: under a low point, over every other
                    const near = [weeks[i - 1], weeks[i + 1]].filter(z => z?.submitted), low = near.length > 0 && near.every(z => z.avg >= w.avg) && near.some(z => z.avg > w.avg);
                    return w.submitted ? (
                        <div key={w.weekIndex} className="absolute -translate-x-1/2" style={{ left: `${x(i)}%`, top: `${y(w.avg)}%` }}>
                            <span className="block w-[9px] h-[9px] rounded-full -translate-y-1/2" style={{ backgroundColor: now ? color : 'var(--surface)', border: `1.5px solid ${color}`, boxShadow: now ? `0 0 0 4px color-mix(in oklab, ${color} 18%, transparent)` : undefined }} />
                            <span className="absolute left-1/2 -translate-x-1/2 font-display tabular text-[0.95rem] whitespace-nowrap" style={{ [low ? 'top' : 'bottom']: low ? 8 : 14, color: now ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{fmt(w.avg)}</span>
                        </div>
                    ) : null;
                })}
            </div>
            <div className="traj-axis" style={{ gridTemplateColumns: `auto repeat(${n}, minmax(0, 1fr))` }}>
                <span className="traj-k">{axis ?? t('Апта')}</span>
                {weeks.map(w => <span key={w.weekIndex} className="tabular" data-now={w.weekIndex === current || undefined}>{w.weekNumber}</span>)}
                {showRank && <>
                    <span className="traj-k">{t('Орун')}</span>
                    {weeks.map(w => <b key={w.weekIndex} className="font-display tabular" data-now={w.weekIndex === current || undefined}>{w.rank ?? '—'}</b>)}
                </>}
            </div>
            {all.length > RECENT && <p className="traj-note">{t('Акыркы {0} апта', RECENT)}</p>}
        </div>
    );
};

