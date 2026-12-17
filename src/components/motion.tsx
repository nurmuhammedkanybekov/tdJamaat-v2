// Small motion helpers: numbers that count up, sections that reveal on
// scroll, and the night sky. Everything respects "reduce motion".
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
 *  `rich`: the night of My Day — three depths of stars, the Milky Way's dust, Үркөр (the Pleiades, by which the Kyrgyz kept their year) and
 *  meteors that come from anywhere, now and then. */
/** `even`: the stars spread over the whole field (My Day at night, where the sky goes down to the horizon), not gathered high up. */
export const StarField: React.FC<{ count?: number; className?: string; rich?: boolean; even?: boolean }> = ({ count = 46, className = '', rich = false, even = false }) => (
    <div className={`starfield ${rich ? 'is-rich' : ''} ${className}`} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => {
            // More stars high up, fewer toward the page; one in nine a four-pointed
            // star (the шырдак's star), the rest fine points of three sizes.
            const y = even ? rand(i + 101) * 100 : Math.pow(rand(i + 101), 1.7) * 100;
            const x = rand(i) * 100;
            // The four-pointed stars are big enough to read as marks, so they
            // keep to the sides of the sky, clear of the logo, the buttons and
            // the page's name; the fine points may be anywhere.
            const margin = (x < 14 || x > 86) && y > 22 && y < 85;
            const kind = rand(i + 7) > 0.89 ? (margin ? 'spark' : 'mid') : rand(i + 9) > 0.7 ? 'mid' : rich && rand(i + 13) > 0.45 ? 'far' : undefined;
            return (
                <i key={i} className={kind}
                    style={{
                        left: `${x.toFixed(2)}%`,
                        top: `${y.toFixed(2)}%`,
                        ['--d' as string]: `${(4 + rand(i + 33) * 6).toFixed(2)}s`,
                        ['--delay' as string]: `${(rand(i + 55) * 7).toFixed(2)}s`,
                        ['--o' as string]: ((0.3 + rand(i + 77) * 0.6) * (even ? 1 : 1 - y / 160)).toFixed(2)
                    }}
                />
            );
        })}
        {rich && Array.from({ length: 34 }, (_, i) => {
            // The Milky Way's dust: small, close, along one slanted band.
            const tt = rand(i + 500), w = (rand(i + 600) - 0.5) * 14;
            return <i key={`m${i}`} className="dust" style={{ left: `${(tt * 110 - 5).toFixed(2)}%`, top: `${(8 + tt * 34 + w).toFixed(2)}%`, ['--d' as string]: `${(5 + rand(i + 700) * 5).toFixed(2)}s`, ['--delay' as string]: `${(rand(i + 800) * 6).toFixed(2)}s`, ['--o' as string]: (0.25 + rand(i + 900) * 0.35).toFixed(2) }} />;
        })}
        {rich && <>{(['urkor', 'jetigen', 'orion', 'cassiopeia'] as const).map(n => <Constellation key={n} name={n} />)}</>}
        <Meteors rich={rich} />
    </div>
);

/* ── Meteors, the way the real sky has them ─────────────────────────────
 * Most are faint and quick, a thin scratch of light. Some are clear, with a
 * head that flickers. A few are bright and leave a glowing train that hangs
 * for a moment after them. Rarely an earthgrazer runs long and low, nearly
 * flat; and very rarely a fireball, slow and coloured, that breaks apart at
 * the end. Now and then a small shower: several from one point in the sky,
 * each going its own way out from it.
 *
 * The whole meteor (head, tail, train, pieces) moves as one: a single
 * element carries it along its path, the parts inside only change light. */
type MeteorKind = 'faint' | 'clear' | 'bright' | 'grazer' | 'fireball';
type Meteor = { id: number; kind: MeteorKind; style: React.CSSProperties; life: number; path: { x: number; y: number; dx: number; dy: number; rot: number; dist: number } };

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);
// Tints from what burns: most white, some ice-blue, magnesium green, sodium amber, gold.
const TINTS = {
    white: ['#fffaf0', '#fff4d6'], ice: ['#eef4ff', '#cfe0ff'], green: ['#e6fff0', '#9dffc4'],
    amber: ['#fff0d6', '#ffbf6e'], gold: ['#fff6dc', '#f2cf7d']
} as const;

