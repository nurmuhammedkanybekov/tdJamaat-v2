import React, { useId } from 'react';
import type { SkyPhase } from '../utils/sky';

/** The horizon under the clock: the Ala-Too with snow on it, spruces on the shore, a still lake, and one mosque dark against the light.
    Nothing is outlined. The far is pale and the near is dark, and the mountains turn their bright side to the light in the middle.
    The colour of the light follows the hour, see [data-phase] in index.css. */
type P = [number, number];
const L = -500, R = 1500, SHORE = 176, DEEP = 222, LIGHT = 500;

const dice = (seed: number) => { let n = seed; return () => { n = (n * 16807) % 2147483647; return n / 2147483647 - 0.5; }; };
const path = (p: P[]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
/** From one point to another over rough ground: every half steps a little aside, so it is rock and not a ruler. */
const rough = (a: P, b: P, size: number, deep: number, rnd: () => number): P[] => {
    let p: P[] = [a, b];
    for (let k = 0, s = size; k < deep; k++, s *= 0.5) p = p.flatMap((c, i) => (i === p.length - 1 ? [c] : [c, [(c[0] + p[i + 1][0]) / 2 + rnd() * s * 0.5, (c[1] + p[i + 1][1]) / 2 + rnd() * s] as P]));
    return p;
};
interface Range { body: string; crest: string; shade: string; snow: string; cuts: string }
/** A range from its peaks and the saddles between them. Each peak has a spine that comes down to the foot; what lies on the far side of it from the light is in shade. */
const range = (seed: number, foot: number, peaks: P[], saddles: P[], size: number, snowline: number): Range => {
    const rnd = dice(seed), crest: P[] = [], shade: string[] = [], snow: string[] = [], cuts: string[] = [];
    peaks.forEach((top, i) => {
        const left = rough(saddles[i], top, size, 4, rnd), right = rough(top, saddles[i + 1], size, 4, rnd);
        crest.push(...left.slice(0, -1), ...right.slice(0, -1));
        const dark = top[0] < LIGHT ? left : [...right].reverse(), bright = top[0] < LIGHT ? right : [...left].reverse(), out = top[0] < LIGHT ? -1 : 1;
        const spine = rough(top, [top[0] - out * (foot - top[1]) * 0.22, foot], 15, 4, rnd);
        shade.push(`${path([...dark, ...spine])}L${dark[0][0].toFixed(1)} ${foot}Z`);
        // ribs of rock: thin wedges that run down from the crest, dark on the bright side and bright on the dark one
        const wedge = (from: P, len: number, lean: number, wide: number) => path([from, ...rough(from, [from[0] + lean, from[1] + len], 5, 3, rnd).slice(1), ...rough([from[0] + lean + wide, from[1] + len * 0.86], from, 4, 2, rnd)]) + 'Z';
        bright.slice(2, -2).forEach((c, k) => { if (k % 3 === 0) cuts.push(wedge(c, (foot - c[1]) * (0.5 + rnd() * 0.4), -out * (10 + rnd() * 12), -out * (5 + rnd() * 5))); });
        // snow lies on the bright face down to a ragged line
        const line = snowline + rnd() * 8;
        if (top[1] < line) {
            const edge = bright.filter(c => c[1] < line + 6), low = edge[edge.length - 1] ?? top, back = spine.filter(c => c[1] < line + 10), deep = back[back.length - 1] ?? top, teeth: P[] = [];
            for (let k = 1; k < 7; k++) teeth.push([low[0] + ((deep[0] - low[0]) * k) / 7, line + (k % 2 ? 9 : -5) + rnd() * 7]);
            snow.push(`${path([...(edge[0] === top ? edge : [...edge].sort((a, b) => Math.abs(a[0] - top[0]) - Math.abs(b[0] - top[0]))), ...teeth, ...back.reverse()])}Z`);
        }
    });
    crest.push(saddles[saddles.length - 1]);
    return { crest: path(crest), body: `${path(crest)}L${R} ${foot}L${L} ${foot}Z`, shade: shade.join(''), snow: snow.join(''), cuts: cuts.join('') };
};
const FAR = range(5171, SHORE, [[-420, 50], [-285, 26], [-150, 54], [-30, 20], [92, 46], [208, 12], [318, 40], [420, 30], [560, 44], [664, 8], [775, 38], [880, 18], [1005, 50], [1130, 24], [1270, 48], [1400, 30]],
    [[L, 86], [-350, 82], [-215, 88], [-95, 80], [30, 86], [148, 76], [268, 80], [372, 74], [488, 86], [612, 74], [722, 78], [828, 74], [942, 84], [1070, 80], [1200, 86], [1338, 82], [R, 88]], 15, 52);
const MID = range(919, SHORE, [[-400, 96], [-240, 84], [-70, 100], [80, 82], [226, 104], [350, 112], [650, 110], [790, 92], [930, 104], [1080, 82], [1250, 98], [1410, 88]],
    [[L, 128], [-320, 126], [-150, 130], [5, 126], [155, 130], [292, 134], [500, 150], [720, 132], [862, 128], [1004, 130], [1166, 126], [1330, 130], [R, 126]], 12, 0);

const dome = (x: number, y: number, r: number) => `M${x - r} ${y}C${x - r * 1.02} ${y - r * 0.56} ${x - r * 0.62} ${y - r * 0.86} ${x - r * 0.2} ${y - r * 0.98}Q${x - r * 0.05} ${y - r * 1.03} ${x} ${y - r * 1.12}Q${x + r * 0.05} ${y - r * 1.03} ${x + r * 0.2} ${y - r * 0.98}C${x + r * 0.62} ${y - r * 0.86} ${x + r * 1.02} ${y - r * 0.56} ${x + r} ${y}Z`;
const minaret = (x: number, top: number, w: number) => `M${x - w} ${SHORE}V${top + 38}H${x - w - 1.5}V${top + 35.8}H${x - w * 0.9}V${top + 17}H${x - w - 1.1}V${top + 15}H${x - w * 0.8}V${top}L${x} ${top - 18}L${x + w * 0.8} ${top}V${top + 15}H${x + w + 1.1}V${top + 17}H${x + w * 0.9}V${top + 35.8}H${x + w + 1.5}V${top + 38}H${x + w}V${SHORE}Z`;
const box = (x: number, y: number, w: number) => `M${x} ${y}h${w}V${SHORE}h-${w}Z`;
const MOSQUE = [
    minaret(408, 76, 1.9), minaret(592, 76, 1.9), minaret(383, 104, 1.5), minaret(617, 104, 1.5),
    dome(500, 116, 27), box(471, 115, 58), dome(469, 133, 15), dome(531, 133, 15), dome(500, 137, 19), box(451, 132, 98), dome(442, 147, 9), dome(558, 147, 9), box(431, 146, 138), dome(424, 159, 5.5), dome(576, 159, 5.5), box(418, 158.500, 164)
];
const MOON = 'M497.800 77.200a2.700 2.700 0 1 0 4.400.1 2.050 2.050 0 1 1-4.400-.1Z';

/** Tien Shan spruces: narrow, in steps, thick at the sides of the shore and none before the mosque. */
const TREES = (() => {
    const rnd = dice(3301), out: string[] = [];
    for (let x = L; x < R; x += 5.5 + (rnd() + 0.5) * 9) {
        const off = Math.abs(x - LIGHT);
        if (off < 118 || rnd() + 0.5 > Math.min(0.94, (off - 90) / 190)) continue;
        const h = (9 + (rnd() + 0.5) * 17) * Math.min(1.25, 0.62 + off / 420), w = h * 0.17, y = SHORE + 1, step = h / 5;
        const side: P[] = [];
        for (let k = 1; k <= 5; k++) { const a = w * (k / 5), yy = y - h + step * k; side.push([a, yy], [a * 0.5, yy - 0.3]); }
        out.push(`${path([[x, y - h], ...side.map(([a, yy]) => [x + a, yy] as P), ...[...side].reverse().map(([a, yy]) => [x - a, yy] as P)])}Z`);
    }
    return out.join('');
})();
const RIPPLES = (() => { const rnd = dice(61); return Array.from({ length: 26 }, (_, i) => { const y = SHORE + 3 + ((i % 9) + 1) * 4.300, w = 12 + (rnd() + 0.5) * 52, x = LIGHT + rnd() * (150 + (y - SHORE) * 9); return `M${(x - w / 2).toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}`; }).join(''); })();

export const Skyline: React.FC<{ phase?: SkyPhase; mosque?: boolean }> = ({ phase, mosque = true }) => {
    const id = useId().replace(/[^a-z0-9]/gi, ''), u = (k: string) => `url(#${id}${k})`;
    const fade = (k: string, cls: string, y1: number, y2: number, a: number, b: number) => <linearGradient id={`${id}${k}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y1} y2={y2}><stop className={cls} stopOpacity={a} /><stop offset="1" className={cls} stopOpacity={b} /></linearGradient>;
    return (
        <div className="horizon" data-phase={phase} aria-hidden="true">
            <svg viewBox={`${L} 0 ${R - L} ${DEEP}`} preserveAspectRatio="xMidYMax slice">
                <defs>
                    {fade('far', 'hz-far', 10, 150, 1, 0.1)}{fade('fs', 'hz-deep', 10, 140, 0.62, 0)}{fade('snow', 'hz-snow', 8, 74, 0.9, 0.12)}
                    {fade('mid', 'hz-mid', 80, 176, 1, 0.35)}{fade('ms', 'hz-deep', 80, 172, 0.6, 0)}{fade('cut', 'hz-deep', 20, 150, 0.34, 0)}
                    {fade('rim', 'hz-rim', 60, 168, 0.95, 0.08)}{fade('lake', 'hz-light', SHORE, DEEP, 0.2, 0)}{fade('back', 'hz-dark', SHORE, DEEP - 6, 0.85, 0)}
                    <radialGradient id={`${id}sun`}><stop className="hz-light" stopOpacity=".62" /><stop offset=".4" className="hz-light" stopOpacity=".2" /><stop offset="1" className="hz-light" stopOpacity="0" /></radialGradient>
                    <linearGradient id={`${id}edge`} gradientUnits="userSpaceOnUse" x1={L} x2={R} y1="0" y2="0"><stop offset=".24" className="hz-rim" stopOpacity="0" /><stop offset=".5" className="hz-rim" /><stop offset=".76" className="hz-rim" stopOpacity="0" /></linearGradient>
                </defs>
                <ellipse cx="500" cy="96" rx="420" ry="104" fill={u('sun')} opacity=".45" />
                <path d={FAR.body} fill={u('far')} /><path d={FAR.snow} fill={u('snow')} /><path d={FAR.cuts} fill={u('cut')} /><path d={FAR.shade} fill={u('fs')} />
                <ellipse cx="500" cy="142" rx="340" ry="66" fill={u('sun')} opacity=".8" />
                <path d={MID.body} fill={u('mid')} /><path d={MID.cuts} fill={u('cut')} /><path d={MID.shade} fill={u('ms')} /><path d={MID.crest} className="hz-line" stroke={u('edge')} />
                <ellipse cx="500" cy="158" rx="190" ry="46" fill={u('sun')} />
                <rect x={L} y={SHORE} width={R - L} height={DEEP - SHORE} fill={u('lake')} />
                {mosque && <g transform={`translate(0 ${SHORE * 2}) scale(1 -1)`}><g transform={`translate(0 ${SHORE * 0.42}) scale(1 .58)`} fill={u('back')} className="hz-back">{MOSQUE.map(d => <path key={d} d={d} />)}</g></g>}
                <path d={RIPPLES} className="hz-ripple" />
                {mosque && <>
                    <g className="hz-rims" stroke={u('rim')}>{MOSQUE.map(d => <path key={d} d={d} />)}</g><g className="hz-dark-fill">{MOSQUE.map(d => <path key={d} d={d} />)}</g>
                    <path d="M500 86v-4" className="hz-pin" /><path d={MOON} className="hz-crown" />
                </>}
                <path d={`${TREES}M${L} ${SHORE - 1}H${R}V${SHORE + 1.400}H${L}Z`} className="hz-dark-fill" />
            </svg>
        </div>
    );
};
