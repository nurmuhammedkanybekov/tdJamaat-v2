import React from 'react';
import { t } from '../i18n';

const HORNS = ['M50 88L50 64C50 42 58 28 71 25C85 22 92 35 87 45C82 54 70 53 70 45C70 39 76 37 79 41', 'M50 88L50 64C50 42 42 28 29 25C15 22 8 35 13 45C18 54 30 53 30 45C30 39 24 37 21 41'];

/** Waiting is the emblem with a light going round its ring. The first screen in index.html draws the same emblem, so the two pass into each other. */
export const Counting: React.FC<{ size?: number; say?: React.ReactNode; className?: string }> = ({ size = 72, say, className = '' }) => (
    <div className={`cnt ${className}`} role="status" aria-label={t('Жүктөлүүдө')}>
        <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
            <circle className="cnt-o" cx="60" cy="60" r="54" /><circle className="cnt-run" cx="60" cy="60" r="54" pathLength="100" />
            <g transform="translate(17 25) scale(0.86)">{HORNS.map(d => <path key={d} d={d} />)}</g>
            <path className="cnt-moon" d="M59.67 17.52A12.5 12.5 0 1 0 70.59 34.68A10.2 10.2 0 0 1 59.67 17.52Z" />
        </svg>
        {say && <p>{say}</p>}
    </div>
);