const makeMeteor = (id: number, kind: MeteorKind, at: { x: number; y: number; rot: number; dx?: number; dy?: number }, wait: number): Meteor => {
    const spec = {
        faint: { len: [40, 90], w: 1, t: [0.35, 0.6], dist: [140, 260], tint: () => pick(['white', 'white', 'ice'] as const), train: 0 },
        clear: { len: [90, 170], w: 1.3, t: [0.7, 1.15], dist: [220, 420], tint: () => pick(['white', 'white', 'ice', 'gold'] as const), train: 0 },
        bright: { len: [150, 240], w: 1.8, t: [1.0, 1.5], dist: [320, 520], tint: () => pick(['white', 'gold', 'green', 'ice'] as const), train: between(1.6, 2.6) },
        grazer: { len: [220, 320], w: 1.2, t: [2.4, 3.2], dist: [620, 920], tint: () => pick(['amber', 'gold'] as const), train: between(1.2, 1.8) },
        fireball: { len: [200, 300], w: 2.6, t: [1.7, 2.3], dist: [380, 560], tint: () => pick(['green', 'amber', 'gold'] as const), train: between(2.4, 3.4) }
    }[kind];
    const t = between(spec.t[0], spec.t[1]);
    const dist = between(spec.dist[0], spec.dist[1]);
    const [c, g] = TINTS[spec.tint()];
    const style = {
        left: `calc(${at.x.toFixed(1)}% + ${(at.dx ?? 0).toFixed(0)}px)`, top: `calc(${at.y.toFixed(1)}% + ${(at.dy ?? 0).toFixed(0)}px)`,
        ['--rot' as string]: `${at.rot.toFixed(1)}deg`,
        ['--len' as string]: `${between(spec.len[0], spec.len[1]).toFixed(0)}px`,
        ['--dist' as string]: `${dist.toFixed(0)}px`,
        ['--w' as string]: `${spec.w}px`,
        ['--t' as string]: `${t.toFixed(2)}s`,
        ['--train' as string]: `${spec.train.toFixed(2)}s`,
        ['--wait' as string]: `${wait}ms`,
        ['--c' as string]: c, ['--g' as string]: g
    } as React.CSSProperties;
    return { id, kind, style, life: wait + (t + spec.train) * 1000 + 400, path: { x: at.x, y: at.y, dx: at.dx ?? 0, dy: at.dy ?? 0, rot: at.rot, dist } };
};

/** Would this meteor pass behind something solid in front of the sky (the
 *  dial on My Day)? Then it would vanish halfway — choose another path. */
const hidden = (sky: HTMLElement | null, m: Meteor) => {
    if (!sky) return false;
    const box = sky.getBoundingClientRect();
    const sx = box.left + m.path.x / 100 * box.width + m.path.dx, sy = box.top + m.path.y / 100 * box.height + m.path.dy;
    const a = m.path.rot * Math.PI / 180, ex = sx + Math.cos(a) * m.path.dist, ey = sy + Math.sin(a) * m.path.dist;
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-sky-cover]'))) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2, rad = Math.max(r.width, r.height) / 2 + 16;
        // distance from the circle's centre to the meteor's path
        const vx = ex - sx, vy = ey - sy, len2 = vx * vx + vy * vy;
        const k = Math.max(0, Math.min(1, ((cx - sx) * vx + (cy - sy) * vy) / len2));
        if (Math.hypot(sx + k * vx - cx, sy + k * vy - cy) < rad) return true;
    }
    return false;
};

