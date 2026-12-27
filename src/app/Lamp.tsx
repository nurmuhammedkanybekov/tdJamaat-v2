import React from 'react';

/** A mosque lamp on its chain. Drawn around 0,0, which is where the chain begins. */
const BODY = 'M-8.5 -10H8.5L4.6 -1.5C10 1 13 5.2 13 10C13 16.4 8.4 20 3.6 21.2L6 25.5H-6L-3.6 21.2C-8.4 20 -13 16.4 -13 10C-13 5.2 -10 1 -4.6 -1.5Z';
export const Lamp: React.FC<{ x: number; y: number; size?: number; chain?: number; lit?: boolean; glow?: boolean }> = ({ x, y, size = 1, chain = 0, lit, glow }) => (
    <g transform={`translate(${x} ${y})`} className="lamp" data-lit={lit || undefined}>
        {chain > 0 && <path d={`M${-7 * size} ${-10 * size}L0 ${-10 * size - Math.min(12, chain)}L${7 * size} ${-10 * size}M0 ${-10 * size - Math.min(12, chain)}V${-10 * size - chain}`} className="lamp-chain" />}
        <g transform={`scale(${size})`}>
            {glow && <circle cx="0" cy="8" r="25" className="lamp-glow" />}
            <path d={BODY} className="lamp-body" />
            <path d="M-11.6 6.5H11.6" className="lamp-band" />
        </g>
    </g>
);
