import React, { useId } from 'react';
import type { SkyPhase } from '../utils/sky';

/** The horizon under the clock: the real Kyrgyz Ala-Too as it stands south of Bishkek, rendered from open elevation data
    (Mapzen terrain tiles, SRTM). On the left the peaks of Ala-Archa, on the right Semenov-Tian-Shansky, and the valley between them opens behind the mosque.
    Two masks of light are kept, from the east and from the west, so the snow is lit from the side where the sun is at that hour.
    The colours are set by [data-phase] in index.css. */
const SHORE = 176;
const dome = (x: number, y: number, r: number) => `M${x - r} ${y}C${x - r * 1.02} ${y - r * 0.56} ${x - r * 0.62} ${y - r * 0.86} ${x - r * 0.2} ${y - r * 0.98}Q${x - r * 0.05} ${y - r * 1.03} ${x} ${y - r * 1.12}Q${x + r * 0.05} ${y - r * 1.03} ${x + r * 0.2} ${y - r * 0.98}C${x + r * 0.62} ${y - r * 0.86} ${x + r * 1.02} ${y - r * 0.56} ${x + r} ${y}Z`;
const minaret = (x: number, top: number, w: number) => `M${x - w} ${SHORE}V${top + 38}H${x - w - 1.5}V${top + 35.8}H${x - w * 0.9}V${top + 17}H${x - w - 1.1}V${top + 15}H${x - w * 0.8}V${top}L${x} ${top - 18}L${x + w * 0.8} ${top}V${top + 15}H${x + w + 1.1}V${top + 17}H${x + w * 0.9}V${top + 35.8}H${x + w + 1.5}V${top + 38}H${x + w}V${SHORE}Z`;
const box = (x: number, y: number, w: number) => `M${x} ${y}h${w}V${SHORE}h-${w}Z`;
const MOSQUE = [
    minaret(108, 76, 1.9), minaret(292, 76, 1.9), minaret(83, 104, 1.5), minaret(317, 104, 1.5),
    dome(200, 116, 27), box(171, 115, 58), dome(169, 133, 15), dome(231, 133, 15), dome(200, 137, 19), box(151, 132, 98), dome(142, 147, 9), dome(258, 147, 9), box(131, 146, 138), dome(124, 159, 5.5), dome(276, 159, 5.5), box(118, 158.5, 164)
].join('');
const MOON = 'M197.800 77.200a2.700 2.700 0 1 0 4.400.1 2.050 2.050 0 1 1-4.400-.1Z';
/** Lamps in the windows: one row under the dome and one along the wall. */
const win = (x: number, y: number, w: number, h: number) => `M${x - w} ${y}v-${h}q0-${w * 1.2} ${w}-${w * 1.9}q${w} ${w * 0.7} ${w} ${w * 1.9}v${h}z`;
const LAMPS = [...[-20, -12, -4, 4, 12, 20].map(d => win(200 + d, 128, 1.1, 3.4)), ...[-56, -44, -32, -20, 20, 32, 44, 56].map(d => win(200 + d, 171, 1.5, 5)), win(200, 176, 4.2, 9)].join('');

const Mosque: React.FC = () => {
    const id = useId().replace(/[^a-z0-9]/gi, '');
    return (
        <svg className="hz-mosque" viewBox="60 54 280 123">
            <defs>
                <linearGradient id={`${id}r`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="60" y2="165"><stop className="hz-rim" stopOpacity=".9" /><stop offset="1" className="hz-rim" stopOpacity="0" /></linearGradient>
                <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="72" x2="328" y1="0" y2="0"><stop className="hz-floor" stopOpacity="0" /><stop offset=".25" className="hz-floor" /><stop offset=".75" className="hz-floor" /><stop offset="1" className="hz-floor" stopOpacity="0" /></linearGradient>
            </defs>
            <path d={MOSQUE} className="hz-line" stroke={`url(#${id}r)`} /><path d={MOSQUE} className="hz-ink" />
            <path d={LAMPS} className="hz-lamps" /><path d="M200 86v-4" className="hz-pin" /><path d={MOON} className="hz-crown" />
            <path d={`M72 ${SHORE - 0.2}H328V${SHORE + 1}H72Z`} fill={`url(#${id}f)`} />
        </svg>
    );
};

export const Skyline: React.FC<{ phase?: SkyPhase; mosque?: boolean }> = ({ phase, mosque = true }) => (
    <div className="horizon" data-phase={phase} data-side={phase === 'noon' || phase === 'afternoon' || phase === 'sunset' ? 'west' : 'east'} aria-hidden="true">
        <span className="hz-sky" /><span className="hz-range" /><span className="hz-snow" /><span className="hz-mist" />
        <span className="hz-ground" /><span className="hz-glow" />
        {mosque && <Mosque />}
    </div>
);