const Meteors: React.FC<{ rich?: boolean }> = ({ rich = false }) => {
    const [list, setList] = useState<Meteor[]>([]);
    const mark = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (reduced()) return;
        let id = 0, tm = 0, lastSide = -1;
        const timers: number[] = [];
        const sky = () => mark.current?.parentElement ?? null;
        const add = (m: Meteor) => {
            setList(l => [...l.slice(-9), m]);
            timers.push(window.setTimeout(() => setList(l => l.filter(x => x.id !== m.id)), m.life));
        };
        const kindNow = (): MeteorKind => {
            const r = Math.random();
            return r < 0.44 ? 'faint' : r < 0.78 ? 'clear' : r < 0.9 ? 'bright' : r < 0.95 ? 'grazer' : 'fireball';
        };
        const single = () => {
            for (let tries = 0; tries < 12; tries++) {
                const m = singleOnce();
                if (!hidden(sky(), m)) { add(m); return; }
            }
        };
        const singleOnce = (): Meteor => {
            const kind = kindNow();
            // Never the same third of the sky twice running.
            let side = Math.floor(Math.random() * 3);
            if (side === lastSide) side = (side + 1 + Math.floor(Math.random() * 2)) % 3;
            lastSide = side;
            const right = side === 0 ? true : side === 2 ? false : Math.random() < 0.5;
            if (kind === 'grazer') {
                // Long and low, from near the edge, almost flat.
                const tilt = between(3, 11);
                return makeMeteor(++id, kind, { x: right ? between(-4, 18) : between(82, 104), y: between(8, 40), rot: right ? tilt : 180 - tilt }, 0);
            }
            const tilt = kind === 'fireball' ? between(20, 50) : between(10, 68);
            return makeMeteor(++id, kind, { x: side * 33 + Math.random() * 33, y: between(0, 46), rot: right ? tilt : 180 - tilt }, 0);
        };
        const shower = () => {
            // A radiant: every meteor starts a little way out from it and keeps going out.
            const x = between(15, 85), y = between(4, 30);
            const n = 3 + Math.floor(Math.random() * 3);
            let wait = 0;
            for (let k = 0; k < n; k++) {
                const dir = between(15, 165);                    // downward, any side
                const r = between(18, 70), rad = dir * Math.PI / 180;
                const m = makeMeteor(++id, Math.random() < 0.65 ? 'faint' : 'clear', { x, y, rot: dir, dx: Math.cos(rad) * r, dy: Math.sin(rad) * r }, wait);
                if (hidden(sky(), m)) continue;
                add(m);
                wait += 250 + Math.random() * 700;
            }
        };
        const next = () => {
            tm = window.setTimeout(() => {
                if (document.visibilityState === 'visible') {
                    if (Math.random() < (rich ? 0.1 : 0.05)) shower();
                    else { single(); if (Math.random() < 0.12) timers.push(window.setTimeout(single, between(300, 1400))); }
                }
                next();
            }, rich ? between(3000, 9000) : between(7000, 17000));
        };
        tm = window.setTimeout(() => { single(); next(); }, rich ? 1200 : between(2500, 5000));
        return () => { window.clearTimeout(tm); timers.forEach(x => window.clearTimeout(x)); };
    }, [rich]);
    return <><span ref={mark} hidden />{list.map(m => (
        <b key={m.id} className={`meteor is-${m.kind}`} style={m.style}>
            {(m.kind === 'bright' || m.kind === 'grazer' || m.kind === 'fireball') && <span className="m-train" />}
            <span className="m-fly">
                <span className="m-tail" />
                <span className="m-head" />
                {m.kind === 'fireball' && <><span className="m-bit" /><span className="m-bit" /><span className="m-bit" /></>}
            </span>
        </b>
    ))}</>;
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

/* ── The moon as it is tonight ───────────────────────────────────────────
   Its age from a known new moon (6 Jan 2000, 18:14 UTC) and the synodic
   month; the lit part bounded by the limb and the terminator (an ellipse
   whose width follows the phase). Waxing, the light is on the right; waning,
   on the left (as seen from the north). The dark part keeps its earthshine,
   the lit part a few soft seas, and its light grows with how full it is. */
const SYNODIC = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const moonPhase = (d = new Date()) => {
    const age = ((((d.getTime() - NEW_MOON) / 86400000) % SYNODIC) + SYNODIC) % SYNODIC;
    const phi = (2 * Math.PI * age) / SYNODIC;
    return { age, waxing: age < SYNODIC / 2, lit: (1 - Math.cos(phi)) / 2, cos: Math.cos(phi) };
};
const litPath = (r: number, cx: number, cy: number, waxing: boolean, cos: number) => {
    const rx = Math.abs(cos) * r, crescent = cos > 0;
    const top = `${cx} ${cy - r}`, bottom = `${cx} ${cy + r}`;
    return waxing
        ? `M${top} A${r} ${r} 0 0 1 ${bottom} A${rx.toFixed(2)} ${r} 0 0 ${crescent ? 0 : 1} ${top} Z`
        : `M${top} A${r} ${r} 0 0 0 ${bottom} A${rx.toFixed(2)} ${r} 0 0 ${crescent ? 1 : 0} ${top} Z`;
};
export const Moon: React.FC = () => {
    const { waxing, lit, cos } = useMemo(() => moonPhase(), []);
    const d = litPath(15, 20, 20, waxing, cos);
    return (<>
        <span className="moon-halo" style={{ opacity: (0.3 + lit * 0.7).toFixed(2) }} />
        <svg viewBox="0 0 40 40" width="100%" height="100%" style={{ position: 'relative' }}>
            <defs>
                <radialGradient id="moon-lit" cx={waxing ? '62%' : '38%'} cy="42%" r="70%">
                    <stop offset="0%" stopColor="#fff6dc" />
                    <stop offset="60%" stopColor="currentColor" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0.85" />
                </radialGradient>
                <clipPath id="moon-clip"><path d={d} /></clipPath>
                <radialGradient id="moon-earth" cx="50%" cy="45%" r="60%">
                    <stop offset="0%" stopColor="#8f9bb8" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#8f9bb8" stopOpacity="0.07" />
                </radialGradient>
                <filter id="moon-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="0.35" /></filter>
                <filter id="moon-sea" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0.9" /></filter>
            </defs>
            {/* earthshine: the whole disc, faintly, a cool grey */}
            <circle cx="20" cy="20" r="15" fill="url(#moon-earth)" className="m-earth" />
            <path d={d} fill="url(#moon-lit)" filter="url(#moon-soft)" className="m-lit" />
            {/* the seas, soft, only where the light is (Imbrium, Serenitatis,
                Tranquillitatis, Nubium and the Ocean of Storms, roughly) */}
            <g clipPath="url(#moon-clip)" fill="#6b5a36" opacity="0.2" filter="url(#moon-sea)" className="m-seas">
                <ellipse cx="16.5" cy="13.5" rx="3.6" ry="3" />
                <ellipse cx="22.5" cy="13" rx="2.4" ry="2.2" />
                <ellipse cx="24.5" cy="18" rx="2.8" ry="2.6" />
                <ellipse cx="12" cy="19" rx="2.6" ry="4.4" />
                <ellipse cx="17.5" cy="25" rx="2.4" ry="1.8" />
            </g>
            {/* By day (the light theme) the moon is engraved, not lit: a gold
                hairline round the whole disc and along the edge of the light. */}
            <circle cx="20" cy="20" r="15" className="m-rim" />
            <path d={d} className="m-edge" />
        </svg>
    </>);
};

