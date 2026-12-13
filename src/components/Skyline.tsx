// The horizon under My Day's sky: a city of domes and minarets drawn in one
// fine gold line, a few windows lit, a warm glow along the earth. The sky of
// the day (the clock, the prayers) above it; the day's work below.
import React from 'react';

const W = 1000, BASE = 118;
/** A dome on a drum, its finial and crescent. */
const Dome: React.FC<{ x: number; r: number; drum?: number }> = ({ x, r, drum = 0 }) => {
    const top = BASE - drum - r;
    return (
        <g>
            {drum > 0 && <rect x={x - r} y={BASE - drum} width={r * 2} height={drum} />}
            <path d={`M${x - r},${BASE - drum} C${x - r},${top + r * 0.15} ${x - r * 0.35},${top} ${x},${top - r * 0.12} C${x + r * 0.35},${top} ${x + r},${top + r * 0.15} ${x + r},${BASE - drum} Z`} />
            <line x1={x} y1={top - r * 0.12} x2={x} y2={top - r * 0.12 - 9} className="sk-fin" />
            <path d={`M${x - 3},${top - r * 0.12 - 12} a3.4,3.4 0 1 0 6,-0.5 a2.6,2.6 0 1 1 -6,0.5 Z`} className="sk-moon" />
        </g>
    );
};
/** A minaret: a slender shaft, a balcony, a pointed cap. */
const Minaret: React.FC<{ x: number; h: number; w?: number }> = ({ x, h, w = 7 }) => {
    const top = BASE - h;
    return (
        <g>
            <rect x={x - w / 2} y={top} width={w} height={h} />
            <rect x={x - w / 2 - 2.5} y={top + h * 0.28} width={w + 5} height={2.6} />
            <path d={`M${x - w / 2},${top} L${x},${top - w * 2.4} L${x + w / 2},${top} Z`} />
            <line x1={x} y1={top - w * 2.4} x2={x} y2={top - w * 2.4 - 6} className="sk-fin" />
        </g>
    );
};
/** Houses: low roofs, a window lit here and there. */
const Houses: React.FC<{ from: number; to: number; seed: number }> = ({ from, to, seed }) => {
    const out: React.ReactNode[] = [];
    let x = from, i = 0;
    while (x < to) {
        const r = Math.abs(Math.sin((x + seed) * 12.9898) * 43758.5453) % 1;
        const w = 26 + r * 30, h = 14 + ((r * 7) % 1) * 22;
        out.push(<rect key={`h${i}`} x={x} y={BASE - h} width={w} height={h} />);
        if (r > 0.45) out.push(<rect key={`w${i}`} x={x + w * 0.4} y={BASE - h * 0.62} width={4} height={5} className="sk-win" style={{ animationDelay: `${(r * 9).toFixed(1)}s` }} />);
        x += w + 2 + r * 6; i++;
    }
    return <>{out}</>;
};

export const Skyline: React.FC = () => (
    <div className="horizon" aria-hidden="true">
        <span className="horizon-glow" />
        <svg viewBox={`0 0 ${W} ${BASE + 2}`} preserveAspectRatio="xMidYMax meet">
            <g className="sk-far">
                <Houses from={0} to={300} seed={3} />
                <Houses from={700} to={W} seed={7} />
                <Dome x={170} r={22} drum={10} />
                <Minaret x={222} h={70} w={6} />
                <Dome x={830} r={24} drum={12} />
                <Minaret x={776} h={66} w={6} />
            </g>
            <g className="sk-near">
                <Houses from={300} to={380} seed={11} />
                <Houses from={620} to={700} seed={13} />
                {/* the jamaat's mosque in the middle */}
                <rect x={408} y={BASE - 34} width={184} height={34} />
                <Dome x={440} r={16} drum={34} />
                <Dome x={560} r={16} drum={34} />
                <Dome x={500} r={50} drum={40} />
                <Minaret x={384} h={104} />
                <Minaret x={616} h={104} />
                <rect x={492} y={BASE - 22} width={16} height={22} rx={8} className="sk-door" />
            </g>
            <line x1={0} y1={BASE} x2={W} y2={BASE} className="sk-ground" />
        </svg>
    </div>
);
