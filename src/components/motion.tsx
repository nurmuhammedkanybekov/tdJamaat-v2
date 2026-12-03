// Small motion helpers: numbers that count up, sections that reveal on
// scroll, and the night sky. Everything respects "reduce motion".
import React, { useEffect, useRef, useState } from 'react';
import { reduced, useReveal } from '../hooks/useReveal';

const easeOut = (x: number) => 1 - Math.pow(1 - x, 4);

/** A number that counts from where it was to `value` (from 0 the first time). */
export const CountUp: React.FC<{ value: number; decimals?: number; duration?: number; group?: boolean; className?: string; style?: React.CSSProperties }> = ({ value, decimals = 1, duration = 1400, group, className, style }) => {
    const [shown, setShown] = useState(() => (reduced() ? value : 0));
    const from = useRef(reduced() ? value : 0);
    const el = useRef<HTMLSpanElement>(null);
    // Counting starts once the number is on screen (not while scrolled away).
    const [seen, setSeen] = useState(() => reduced() || typeof IntersectionObserver === 'undefined');
    useEffect(() => {
        if (seen || !el.current) return;
        const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold: 0.2 });
        io.observe(el.current);
        return () => io.disconnect();
    }, [seen]);
    useEffect(() => {
        if (!seen) return;
        if (reduced() || !Number.isFinite(value)) { setShown(value); from.current = value; return; }
        const start = performance.now(), a = from.current, b = value;
        let raf = 0;
        const tick = (now: number) => {
            const p = Math.min(1, (now - start) / duration);
            setShown(a + (b - a) * easeOut(p));
            if (p < 1) raf = requestAnimationFrame(tick); else from.current = b;
        };
        raf = requestAnimationFrame(tick);
        return () => { cancelAnimationFrame(raf); from.current = b; };
    }, [value, duration, seen]);
    const factor = Math.pow(10, decimals);
    const rounded = Math.round(shown * factor) / factor;
    // group: thousands apart (20 984), the way the community page writes them
    const text = group ? rounded.toLocaleString('ru-RU') : rounded.toString();
    return <span ref={el} className={className} style={style}>{text}</span>;
};

/** A section that rises into view. */
export const Reveal: React.FC<React.HTMLAttributes<HTMLElement> & { as?: 'section' | 'div' }> = ({ as = 'div', className = '', children, ...rest }) => {
    const ref = useReveal<HTMLElement>();
    const Tag = as as 'div';
    return <Tag ref={ref as React.Ref<HTMLDivElement>} className={`reveal ${className}`} {...rest}>{children}</Tag>;
};

// Deterministic "random" so the sky is the same on every render.
const rand = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

/** Faint twinkling stars (dark theme only; hidden by CSS in the light one).
 *  `rich`: the night of My Day — three depths of stars, a faint band of the
 *  Milky Way, Үркөр (the Pleiades, by which the Kyrgyz kept their year) and
 *  meteors that come from anywhere, now and then. */
export const StarField: React.FC<{ count?: number; className?: string; rich?: boolean }> = ({ count = 46, className = '', rich = false }) => (
    <div className={`starfield ${rich ? 'is-rich' : ''} ${className}`} aria-hidden="true">
        {rich && <span className="milky" />}
        {Array.from({ length: count }, (_, i) => {
            // More stars high up, fewer toward the page; one in nine a four-pointed
            // star (the шырдак's star), the rest fine points of three sizes.
            const y = Math.pow(rand(i + 101), 1.7) * 100;
            const kind = rand(i + 7) > 0.89 ? 'spark' : rand(i + 9) > 0.7 ? 'mid' : rich && rand(i + 13) > 0.45 ? 'far' : undefined;
            return (
                <i key={i} className={kind}
                    style={{
                        left: `${(rand(i) * 100).toFixed(2)}%`,
                        top: `${y.toFixed(2)}%`,
                        ['--d' as string]: `${(4 + rand(i + 33) * 6).toFixed(2)}s`,
                        ['--delay' as string]: `${(rand(i + 55) * 7).toFixed(2)}s`,
                        ['--o' as string]: ((0.3 + rand(i + 77) * 0.6) * (1 - y / 160)).toFixed(2)
                    }}
                />
            );
        })}
        {rich && Array.from({ length: 34 }, (_, i) => {
            // The Milky Way's dust: small, close, along one slanted band.
            const tt = rand(i + 500), w = (rand(i + 600) - 0.5) * 14;
            return <i key={`m${i}`} className="dust" style={{ left: `${(tt * 110 - 5).toFixed(2)}%`, top: `${(8 + tt * 34 + w).toFixed(2)}%`, ['--d' as string]: `${(5 + rand(i + 700) * 5).toFixed(2)}s`, ['--delay' as string]: `${(rand(i + 800) * 6).toFixed(2)}s`, ['--o' as string]: (0.25 + rand(i + 900) * 0.35).toFixed(2) }} />;
        })}
        {rich && <span className="urkor">{[[0, 0], [9, -3], [15, 3], [6, 8], [20, -6], [25, 2], [13, 12]].map(([x, y], i) => <i key={i} style={{ left: x, top: y, ['--delay' as string]: `${i * 0.6}s` }} />)}</span>}
        {rich ? <Meteors /> : <b className="shooting" />}
    </div>
);

