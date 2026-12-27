import React from 'react';
import { ChevronRight } from 'lucide-react';

/** A small dial for one thing of the day. Up to twelve parts stand apart, more run together as one line. */
export const MiniDial: React.FC<{ n: number; of: number; children?: React.ReactNode }> = ({ n, of, children }) => {
    const parts = of <= 12 ? of : 1, share = Math.min(1, of ? n / of : 0), step = 360 / parts, gap = parts > 1 ? 14 : 0;
    const at = (a: number) => { const x = ((a - 90) * Math.PI) / 180; return `${(20 + 17 * Math.cos(x)).toFixed(2)} ${(20 + 17 * Math.sin(x)).toFixed(2)}`; };
    const arc = (a: number, b: number) => `M${at(a)}A17 17 0 ${b - a > 180 ? 1 : 0} 1 ${at(b)}`;
    return (
        <span className="md" data-full={share >= 1 || undefined} aria-hidden="true">
            <svg viewBox="0 0 40 40">
                {parts > 1 ? Array.from({ length: parts }, (_, i) => <path key={i} d={arc(i * step + gap / 2, (i + 1) * step - gap / 2)} data-on={i < n || undefined} />)
                    : <><circle cx="20" cy="20" r="17" />{share > 0 && <path d={arc(0, Math.max(8, share * 359.9))} data-on="" />}</>}
            </svg>
            <b className="font-display tabular">{children}</b>
        </span>
    );
};

export const DayRow: React.FC<{ dial: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; onClick: () => void; end?: React.ReactNode }> = ({ dial, title, sub, onClick, end }) => (
    <div className="dr">
        <button type="button" onClick={onClick}>
            {dial}
            <span className="dr-what"><b className="font-display">{title}</b>{sub && <small className="tabular">{sub}</small>}</span>
            {!end && <ChevronRight className="dr-go" />}
        </button>
        {end}
    </div>
);