/* ── A few constellations, drawn from their true shapes, kept to the edges
   of the sky: Үркөр (the Pleiades, by which the Kyrgyz kept their year),
   Жетиген (the Plough), Orion and Cassiopeia. Each star by its brightness;
   a hairline joins them so the eye finds the figure, barely there. */
type Star = [number, number, number]; // x, y, brightness 1 (faint) .. 3 (bright)
const CONSTELLATIONS: Record<string, { stars: Star[]; lines?: Array<[number, number]>; w: number; h: number }> = {
    urkor: { w: 34, h: 24, stars: [[24, 13, 3], [33, 13, 2], [33, 10, 1], [19, 17, 2], [14, 12, 2], [19, 6, 2], [17, 1, 1], [10, 7, 1], [26, 4, 1]] },
    jetigen: { w: 46, h: 16, stars: [[1, 10, 2], [11, 4, 2], [12, 2.6, 1], [20, 2, 3], [29, 4, 2], [44, 1, 3], [45, 11, 2], [32, 13, 2]],
        lines: [[0, 1], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 4]] },
    orion: { w: 26, h: 34, stars: [[3, 3, 3], [21, 5, 2], [12, 0.5, 1], [9, 17, 2], [12.5, 16, 2], [16, 15, 2], [5, 32, 2], [23, 31, 3], [12, 21, 1]],
        lines: [[0, 2], [2, 1], [0, 3], [1, 5], [3, 4], [4, 5], [3, 6], [5, 7]] },
    cassiopeia: { w: 34, h: 10, stars: [[1, 7, 2], [9, 1, 3], [17, 6, 2], [25, 2, 2], [33, 8, 2]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] }
};
const Constellation: React.FC<{ name: keyof typeof CONSTELLATIONS }> = ({ name }) => {
    const c = CONSTELLATIONS[name];
    return (
        <svg className={`cons cons-${name}`} viewBox={`-2 -2 ${c.w + 4} ${c.h + 4}`}>
            {c.lines?.map(([a, b], i) => <line key={i} x1={c.stars[a][0]} y1={c.stars[a][1]} x2={c.stars[b][0]} y2={c.stars[b][1]} />)}
            {c.stars.map(([x, y, m], i) => <circle key={i} cx={x} cy={y} r={0.45 + m * 0.3} data-m={m} style={{ ['--delay' as string]: `${(rand(i + name.length * 31) * 6).toFixed(2)}s` }} />)}
        </svg>
    );
};

/** The sky behind the header: tinted by the time of day (src/utils/sky.ts),
 *  with the sun or the moon on its arc when `body` is set. */
export const SkyLayer: React.FC<{ phase: string; body?: 'sun' | 'moon'; progress?: number }> = ({ phase, body, progress = 0.5 }) => (
    <div className={`sky sky-${phase}`} aria-hidden="true" style={body ? { ['--p' as string]: progress.toFixed(3) } as React.CSSProperties : undefined}>
        {body && (
            <span className={`sky-body sky-${body}`} style={{ ['--p' as string]: progress.toFixed(3), ['--arc' as string]: Math.sin(progress * Math.PI).toFixed(3) } as React.CSSProperties}>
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
                {body === 'moon' && <Moon />}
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
                // to the sides, clear of the logo, the buttons and the page's name
                left: `${(rand(i + 501) < 0.5 ? 2 + rand(i + 517) * 12 : 86 + rand(i + 517) * 12).toFixed(2)}%`,
                top: `${(10 + rand(i + 533) * 26).toFixed(2)}%`,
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