/** Meteors from anywhere: each from a different edge, angle, speed and length;
 *  now and then two together, and rarely a long golden one. Only while the
 *  page is seen; none when motion is reduced. */
const Meteors: React.FC = () => {
    const [list, setList] = useState<Array<{ id: number; style: React.CSSProperties; gold: boolean }>>([]);
    useEffect(() => {
        if (reduced()) return;
        let id = 0, tm = 0;
        const one = (delay = 0) => {
            const fromLeft = Math.random() < 0.5;
            const angle = 14 + Math.random() * 34;               // degrees below the horizon
            const gold = Math.random() < 0.12;
            const len = gold ? 170 + Math.random() * 90 : 70 + Math.random() * 90;
            const dist = (gold ? 55 : 30) + Math.random() * 30;   // vw travelled
            const rad = angle * Math.PI / 180;
            const dx = (fromLeft ? 1 : -1) * Math.cos(rad) * dist, dy = Math.sin(rad) * dist;
            const style = {
                left: `${fromLeft ? -5 + Math.random() * 60 : 45 + Math.random() * 60}%`,
                top: `${Math.random() * 38}%`,
                width: `${len}px`,
                ['--rot' as string]: `${fromLeft ? angle : 180 - angle}deg`,
                ['--dx' as string]: `${dx.toFixed(1)}vw`,
                ['--dy' as string]: `${dy.toFixed(1)}vw`,
                ['--t' as string]: `${(gold ? 1.9 : 0.9 + Math.random() * 0.7).toFixed(2)}s`,
                animationDelay: `${delay}ms`
            } as React.CSSProperties;
            const me = ++id;
            setList(l => [...l.slice(-4), { id: me, style, gold }]);
            window.setTimeout(() => setList(l => l.filter(x => x.id !== me)), 3200 + delay);
        };
        const next = () => {
            tm = window.setTimeout(() => {
                if (document.visibilityState === 'visible') { one(); if (Math.random() < 0.18) one(250 + Math.random() * 500); }
                next();
            }, 6000 + Math.random() * 11000);
        };
        tm = window.setTimeout(() => { one(); next(); }, 1800);
        return () => window.clearTimeout(tm);
    }, []);
    return <>{list.map(m => <b key={m.id} className={`meteor ${m.gold ? 'is-gold' : ''}`} style={m.style} />)}</>;
};

/** Gold sparks bursting once from the centre (a week that is complete). */
export const Sparks: React.FC<{ count?: number }> = ({ count = 22 }) => (
    <span className="sparks" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => {
            const angle = (i / count) * Math.PI * 2 + rand(i) * 0.4;
            const dist = 120 + rand(i + 9) * 150;
            return (
                <i
                    key={i}
                    style={{
                        ['--x' as string]: `${(Math.cos(angle) * dist).toFixed(1)}px`,
                        ['--y' as string]: `${(Math.sin(angle) * dist * 0.6).toFixed(1)}px`,
                        ['--delay' as string]: `${(1500 + rand(i + 21) * 350).toFixed(0)}ms`,
                        ['--s' as string]: (0.6 + rand(i + 4) * 0.9).toFixed(2)
                    }}
                />
            );
        })}
    </span>
);

/** The sky behind the header: tinted by the time of day (src/utils/sky.ts),
 *  with the sun or the moon on its arc when `body` is set. */
