import React, { useId } from 'react';
import type { SkyPhase } from '../utils/sky';

/** The horizon of the first screen. Far behind, the real Kyrgyz Ala-Too as it stands south of Bishkek, rendered from open elevation data (Mapzen terrain tiles, SRTM):
    one mask for the body and two for the light on the snow, from the east before noon and from the west after it. Before it the mosque, which stands on the line of the prayers.
    The tone follows the hour by [data-phase] in index.css. */
const G = 176;
const dome = (x: number, y: number, r: number) => `M${x - r} ${y}C${x - r * 1.03} ${y - r * 0.6} ${x - r * 0.6} ${y - r * 0.92} ${x} ${y - r * 1.14}C${x + r * 0.6} ${y - r * 0.92} ${x + r * 1.03} ${y - r * 0.6} ${x + r} ${y}Z`;
const slab = (x0: number, x1: number, y: number) => `M${x0} ${y}H${x1}V${G}H${x0}Z`;
const both = (f: (d: 1 | -1) => string) => f(-1) + f(1);
/** A minaret grows out of the corner of the hall: a foot, a shaft that narrows, two balconies and a pointed cap. */
const minaret = (x: number) => `M${x - 4.6} ${G}V150L${x - 3.3} 145V113H${x - 4.9}V110.4H${x - 2.9}V90H${x - 4.3}V87.6H${x - 2.4}V77.5L${x} 62L${x + 2.4} 77.5V87.6H${x + 4.3}V90H${x + 2.9}V110.4H${x + 4.9}V113H${x + 3.3}V145L${x + 4.6} 150V${G}Z`;
/** One building: the great dome, the half domes that carry it down, the hall, and a low arcade to each side. */
const MOSQUE = [
    dome(200, 120, 23), slab(176, 224, 119.5), both(d => dome(200 + d * 31, 138, 13)), slab(158, 242, 137.5), both(d => dome(200 + d * 46, 151, 7)), slab(147, 253, 150.5),
    both(d => minaret(200 + d * 56)), both(d => [0, 1, 2, 3].map(i => dome(200 + d * (66 + i * 10.5), 166, 4.6)).join('')), both(d => slab(Math.min(200 + d * 56, 200 + d * 104), Math.max(200 + d * 56, 200 + d * 104), 165.5))
].join('');
const DOOR = `M195.5 ${G}V166.5C195.5 162.5 198 161 200 158.5C202 161 204.5 162.5 204.5 166.5V${G}Z`;
const WINDOWS = [-15, -9, -3, 3, 9, 15].map(d => `M${200 + d - 1.1} 130.5v-4q0-1.3 1.1-2.1q1.1.8 1.1 2.1v4z`).join('') + both(d => [14, 23, 32].map(i => `M${200 + d * i - 1.3} 168v-5.5q0-1.5 1.3-2.5q1.3 1 1.3 2.5v5.5z`).join(''));
const MOON = 'M198.3 86.3a2.5 2.5 0 1 0 3.4 0 2 2 0 1 1-3.4 0Z';

export const Skyline: React.FC<{ phase?: SkyPhase; mosque?: boolean }> = ({ phase, mosque = true }) => {
    const id = useId().replace(/[^a-z0-9]/gi, '');
    return (
        <div className="horizon" data-phase={phase} data-side={phase === 'noon' || phase === 'afternoon' || phase === 'sunset' ? 'west' : 'east'} aria-hidden="true">
            <span className="hz-range" /><span className="hz-snow" />
            {mosque && <>
                <span className="hz-glow" />
                <svg className="hz-mosque" viewBox="90 58 220 118">
                    <defs>
                        <linearGradient id={`${id}m`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="60" y2="172"><stop className="hz-rim" /><stop offset=".5" className="hz-rim" stopOpacity=".5" /><stop offset="1" className="hz-rim" stopOpacity=".12" /></linearGradient>
                    </defs>
                    <path d={MOSQUE} stroke={`url(#${id}m)`} className="hz-edge" /><path d={MOSQUE} className="hz-ink" /><path d={DOOR} className="hz-door" /><path d={WINDOWS} className="hz-door is-window" />
                    <path d="M200 94.5v-4" stroke={`url(#${id}m)`} className="hz-pin" /><path d={MOON} className="hz-moon" />
                </svg>
            </>}
        </div>
    );
};
