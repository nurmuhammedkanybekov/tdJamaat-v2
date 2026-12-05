import React, { useId } from 'react';
import type { BadgeIcon, Tier } from '../utils/badges';
import { HORN_PATHS } from '../utils/ornament';
import { t } from '../i18n';

// An award, drawn like a struck medal: a reeded edge, the badge's name
// engraved around the rim, and an emblem built from Kyrgyz ornament at the
// center — every badge has its own drawing, nothing is a stock icon. One
// metal per tier, line only (a "seal" award is the one filled disc).

const METAL: Record<Tier, string> = {
    gold: 'var(--metal-gold)',
    silver: 'var(--metal-silver)',
    bronze: 'var(--metal-bronze)',
    seal: 'var(--metal-gold)'
};

const L = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const horn = (transform: string, sw = 3) => (
    <g transform={transform}>{HORN_PATHS.map((d, i) => <path key={i} d={d} {...L} strokeWidth={sw} />)}</g>
);

/** The rim's arc from the top, clockwise, for a share 0–1. */
const arcPath = (p: number) => {
    const a = Math.min(0.999, Math.max(0.001, p)) * Math.PI * 2;
    const x = 60 + Math.sin(a) * 55, y = 60 - Math.cos(a) * 55;
    return `M60 5 A55 55 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
};

const diamond = (cx: number, cy: number, r: number) => `M${cx} ${cy - r} L${cx + r} ${cy} L${cx} ${cy + r} L${cx - r} ${cy} Z`;

// Emblems live in a 100×100 box; strokes are scaled with it.

/** The plan seals' own emblems (My plans), drawn in the same hand. */
export type PlanEmblem = 'sprout' | 'heard' | 'ayah' | 'lamp' | 'dua' | 'names' | 'mushaf' | 'khatm' | 'book' | 'hourglass' | 'lattice';
const num = (n: string, y = 56, size = 20) => <text x="50" y={y} textAnchor="middle" fontFamily="'Source Serif 4 Variable', Georgia, serif" fontSize={size} fill="currentColor" stroke="none">{n}</text>;
export const PlanEmblemArt: React.FC<{ kind: PlanEmblem; n?: string }> = ({ kind, n }) => {
    switch (kind) {
        case 'sprout': // the first step: a seed (diamond) and its first two leaves
            return <g {...L} strokeWidth={3}><path d="M50 80 V42" /><path d="M50 60 C38 58 29 49 28 37 C40 38 49 46 50 60" /><path d="M50 50 C62 48 71 39 72 27 C60 28 51 36 50 50" /><path d={diamond(50, 85, 5)} fill="currentColor" /></g>;
        case 'heard': // a recitation heard: rings going out from a point
            return <g {...L} strokeWidth={3}><path d={diamond(32, 50, 6)} fill="currentColor" /><path d="M44 38 A16 16 0 0 1 44 62" /><path d="M52 28 A28 28 0 0 1 52 72" /><path d="M60 18 A40 40 0 0 1 60 82" opacity="0.6" /></g>;
        case 'ayah': // the ayah's end mark: a rosette with the count inside
            return <g {...L} strokeWidth={2.4}><rect x="24" y="24" width="52" height="52" /><rect x="24" y="24" width="52" height="52" transform="rotate(45 50 50)" /><circle cx="50" cy="50" r="19" />{n && num(n, n.length > 2 ? 56 : 57, n.length > 2 ? 15 : 19)}</g>;
        case 'lamp': // hadith: the lamp that lights the way
            return <g {...L} strokeWidth={3}><path d="M50 10 V22" /><path d="M38 22 H62 L57 32 H43 Z" /><path d="M28 44 H72 C72 66 62 76 50 76 C38 76 28 66 28 44 Z" /><path d="M50 40 C44 33 49 27 50 24 C51 27 56 33 50 40 Z" fill="currentColor" /><path d="M40 86 H60" />{n && num(n, 66, 14)}</g>;
        case 'dua': // dua: a cupped bowl, three diamonds rising from it
            return <g {...L} strokeWidth={3}><path d="M22 56 C26 80 74 80 78 56 Z" /><path d={diamond(38, 40, 4.5)} fill="currentColor" /><path d={diamond(50, 27, 5.5)} fill="currentColor" /><path d={diamond(62, 40, 4.5)} fill="currentColor" /><path d="M50 82 V90" />{n && num(n, 72, 13)}</g>;
        case 'names': // the 99 names: a tasbih ring with its tassel
            return <g stroke="none" fill="currentColor">{Array.from({ length: 33 }, (_, i) => { const a = (i / 33) * Math.PI * 2 + Math.PI / 2; return <circle key={i} cx={50 + Math.cos(a) * 30} cy={46 + Math.sin(a) * 30} r={2.3} />; })}<path d={diamond(50, 84, 5)} /><path d="M50 76 V80" stroke="currentColor" strokeWidth={2} />{num(n ?? '99', 53, 18)}</g>;
        case 'mushaf': // Quran pages: an open mushaf on its stand
        case 'khatm': // the whole Quran: the mushaf crowned with a rosette
            return <g {...L} strokeWidth={2.8}><path d="M50 42 C40 36 26 36 16 40 V76 C26 72 40 72 50 78 C60 72 74 72 84 76 V40 C74 36 60 36 50 42 Z" /><path d="M50 42 V78" /><path d="M24 50 H42 M24 58 H42 M58 50 H76 M58 58 H76" opacity="0.6" />{kind === 'khatm' ? <g><rect x="41" y="12" width="18" height="18" /><rect x="41" y="12" width="18" height="18" transform="rotate(45 50 21)" /></g> : n && num(n, 30, 16)}<path d="M36 88 L50 80 L64 88" /></g>;
        case 'book': // a book finished: bound, with its ribbon
            return <g {...L} strokeWidth={3}><rect x="28" y="16" width="44" height="64" rx="2" /><path d="M36 16 V80" /><path d="M58 16 V42 L53 37 L48 42 V16" fill="currentColor" />{n && num(n, 66, 15)}</g>;
        case 'hourglass': // a plan kept on time
            return <g {...L} strokeWidth={3}><path d="M30 14 H70 M30 86 H70" /><path d="M36 14 C36 36 50 42 50 50 C50 58 36 64 36 86" /><path d="M64 14 C64 36 50 42 50 50 C50 58 64 64 64 86" /><path d="M42 80 C44 72 56 72 58 80 Z" fill="currentColor" /><path d={diamond(50, 30, 3)} fill="currentColor" />{n && num(n, 64, 12)}</g>;
        case 'lattice': // steady weeks: the yurt's kerege
            return <g {...L} strokeWidth={2.6}><path d="M18 30 L42 70 M34 30 L58 70 M50 30 L74 70 M66 30 L82 56 M18 56 L34 30 M18 70 L42 30 M34 70 L58 30 M50 70 L74 30 M66 70 L82 44" /><path d="M14 30 H86 M14 70 H86" />{n && <g><rect x="34" y="78" width="32" height="18" fill="var(--page-plane)" stroke="none" />{num(n, 92, 15)}</g>}</g>;
    }
};
const Emblem: React.FC<{ icon: BadgeIcon; clipId: string }> = ({ icon, clipId }) => {
    switch (icon) {
        case 'star': // Апта жылдызы — eight-pointed star around a point of light
            return <g {...L} strokeWidth={2.2}>
                <rect x="29" y="29" width="42" height="42" />
                <rect x="29" y="29" width="42" height="42" transform="rotate(45 50 50)" />
                <circle cx="50" cy="50" r="8" />
            </g>;
        case 'podium': // Сыйлык тепкичи — three plinths
            return <g {...L} strokeWidth={2.2}>
                <path d="M18 80 H82" /><path d="M24 80 V60 H40 V80" /><path d="M40 80 V44 H60 V80" /><path d="M60 80 V66 H76 V80" />
                <path d={diamond(50, 32, 6)} />
            </g>;
        case 'target': // Толук план — тумар, the amulet that is complete
            return <g {...L} strokeWidth={2.2}>
                <path d="M50 14 L84 70 L16 70 Z" /><path d="M50 30 L70 64 L30 64 Z" />
                <path d="M32 70 V80 M50 70 V86 M68 70 V80" /><circle cx="50" cy="52" r="3" />
            </g>;
        case 'flame': // Темир тартип — a chain of diamonds, one per week
            return <g {...L} strokeWidth={2.2}>
                {[24, 50, 76].map(y => <path key={y} d={diamond(50, y, 10)} />)}
                <path d="M50 34 V40 M50 60 V66" />
            </g>;
        case 'chain5': // Болот тартип — five links
            return <g {...L} strokeWidth={2}>
                {[16, 33, 50, 67, 84].map(y => <path key={y} d={diamond(50, y, 6.5)} />)}
                <path d="M30 50 H40 M60 50 H70" />
            </g>;
        case 'zap': // Эки эсе — кош мүйүз, the horn doubled and facing itself
            return <g>{horn('rotate(-90 50 50) translate(25 -2) scale(0.5)', 4.4)}{horn('rotate(90 50 50) translate(25 -2) scale(0.5)', 4.4)}</g>;
        case 'leap': // Чоң секирик — a saw-tooth ridge climbing
            return <g {...L} strokeWidth={2.2}>
                <path d="M16 78 L30 62 L40 70 L56 46 L64 54 L82 26" />
                <path d="M82 26 L72 28 M82 26 L80 36" /><path d="M16 84 H84" strokeWidth={1.2} />
            </g>;
        case 'rising': // Өсүү жолу — three steps up
            return <g {...L} strokeWidth={2.2}>
                <path d="M20 78 H38 V62 H56 V46 H74 V30" /><path d={diamond(74, 22, 5)} />
                <path d="M20 84 H80" strokeWidth={1.2} />
            </g>;
        case 'steady': // Туруктуу — кереге көз, the yurt lattice
            return <g>
                <clipPath id={clipId}><circle cx="50" cy="50" r="30" /></clipPath>
                <g clipPath={`url(#${clipId})`} {...L} strokeWidth={1.8}>
                    {[-40, -20, 0, 20, 40].map(c => <path key={`a${c}`} d={`M${20 + c} 20 L${80 + c} 80`} />)}
                    {[-40, -20, 0, 20, 40].map(c => <path key={`b${c}`} d={`M${80 + c} 20 L${20 + c} 80`} />)}
                </g>
                <circle cx="50" cy="50" r="30" {...L} strokeWidth={2} />
            </g>;
        case 'crown': // Аптанын үйү — the horn as a crown on its plinth
            return <g>{horn('translate(14 4) scale(0.72)', 3.2)}<path d="M26 84 H74" {...L} strokeWidth={2} /></g>;
        case 'moon': // Айдын үйү — the crescent holding a түндүк
            return <g {...L} strokeWidth={2.2}>
                <path d="M60 20 A31 31 0 1 0 60 80 A25 25 0 1 1 60 20 Z" />
                <circle cx="62" cy="50" r="9" /><path d="M58 42 Q56 50 58 58 M66 42 Q68 50 66 58 M54 47 Q62 45 70 47 M54 53 Q62 55 70 53" strokeWidth={1.4} />
            </g>;
        case 'unity': // Бир жүрөк — four horns meeting at one center
            return <g>{[0, 90, 180, 270].map(r => <g key={r}>{horn(`rotate(${r} 50 50) translate(32 4) scale(0.36)`, 5.4)}</g>)}<circle cx="50" cy="50" r="3" fill="currentColor" /></g>;
        case 'card': // Мини-карта устаты — seven beads (мончок) on a thread
            return <g {...L} strokeWidth={1.8}>
                <path d="M18 40 Q50 88 82 40" strokeWidth={1.1} />
                {Array.from({ length: 7 }).map((_, i) => {
                    const t = i / 6, x = (1 - t) * (1 - t) * 18 + 2 * (1 - t) * t * 50 + t * t * 82, y = (1 - t) * (1 - t) * 40 + 2 * (1 - t) * t * 88 + t * t * 40;
                    return <circle key={i} cx={x} cy={y} r={i === 3 ? 6 : 4.5} />;
                })}
            </g>;
        case 'rocket': // Үйдүн секириги — Ala-Too: two peaks and the sun
            return <g {...L} strokeWidth={2.2}>
                <path d="M14 76 L38 40 L50 56 L62 34 L86 76" /><path d="M32 49 L38 53 L44 49 M56 43 L62 47 L68 43" strokeWidth={1.4} />
                <circle cx="76" cy="24" r="5" /><path d="M14 82 H86" strokeWidth={1.2} />
            </g>;
        case 'tunduk': // Толук сезон — the yurt crown: a whole season under one roof
            return <g {...L} strokeWidth={2}>
                <circle cx="50" cy="50" r="32" /><circle cx="50" cy="50" r="26" strokeWidth={1.2} />
                <path d="M41 22 Q35 50 41 78 M50 21 V79 M59 22 Q65 50 59 78 M22 41 Q50 35 78 41 M21 50 H79 M22 59 Q50 65 78 59" strokeWidth={1.6} />
            </g>;
        case 'medallion': // Сезондун үйү — eight horns around one center
            return <g>{Array.from({ length: 8 }).map((_, i) => <g key={i}>{horn(`rotate(${i * 45} 50 50) translate(39 4) scale(0.22)`, 8)}</g>)}<circle cx="50" cy="50" r="9" {...L} strokeWidth={2} /></g>;
        default:
            return <g {...L} strokeWidth={2.2}><path d={diamond(50, 50, 22)} /></g>;
    }
};

