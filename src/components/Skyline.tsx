import React, { useId } from 'react';
import type { SkyPhase } from '../utils/sky';

/** The horizon under the clock: the real Kyrgyz Ala-Too as it stands south of Bishkek, rendered from open elevation data
    (Mapzen terrain tiles, SRTM). On the left the peaks of Ala-Archa, on the right Semenov-Tian-Shansky, and the valley between them opens behind the mosque.
    Two masks of light are kept, from the east and from the west, so the snow is lit from the side where the sun is at that hour.
    The colours are set by [data-phase] in index.css. */
const FLOOR = 84;
const dome = (x: number, y: number, r: number) => `M${x - r} ${y}C${x - r} ${y - r * 0.56} ${x - r * 0.6} ${y - r * 0.94} ${x} ${y - r * 1.06}C${x + r * 0.6} ${y - r * 0.94} ${x + r} ${y - r * 0.56} ${x + r} ${y}Z`;
const slab = (x0: number, x1: number, y0: number, y1 = FLOOR) => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
const both = (f: (side: 1 | -1) => string) => f(-1) + f(1);
/** A mosque far away on the plain: one dome, two slim minarets, a low hall. It is a shape in the mist like the mountains, and the light in its door is the only thing that is lit. */
const MOSQUE = [
    both(d => { const x = 100 + d * 47; return `M${x} 17L${x + 1} 27V${FLOOR}H${x - 1}V27Z${slab(x - 2, x + 2, 43.500, 45)}${slab(x - 1.400, x + 1.400, 45)}`; }),
    dome(100, 55, 19), slab(80.500, 119.500, 54.500, 60), slab(74, 126, 60), both(d => dome(100 + d * 34, 71, 6.500)), both(d => slab(Math.min(100 + d * 26, 100 + d * 41), Math.max(100 + d * 26, 100 + d * 41), 70.500)),
    'M99.600 29H100.400V36H99.600Z', 'M98.400 26.200a1.900 1.900 0 1 0 3.200 0 1.600 1.600 0 1 1-3.200 0Z'
].join('');
const DOOR = 'M97.600 84V75.500Q97.600 72.800 100 70.800Q102.400 72.800 102.400 75.500V84Z';

const Mosque: React.FC = () => {
    const id = useId().replace(/[^a-z0-9]/gi, '');
    return (
        <svg className="hz-mosque" viewBox="0 12 200 74">
            <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="4" x2="196" y1="0" y2="0"><stop className="hz-floor" stopOpacity="0" /><stop offset=".3" className="hz-floor" /><stop offset=".7" className="hz-floor" /><stop offset="1" className="hz-floor" stopOpacity="0" /></linearGradient></defs>
            <path d={MOSQUE} className="hz-ink" /><path d={DOOR} className="hz-lamps" /><path d={`M4 ${FLOOR}H196V${FLOOR + 0.9}H4Z`} fill={`url(#${id})`} />
        </svg>
    );
};

export const Skyline: React.FC<{ phase?: SkyPhase; mosque?: boolean }> = ({ phase, mosque = true }) => (
    <div className="horizon" data-phase={phase} data-side={phase === 'noon' || phase === 'afternoon' || phase === 'sunset' ? 'west' : 'east'} aria-hidden="true">
        <span className="hz-sky" /><span className="hz-range" /><span className="hz-snow" /><span className="hz-mist" />
        <span className="hz-lake"><i className="hz-range" /><i className="hz-snow" /></span><span className="hz-glow" />
        {mosque && <Mosque />}
    </div>
);
