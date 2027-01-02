import React from 'react';
import type { SkyPhase } from '../utils/sky';

/** The land far behind: the rock of the Kyrgyz Ala-Too from open elevation data (Mapzen terrain tiles, SRTM), its great masses set for this page, so one mountain rules,
    a second answers it, and a valley stands open in the middle. One mask for the body and two for the light on the snow, from the east before noon and from the west after it.
    The tone follows the hour by [data-phase] in index.css. */
export const Skyline: React.FC<{ phase?: SkyPhase }> = ({ phase }) => (
    <div className="horizon" data-phase={phase} data-side={phase === 'noon' || phase === 'afternoon' || phase === 'sunset' ? 'west' : 'east'} aria-hidden="true"><span className="hz-range" /><span className="hz-snow" /></div>
);
