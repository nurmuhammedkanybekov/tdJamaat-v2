import React from 'react';

/** The horizon under the clock: three ridges of the Ala-Too in mist, and one mosque standing dark against the light behind it.
    Nothing is outlined. The far is pale, the near is dark, as the eye sees mountains at dawn. */
const L = -500, R = 1500, BASE = 180;

/** A ridge by halving: every half takes a smaller step up or down, so it is rough like rock and the same on every visit. */
const ridge = (seed: number, y: number, rough: number, peaks: Array<[number, number]>) => {
    let n = seed;
    const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647 - 0.5; };
    let p: Array<[number, number]> = [[L, y], ...peaks, [R, y]];
    for (let k = 0, s = rough; k < 5; k++, s *= 0.52) p = p.flatMap((a, i) => (i === p.length - 1 ? [a] : [a, [(a[0] + p[i + 1][0]) / 2 + rnd() * s, (a[1] + p[i + 1][1]) / 2 + rnd() * s] as [number, number]]));
    return p;
};
const line = (p: Array<[number, number]>) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const body = (p: Array<[number, number]>) => `${line(p)}L${R} ${BASE}L${L} ${BASE}Z`;
const FAR = ridge(77, 88, 30, [[-380, 62], [-250, 82], [-120, 38], [10, 78], [130, 30], [235, 66], [330, 22], [430, 62], [545, 34], [660, 70], [770, 26], [880, 72], [1000, 44], [1130, 80], [1260, 36], [1390, 74]]);
const MID = ridge(4211, 122, 24, [[-410, 100], [-280, 122], [-150, 92], [-20, 120], [95, 84], [215, 118], [320, 104], [690, 108], [800, 80], [920, 118], [1050, 90], [1180, 120], [1320, 94]]);
const NEAR = ridge(909, 158, 8, [[-360, 148], [-200, 158], [-40, 144], [120, 156], [270, 149], [380, 162], [620, 162], [740, 150], [890, 157], [1040, 146], [1200, 158], [1360, 149]]);

/** A dome that stands a little taller than half a ball and ends in a point, as the eye remembers them. */
const dome = (x: number, y: number, r: number) => `M${x - r} ${y}C${x - r * 1.02} ${y - r * 0.56} ${x - r * 0.62} ${y - r * 0.86} ${x - r * 0.2} ${y - r * 0.98}Q${x - r * 0.05} ${y - r * 1.03} ${x} ${y - r * 1.12}Q${x + r * 0.05} ${y - r * 1.03} ${x + r * 0.2} ${y - r * 0.98}C${x + r * 0.62} ${y - r * 0.86} ${x + r * 1.02} ${y - r * 0.56} ${x + r} ${y}Z`;
const minaret = (x: number, top: number, w: number) => `M${x - w} ${BASE}V${top + 36}H${x - w - 1.5}V${top + 33.6}H${x - w * 0.9}V${top + 16}H${x - w - 1.1}V${top + 14}H${x - w * 0.8}V${top}L${x} ${top - 17}L${x + w * 0.8} ${top}V${top + 14}H${x + w + 1.1}V${top + 16}H${x + w * 0.9}V${top + 33.6}H${x + w + 1.5}V${top + 36}H${x + w}V${BASE}Z`;
const box = (x: number, y: number, w: number) => `M${x} ${y}h${w}V${BASE}h-${w}Z`;
const MOSQUE = [
    minaret(404, 72, 2.1), minaret(596, 72, 2.1), minaret(376, 102, 1.7), minaret(624, 102, 1.7),
    dome(500, 114, 30), box(468, 113, 64), dome(466, 132, 17), dome(534, 132, 17), dome(500, 136, 21), box(446, 131, 108), dome(437, 147, 10), dome(563, 147, 10), box(424, 146, 152)
];
const MOON = 'M497.700 71.300a2.900 2.900 0 1 0 4.700.1 2.200 2.200 0 1 1-4.700-.1Z';

export const Skyline: React.FC = () => (
    <div className="horizon" aria-hidden="true">
        <svg viewBox={`${L} 0 ${R - L} ${BASE}`} preserveAspectRatio="xMidYMax slice">
            <defs>
                {['far', 'mid', 'near'].map(k => <linearGradient key={k} id={`hz-${k}`} x1="0" y1="0" x2="0" y2="1"><stop className={`hz-${k}`} /><stop offset="1" className={`hz-${k}`} stopOpacity={k === 'near' ? 1 : 0.12} /></linearGradient>)}
                <radialGradient id="hz-light"><stop className="hz-light" stopOpacity=".55" /><stop offset=".45" className="hz-light" stopOpacity=".17" /><stop offset="1" className="hz-light" stopOpacity="0" /></radialGradient>
                <linearGradient id="hz-rim" gradientUnits="userSpaceOnUse" x1={L} x2={R} y1="0" y2="0"><stop offset=".2" className="hz-rim" stopOpacity="0" /><stop offset=".5" className="hz-rim" /><stop offset=".8" className="hz-rim" stopOpacity="0" /></linearGradient>
                <linearGradient id="hz-edge" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="56" y2="165"><stop className="hz-rim" stopOpacity=".95" /><stop offset=".6" className="hz-rim" stopOpacity=".12" /></linearGradient>
            </defs>
            <path d={body(FAR)} fill="url(#hz-far)" /><path d={line(FAR)} className="hz-line is-far" />
            <ellipse cx="500" cy="138" rx="330" ry="92" fill="url(#hz-light)" />
            <path d={body(MID)} fill="url(#hz-mid)" /><path d={line(MID)} className="hz-line" />
            <ellipse cx="500" cy="150" rx="170" ry="54" fill="url(#hz-light)" />
            <g className="hz-rims">{MOSQUE.map(d => <path key={d} d={d} />)}</g><g className="hz-mosque">{MOSQUE.map(d => <path key={d} d={d} />)}</g>
            <path d="M500 81v-4" className="hz-pin" /><path d={MOON} className="hz-crown" />
            <path d={body(NEAR)} fill="url(#hz-near)" /><path d={line(NEAR)} className="hz-line is-near" />
        </svg>
    </div>
);