interface BadgeMedalProps {
    icon: BadgeIcon;
    tier: Tier;
    size?: number;
    count?: number;
    locked?: boolean;
    title?: string;
    /** Engraved around the top of the rim (badge name). Omit on tiny medals. */
    label?: string;
    /** A drawing in place of the badge's emblem (the plan seals have their own). */
    emblem?: React.ReactNode;
    /** Engraved around the bottom of the rim instead of the jamaat's name. */
    under?: string;
    /** 0–1: how far a locked medal is; a gold arc on the rim. */
    progress?: number;
    /** The rank drawn around the medal: silver a ring with four diamonds,
     *  gold a ring with eight and rays; opened ones carry a sheen of their metal. */
    ornate?: boolean;
}

export const BadgeMedal: React.FC<BadgeMedalProps> = ({ icon, tier, size = 64, count, locked, title, label, emblem, under, progress, ornate }) => {
    const uid = useId().replace(/:/g, '');
    const metal = locked ? 'var(--text-muted)' : METAL[tier];
    const seal = tier === 'seal' && !locked;
    const engrave = label && size >= 64;
    return (
        <svg width={size} height={size} viewBox={ornate ? '-10 -10 140 140' : '0 0 120 120'} role="img" aria-label={title ?? label} style={{ flexShrink: 0, color: metal, opacity: locked ? (progress !== undefined ? 0.8 : 0.42) : 1 }}>
            {(title ?? label) && <title>{title ?? label}</title>}
            <defs>
                <path id={`t${uid}`} d="M16 60 A44 44 0 0 1 104 60" />
                <path id={`b${uid}`} d="M14 60 A46 46 0 0 0 106 60" />
            </defs>
            {ornate && !locked && (
                <radialGradient id={`s${uid}`} cx="42%" cy="36%" r="70%">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                    <stop offset="70%" stopColor="currentColor" stopOpacity="0.05" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                </radialGradient>
            )}
            {ornate && !locked && <circle cx="60" cy="60" r="55" fill={`url(#s${uid})`} />}
            {ornate && (tier === 'silver' || tier === 'gold') && (
                <g stroke="currentColor" fill="none">
                    <circle cx="60" cy="60" r="62.5" strokeWidth={0.6} opacity={0.8} />
                    {Array.from({ length: tier === 'gold' ? 8 : 4 }, (_, i) => {
                        const a = (i / (tier === 'gold' ? 8 : 4)) * Math.PI * 2 - Math.PI / 2;
                        const x = 60 + Math.cos(a) * 62.5, y = 60 + Math.sin(a) * 62.5;
                        return <path key={i} d={diamond(x, y, 2.6)} fill="currentColor" stroke="none" />;
                    })}
                    {tier === 'gold' && Array.from({ length: 16 }, (_, i) => {
                        const a = (i / 16) * Math.PI * 2 - Math.PI / 2 + Math.PI / 16;
                        const r2 = i % 2 ? 67 : 69.5;
                        return <line key={`r${i}`} x1={60 + Math.cos(a) * 64.5} y1={60 + Math.sin(a) * 64.5} x2={60 + Math.cos(a) * r2} y2={60 + Math.sin(a) * r2} strokeWidth={0.9} strokeLinecap="round" />;
                    })}
                </g>
            )}
            {/* reeded edge */}
            <g stroke="currentColor" strokeWidth={0.7} opacity={0.75}>
                {Array.from({ length: 90 }).map((_, i) => {
                    const a = (i / 90) * Math.PI * 2;
                    return <line key={i} x1={60 + Math.cos(a) * 56.5} y1={60 + Math.sin(a) * 56.5} x2={60 + Math.cos(a) * 59} y2={60 + Math.sin(a) * 59} />;
                })}
            </g>
            <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" strokeWidth={1.3} />
            <circle cx="60" cy="60" r={engrave ? 36 : 50} fill={seal ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={0.8} />
            {engrave && (
                <g fill="currentColor" fontFamily="'Source Serif 4 Variable', Georgia, serif" fontSize="7" letterSpacing="1.6">
                    <text><textPath href={`#t${uid}`} startOffset="50%" textAnchor="middle">{label!.toUpperCase()}</textPath></text>
                    <text fontSize="6.2" letterSpacing="2"><textPath href={`#b${uid}`} startOffset="50%" textAnchor="middle">{under ? under.toUpperCase() : count && count > 1 ? t('{0} ЖОЛУ', count) : '· TDJAMAAT ·'}</textPath></text>
                    <path d="M20 60 h3 M97 60 h3" stroke="currentColor" strokeWidth={0.8} />
                </g>
            )}
            <g transform={engrave ? 'translate(32 32) scale(0.56)' : 'translate(29 29) scale(0.62)'} style={{ color: seal ? 'var(--page-plane)' : metal }}>
                {emblem ?? <Emblem icon={icon} clipId={`c${uid}`} />}
            </g>
            {locked && progress !== undefined && progress > 0 && (
                <path d={arcPath(progress)} fill="none" stroke="var(--gold)" strokeWidth={2.4} strokeLinecap="round" />
            )}
            {!engrave && count !== undefined && count > 1 && (
                <text x="60" y="113" textAnchor="middle" fontFamily="'Source Serif 4 Variable', Georgia, serif" fontSize="12" fill="currentColor">×{count}</text>
            )}
        </svg>
    );
};
