import React, { useId } from 'react';
import { Mark } from './Ornament';
import { t } from '../i18n';

const LINE = 'M-130 270H84V132C84 92 142 62 180 18C218 62 276 92 276 132V270H490';
const INNER = 'M95 270V134C95 101 146 74 180 36C214 74 265 101 265 134V270';

/** Waiting is a light that goes along one gold line: over the ground, up the arch and out again. With `mark` the emblem hangs in the arch like a lamp,
    and it is the same picture as the first screen in index.html, so the two pass into each other. Small, a mosque lamp hangs there. */
export const Counting: React.FC<{ size?: number; mark?: boolean; say?: React.ReactNode; className?: string }> = ({ size = 128, mark, say, className = '' }) => {
    const id = useId().replace(/\W/g, '');
    return (
        <div className={`cnt ${className}`} role="status" aria-label={t('Жүктөлүүдө')}>
            <span className="cnt-arch" data-small={!mark || undefined} style={{ width: size, height: size / 1.2 }}>
                <svg viewBox="0 0 360 300" aria-hidden="true">
                    <defs>
                        <radialGradient id={`${id}l`} gradientUnits="userSpaceOnUse" cx="180" cy="158" r="120"><stop stopColor="#ffcf7a" stopOpacity=".34" /><stop offset=".5" stopColor="#ffcf7a" stopOpacity=".1" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient>
                        <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="-130" x2="490" y1="0" y2="0"><stop stopColor="currentColor" stopOpacity="0" /><stop offset=".3" stopColor="currentColor" /><stop offset=".7" stopColor="currentColor" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient>
                        <radialGradient id={`${id}p`}><stop stopColor="#ffcf7a" stopOpacity=".26" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient>
                        <linearGradient id={`${id}w`} gradientUnits="userSpaceOnUse" x1="-130" x2="490" y1="0" y2="0"><stop className="cnt-w" stopOpacity="0" /><stop offset=".3" className="cnt-w" /><stop offset=".7" className="cnt-w" /><stop offset="1" className="cnt-w" stopOpacity="0" /></linearGradient>
                    </defs>
                    <path d="M84 270V132C84 92 142 62 180 18C218 62 276 92 276 132V270Z" fill={`url(#${id}l)`} /><ellipse cx="180" cy="271" rx="118" ry="13" fill={`url(#${id}p)`} />
                    {mark && <path className="cnt-inner" d={INNER} />}<path className="cnt-chain" d={mark ? 'M180 36V109' : 'M180 18V96M180 96L160 124M180 96L200 124'} />
                    {!mark && <path className="cnt-lamp" d="M157 124H203L191 147C209 153 217 165 217 178C217 192 207 202 193 206L199 220H161L167 206C153 202 143 192 143 178C143 165 151 153 169 147Z" />}
                    <path className="cnt-line" d={LINE} stroke={`url(#${id}g)`} /><path className="cnt-run" pathLength="100" d={LINE} stroke={`url(#${id}w)`} />
                </svg>
                {mark && <Mark size={104} solid />}
            </span>
            {say && <p>{say}</p>}
        </div>
    );
};
