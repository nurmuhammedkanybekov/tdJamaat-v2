import React from 'react';

/** The cloth behind a page. Each has a reason to be where it is, and most pages for reading or writing have none:
    khatam, the star and cross, for the Quran; twelve points, a point for a month, for the calendar; rows of mihrabs for the prayer;
    beads for the tasbihat; the kerege, the wall of the yurt, for the house; the ram's horn of the shyrdak for the jamaat;
    tumar, rising triangles, for the challenges. */
export type WeaveName = 'khatam' | 'twelve' | 'mihrab' | 'beads' | 'kerege' | 'shyrdak' | 'tumar';

const star = (c: number, n: number, out: number, inn: number, turn = 0) => `M${Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? inn : out, a = (i * Math.PI) / n + turn - Math.PI / 2; return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`; }).join('L')}Z`;
const ARCH = 'C0 18 21 15 30 0C39 15 60 18 60 34', INNER = 'C8 23 24 19 30 10C36 19 52 23 52 34';
const HORN = 'M0-9V-22M0-20C0-31-13-34-15-26C-16-19-8-18-7.5-24M0-20C0-31 13-34 15-26C16-19 8-18 7.500-24';

const CLOTH: Record<WeaveName, { w: number; h: number; draw: React.ReactNode }> = {
    khatam: { w: 72, h: 72, draw: <><path d={star(36, 8, 36, 27.55)} /><path d={star(36, 8, 17, 13)} /><circle cx="36" cy="36" r="2" /></> },
    twelve: { w: 92, h: 92, draw: <><path d={star(46, 12, 38, 27)} /><path d={star(46, 12, 20, 14.5, Math.PI / 12)} /><path d="M46 0V8M46 84V92M0 46H8M84 46H92M0 12L12 0M80 0L92 12M0 80L12 92M80 92L92 80" /></> },
    mihrab: { w: 60, h: 68, draw: <>{[[0, 0], [-30, 34], [30, 34], [0, 68]].map(([x, y]) => <path key={`${x}${y}`} transform={`translate(${x} ${y})`} d={`M0 34${ARCH}M8 34${INNER}`} />)}</> },
    beads: { w: 180, h: 104, draw: <g strokeLinecap="round">{[[0, 0], [-90, 52], [90, 52]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M0 6Q90 64 180 6" strokeDasharray="0 7" strokeWidth="2.6" /><circle cx="90" cy="39" r="3.2" /><path d="M90 42v8" /></g>)}</g> },
    kerege: { w: 48, h: 76, draw: <><path d="M-2 0L46 76M2 0L50 76M46 0L-2 76M50 0L2 76" /><circle cx="24" cy="38" r="1.700" fill="currentColor" /><circle r="1.700" fill="currentColor" /><circle cx="48" r="1.700" fill="currentColor" /><circle cy="76" r="1.700" fill="currentColor" /><circle cx="48" cy="76" r="1.700" fill="currentColor" /></> },
    shyrdak: { w: 104, h: 104, draw: <>{[0, 90, 180, 270].map(a => <path key={a} d={HORN} transform={`translate(52 52) rotate(${a})`} />)}<path d="M52 44L60 52L52 60L44 52Z" /><path d="M0-8L8 0L0 8M104-8L96 0L104 8M0 96L8 104M104 96L96 104M8 0L0 8M96 0L104 8M26 0L0 26M78 0L104 26M0 78L26 104M104 78L78 104" /></> },
    tumar: { w: 64, h: 112, draw: <>{[[0, 0], [-32, 56], [32, 56]].map(([x, y]) => <path key={x} transform={`translate(${x} ${y})`} d="M4 52L32 4L60 52ZM17 45L32 19L47 45ZM32 31L36 38H28Z" />)}</> }
};

export const Weave: React.FC<{ name: WeaveName }> = ({ name }) => {
    const { w, h, draw } = CLOTH[name];
    return (
        <div className="bd weave" data-cloth={name} aria-hidden="true">
            <svg width="100%" height="100%"><defs><pattern id={`wv-${name}`} width={w} height={h} patternUnits="userSpaceOnUse"><g fill="none" stroke="currentColor" strokeWidth=".8" strokeLinejoin="round">{draw}</g></pattern></defs><rect width="100%" height="100%" fill={`url(#wv-${name})`} /></svg>
        </div>
    );
};
