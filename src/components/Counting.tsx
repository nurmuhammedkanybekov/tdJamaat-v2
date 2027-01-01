import React from 'react';
import { Mark } from './Ornament';
import { t } from '../i18n';

const N = 33;
const BEADS = Array.from({ length: N }, (_, i) => { const a = ((i + 1) / (N + 1)) * 2 * Math.PI - Math.PI / 2; return [100 + 92 * Math.cos(a), 100 + 92 * Math.sin(a)] as const; });

/** Waiting is counted on a string of thirty-three beads. The first screen in index.html shows the same one, so they pass into each other. */
export const Counting: React.FC<{ size?: number; mark?: boolean; say?: React.ReactNode; className?: string }> = ({ size = 92, mark, say, className = '' }) => (
    <div className={`cnt ${className}`} role="status" aria-label={t('Жүктөлүүдө')}>
        <span className="cnt-ring" style={{ width: size, height: size }}>
            <svg viewBox="0 0 200 200" aria-hidden="true">
                {BEADS.map(([x, y], i) => <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={size < 120 ? 4.200 : 3} style={{ animationDelay: `${(i * 0.08 - 2.720).toFixed(2)}s` }} />)}
                <path d="M100 2V14" />
            </svg>
            {mark && <Mark size={size * 0.46} solid />}
        </span>
        {say && <p>{say}</p>}
    </div>
);
