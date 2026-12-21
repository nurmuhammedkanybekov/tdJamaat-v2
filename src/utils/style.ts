export const perfColor = (pct: number) =>
    pct >= 100 ? 'var(--gold)' : pct >= 75 ? 'var(--text-primary)' : pct >= 50 ? 'var(--text-secondary)' : 'var(--danger)';

export const perfBarColor = (pct: number) =>
    pct >= 100 ? 'var(--gold)' : pct >= 75 ? 'var(--text-secondary)' : pct >= 50 ? 'var(--text-muted)' : 'var(--danger)';

export const axisTick = { fill: 'var(--text-muted)', fontSize: 11, fontFamily: '"Source Serif 4 Variable", Georgia, serif' };

export const scoreDomain: [(min: number) => number, (max: number) => number] = [
    min => Math.max(0, Math.floor((min * 0.93) / 10) * 10),
    max => Math.ceil((max * 1.05) / 10) * 10
];

export const heatBg = (pct: number) =>
    pct >= 150 ? 'color-mix(in oklab, var(--gold) 30%, transparent)'
        : pct >= 100 ? 'color-mix(in oklab, var(--gold) 15%, transparent)'
            : pct >= 75 ? 'transparent'
                : pct >= 50 ? 'color-mix(in oklab, var(--danger) 9%, transparent)'
                    : 'color-mix(in oklab, var(--danger) 18%, transparent)';
