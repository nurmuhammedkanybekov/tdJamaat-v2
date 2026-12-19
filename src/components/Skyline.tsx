// The horizon under My Day's sky: the jamaat's mosque in the middle, a quiet
// city around it, all in one fine gold line. The sky of the day (the clock,
// the prayers) above it; the day's work below.
import React from 'react';

const W = 1000, BASE = 118;
/** A pointed arch, standing on `y`, `w` wide, its sides `h` high. */
const arch = (x: number, y: number, w: number, h: number) => {
    const l = x - w / 2, r = x + w / 2, s = y - h, a = s - w * 0.62;
    return `M${l},${y} V${s} C${l},${s - w * 0.36} ${x - w * 0.12},${a + w * 0.16} ${x},${a} C${x + w * 0.12},${a + w * 0.16} ${r},${s - w * 0.36} ${r},${s} V${y} Z`;
};
/** A dome sitting on `y`, its finial and crescent. */
const Dome: React.FC<{ x: number; r: number; y: number; moon?: boolean }> = ({ x, r, y, moon = true }) => {
    const top = y - r * 1.05;
    return (
        <g>
            <path d={`M${x - r},${y} C${x - r},${y - r * 0.62} ${x - r * 0.56},${top} ${x},${top} C${x + r * 0.56},${top} ${x + r},${y - r * 0.62} ${x + r},${y} Z`} />
            <line x1={x} y1={top} x2={x} y2={top - 4 - r * 0.12} className="sk-fin" />
            {moon && <path d={`M${x - 2.6},${top - 7 - r * 0.12} a3.2,3.2 0 1 0 5.6,-0.6 a2.4,2.4 0 1 1 -5.6,0.6 Z`} className="sk-moon" />}
        </g>
    );
};
/** A pencil minaret: a slender shaft, two balconies, a tall cone. */
const Minaret: React.FC<{ x: number; h: number; w?: number }> = ({ x, h, w = 6 }) => {
    const top = BASE - h, cone = w * 3.6;
    return (
        <g>
            <rect x={x - w / 2} y={top} width={w} height={h} />
            <rect x={x - w / 2 - 2} y={top + h * 0.2} width={w + 4} height={2.4} />
            <rect x={x - w / 2 - 2} y={top + h * 0.44} width={w + 4} height={2.4} />
            <path d={`M${x - w / 2 - 0.6},${top} L${x},${top - cone} L${x + w / 2 + 0.6},${top} Z`} />
            <line x1={x} y1={top - cone} x2={x} y2={top - cone - 5} className="sk-fin" />
        </g>
    );
};
/** A row of houses with no gaps: flat roofs with a parapet, now and then a
 *  small dome or an arched door, a window lit here and there. */
const Houses: React.FC<{ from: number; to: number; seed: number; lo?: number; hi?: number; lit?: boolean }> = ({ from, to, seed, lo = 10, hi = 26, lit = true }) => {
    const out: React.ReactNode[] = [];
    let x = from, i = 0;
    while (x < to - 6) {
        const r = Math.abs(Math.sin((x + seed) * 12.9898) * 43758.5453) % 1;
        const r2 = (r * 7.31) % 1;
        const w = Math.min(to - x, 16 + r * 20), h = lo + r2 * (hi - lo);
        out.push(<rect key={`h${i}`} x={x} y={BASE - h} width={w} height={h} />);
        if (r2 > 0.55 && w > 20) out.push(<rect key={`p${i}`} x={x + 2} y={BASE - h - 3} width={w - 4} height={3} />);
        else if (r2 < 0.18 && w > 18) out.push(<Dome key={`d${i}`} x={x + w / 2} r={Math.min(7, w / 3)} y={BASE - h} moon={false} />);
        if (lit && r > 0.55 && h > 13) out.push(<path key={`w${i}`} d={arch(x + w * (0.3 + r2 * 0.4), BASE - h * 0.38, 3.4, 2.6)} className="sk-win" style={{ animationDelay: `${(r * 9).toFixed(1)}s` }} />);
        else if (r < 0.2 && h > 12) out.push(<path key={`a${i}`} d={arch(x + w / 2, BASE, 5, 4)} className="sk-line" />);
        x += w; i++;
    }
    return <>{out}</>;
};
/** A low arcade wall: the mosque's courtyard. */
const Arcade: React.FC<{ from: number; to: number }> = ({ from, to }) => {
    const n = Math.max(2, Math.round((to - from) / 12)), step = (to - from) / n;
    return (
        <g>
            <rect x={from} y={BASE - 16} width={to - from} height={16} />
            {Array.from({ length: n }, (_, k) => <path key={k} d={arch(from + step * (k + 0.5), BASE, step * 0.62, 6)} className="sk-line" />)}
        </g>
    );
};
/** A neighbourhood mosque: a hall, a dome, one minaret. */
const Masjid: React.FC<{ x: number; r: number; side: 1 | -1 }> = ({ x, r, side }) => (
    <g>
        <rect x={x - r - 6} y={BASE - 20} width={r * 2 + 12} height={20} />
        <Dome x={x} r={r} y={BASE - 20} />
        <Minaret x={x + side * (r + 14)} h={66} w={5} />
    </g>
);

export const Skyline: React.FC = () => {
    const hall = BASE - 30, drum = hall - 12;
    return (
        <div className="horizon" aria-hidden="true">
            <span className="horizon-glow" />
            <svg viewBox={`0 -24 ${W} ${BASE + 26}`} preserveAspectRatio="xMidYMax slice">
                {/* the far city: one low unbroken line behind everything */}
                <g className="sk-back">
                    <Houses from={0} to={W} seed={5} lo={22} hi={40} lit={false} />
                    <Dome x={150} r={16} y={BASE - 34} />
                    <Dome x={862} r={15} y={BASE - 36} />
                </g>
                <g className="sk-far">
                    <Houses from={0} to={360} seed={3} lo={10} hi={28} />
                    <Houses from={640} to={W} seed={7} lo={10} hi={28} />
                    <Masjid x={262} r={20} side={1} />
                    <Masjid x={738} r={21} side={-1} />
                </g>
                <g className="sk-near">
                    <Arcade from={346} to={414} />
                    <Arcade from={586} to={654} />
                    {/* the jamaat's mosque: a hall, half domes, the great dome on its drum */}
                    <rect x={414} y={hall} width={172} height={30} />
                    <Dome x={446} r={22} y={hall} moon={false} />
                    <Dome x={554} r={22} y={hall} moon={false} />
                    <rect x={466} y={drum} width={68} height={12} />
                    {[478, 492, 508, 522].map(x => <path key={x} d={arch(x, drum + 9, 3.4, 2)} className="sk-line" />)}
                    <Dome x={500} r={38} y={drum} />
                    {[438, 462, 538, 562].map(x => <path key={x} d={arch(x, BASE - 8, 9, 6)} className="sk-line" />)}
                    <path d={arch(500, BASE, 18, 10)} className="sk-door" />
                    <Minaret x={398} h={108} />
                    <Minaret x={602} h={108} />
                </g>
                <line x1={0} y1={BASE} x2={W} y2={BASE} className="sk-ground" />
            </svg>
        </div>
    );
};
