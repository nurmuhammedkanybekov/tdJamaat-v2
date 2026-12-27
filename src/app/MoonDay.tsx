import React from 'react';

/** The moon as it looks on a day of the hijri month: a thin crescent, full in the middle, thin again at the end. */
export const MoonDay: React.FC<{ day: number }> = ({ day }) => {
    const r = 10, p = 0.07 + (Math.min(30, day) - 1) * (0.86 / 29), rx = (Math.abs(Math.cos(2 * Math.PI * p)) * r).toFixed(2);
    const waxing = p < 0.5, bulge = waxing ? p > 0.25 : p > 0.75;
    return (
        <svg viewBox="-12 -12 24 24" className="moon" aria-hidden="true">
            <circle r={r} className="moon-disc" />
            <path d={`M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${rx} ${r} 0 0 ${bulge ? 1 : 0} 0 ${-r}Z`} className="moon-lit" />
        </svg>
    );
};