export const SkyLayer: React.FC<{ phase: string; body?: 'sun' | 'moon'; progress?: number }> = ({ phase, body, progress = 0.5 }) => (
    <div className={`sky sky-${phase}`} aria-hidden="true">
        {body && (
            <span className={`sky-body sky-${body}`} style={{ left: `calc(var(--sky-l0) + var(--sky-lw) * ${progress.toFixed(3)})`, top: `calc(5rem - ${(Math.sin(progress * Math.PI) * 1.5).toFixed(2)}rem)` }}>
                {/* By day the sun turns its rays, slowly. */}
                {/* Soft shafts of light falling from the sun, uneven, swaying slowly. */}
                {body === 'sun' && <i className="sun-shafts" />}
                {body === 'sun' && <i className="sun-shafts is-b" />}
                {body === 'sun' && <i className="sun-rays" />}
                {/* An engraved sun: a hairline ring and eight diamond rays, turning slowly. */}
                {body === 'sun' && (
                    <svg className="sun-crown" viewBox="-50 -50 100 100" aria-hidden="true">
                        <circle r="27" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.7" />
                        <circle r="35" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1 3.2" opacity="0.55" />
                        {Array.from({ length: 8 }, (_, k) => (
                            <path key={k} transform={`rotate(${k * 45})`} d={k % 2 ? 'M0 -41 L2 -37.5 L0 -34 L-2 -37.5 Z' : 'M0 -46 L2.6 -41 L0 -36 L-2.6 -41 Z'} fill="currentColor" opacity={k % 2 ? 0.6 : 0.9} />
                        ))}
                    </svg>
                )}
                {body === 'moon' && (
                    <svg viewBox="0 0 40 40" width="100%" height="100%"><defs><mask id="sky-moon"><rect width="40" height="40" fill="#fff" /><circle cx="26" cy="15" r="13" fill="#000" /></mask></defs><circle cx="20" cy="20" r="15" fill="currentColor" mask="url(#sky-moon)" /></svg>
                )}
            </span>
        )}
    </div>
);

/** The day's own life over the header, as the stars are the night's: soft
 *  clouds crossing slowly and fine gold motes rising in the light. */
export const DayField: React.FC<{ count?: number }> = ({ count = 30 }) => (
    <div className="dayfield" aria-hidden="true">
        <span className="day-haze" />
        <span className="cloud c1" /><span className="cloud c2" /><span className="cloud c3" />
        {/* The day's own stars: four-pointed glints that catch the light now and then. */}
        {Array.from({ length: 16 }, (_, i) => (
            <b key={`g${i}`} className="glint" style={{
                left: `${(4 + rand(i + 501) * 92).toFixed(2)}%`,
                top: `${(3 + rand(i + 533) * 30).toFixed(2)}%`,
                ['--d' as string]: `${(4 + rand(i + 557) * 5).toFixed(2)}s`,
                ['--delay' as string]: `${(rand(i + 589) * 7).toFixed(2)}s`,
                ['--s' as string]: (0.55 + rand(i + 613) * 0.9).toFixed(2)
            }} />
        ))}
        {Array.from({ length: count }, (_, i) => (
            <i key={i} style={{
                left: `${(rand(i + 3) * 100).toFixed(2)}%`,
                top: `${(30 + rand(i + 211) * 65).toFixed(2)}%`,
                ['--d' as string]: `${(9 + rand(i + 43) * 9).toFixed(2)}s`,
                ['--delay' as string]: `${(rand(i + 65) * 9).toFixed(2)}s`,
                ['--s' as string]: (0.6 + rand(i + 87) * 1.1).toFixed(2)
            }} />
        ))}
    </div>
);

/** A border of ram's horns (кочкор мүйүз), as on the edge of a шырдак. */
export const HornBand: React.FC<{ className?: string }> = ({ className = '' }) => (
    <svg className={`horn-band ${className}`} width="100%" height="16" aria-hidden="true">
        <defs>
            <pattern id="horn-tile" width="56" height="16" patternUnits="userSpaceOnUse">
                <path d="M28 9 C 23 9, 20 3.5, 15 3.5 C 11 3.5, 10 8.5, 13.5 9 C 16 9.4, 16.6 6.8, 14.8 6.6" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
                <path d="M28 9 C 33 9, 36 3.5, 41 3.5 C 45 3.5, 46 8.5, 42.5 9 C 40 9.4, 39.4 6.8, 41.2 6.6" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
                <path d="M28 6.6 L30 9 L28 11.4 L26 9 Z" fill="none" stroke="currentColor" strokeWidth="0.9" />
                <path d="M0 13.5 H56" stroke="currentColor" strokeWidth="0.6" opacity="0.6" />
            </pattern>
        </defs>
        <rect width="100%" height="16" fill="url(#horn-tile)" />
    </svg>
);
