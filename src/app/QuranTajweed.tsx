import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useTajweed, useTajweedOff } from './useTajweed';
import { withHeavy } from '../utils/tafkhim';
import { paintVerse, type Span } from './tajweedPaint';
import type { TajweedRanges } from './quranData';
import { t } from '../i18n';

const RULES: Array<{ cls: string[]; group: string; name: () => string }> = [
    { cls: ['madda_necessary'], group: 'm6', name: () => t('Мадд лазим · 6 харакат') },
    { cls: ['madda_obligatory'], group: 'm4', name: () => t('Мадд муттасил, мунфасил · 4–5 харакат') },
    { cls: ['madda_permissible'], group: 'm2', name: () => t('Мадд ариз (токтогондо) · 2, 4 же 6') },
    { cls: ['madda_normal'], group: 'm1', name: () => t('Мадд табиъи · 2 харакат') },
    { cls: ['ghunnah', 'idgham_ghunnah', 'ikhafa', 'ikhafa_shafawi', 'iqlab', 'idgham_shafawi'], group: 'gh', name: () => t('Ганна: ихфа, идгам, иклаб') },
    { cls: ['qalaqah'], group: 'qq', name: () => t('Калкала') },
    { cls: ['idgham_wo_ghunnah', 'idgham_mutajanisayn', 'idgham_mutaqaribayn'], group: 'id', name: () => t('Идгам ганнасыз') },
    { cls: ['ham_wasl', 'slnt', 'laam_shamsiyah'], group: 'sl', name: () => t('Окулбаган тамга') },
    { cls: [], group: 'tf', name: () => t('Жоон тамга: «о» деп окулат') }
];

const choice = () => {
    try {
        const q = new URLSearchParams(window.location.search).get('tjpaint');
        if (q === '1' || q === '0') localStorage.setItem('tdjamaat-tj-paint', q);
        return localStorage.getItem('tdjamaat-tj-paint');
    } catch { return null; }
};
const APPLE = typeof navigator !== 'undefined' && /^Apple/.test(navigator.vendor);
const chosen = typeof window === 'undefined' ? null : choice();
/** Safari breaks a word apart when its letters sit in separate elements, so there the verse stays one text and the colours are laid under it. */
const PAINT = chosen === '1' || (APPLE && chosen !== '0');

const PaintedVerse: React.FC<{ text: string; ranges: ReadonlyArray<Span> }> = ({ text, ranges }) => {
    const ref = useRef<HTMLSpanElement>(null);
    useLayoutEffect(() => (ref.current ? paintVerse(ref.current, ranges) : undefined), [text, ranges]);
    return <span ref={ref}>{text}</span>;
};

const NAME = new Map(RULES.map(r => [r.group, r.name] as const));
export const TajweedVerse: React.FC<{ text: string; ranges: TajweedRanges }> = ({ text, ranges }) => {
    const [off] = useTajweedOff();
    const shown = useMemo(() => {
        const all = off.has('tf') ? ranges : withHeavy(text, ranges as Array<[number, number, string]>);
        return off.size ? all.filter(([, , g]) => !off.has(g)) : all;
    }, [text, ranges, off]);
    if (PAINT) return <PaintedVerse text={text} ranges={shown} />;
    const out: React.ReactNode[] = [];
    let at = 0;
    shown.forEach(([from, to, g], i) => {
        if (from < at || to > text.length) return;
        if (from > at) out.push(text.slice(at, from));
        out.push(<span key={i} className={`tj-c tj-${g}`} title={NAME.get(g)?.()}>{text.slice(from, to)}</span>);
        at = to;
    });
    if (at < text.length) out.push(text.slice(at));
    return <>{out}</>;
};

const HORN = 'M20 16.6V10C20 6.2 17.9 4.4 15.7 4.4c-2 0-3.3 1.5-3.3 3.1 0 1.5 1.1 2.5 2.4 2.5 1 0 1.8-.7 1.8-1.6';
const PETALS = [['m6', 0], ['gh', 90], ['qq', 180], ['m1', 270]] as const;
export const TajweedMark: React.FC<{ size?: number; className?: string }> = ({ size = 30, className }) => (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {PETALS.map(([g, a]) => (
            <g key={g} className={`tj-${g}`} stroke="currentColor" transform={`rotate(${a} 20 20)`}>
                <path d={HORN} />
                <path d={HORN} transform="matrix(-1 0 0 1 40 0)" />
            </g>
        ))}
        <path className="tj-mark-c" d="M20 17.9 22.1 20 20 22.1 17.9 20z" />
    </svg>
);

export const TajweedLegend: React.FC<{ compact?: boolean }> = ({ compact }) => {
    const [off, toggle] = useTajweedOff();
    return (
        <ul className={`tj-legend ${compact ? 'is-compact' : ''}`}>
            {RULES.map(r => (
                <li key={r.group}>
                    <button type="button" aria-pressed={!off.has(r.group)} data-off={off.has(r.group) || undefined} onClick={() => toggle(r.group)}>
                        <i className={`tj-key tj-${r.group}`} />{r.name()}
                    </button>
                </li>
            ))}
            {compact && <li className="tj-legend-hint">{t('Түстү басып, аны жашырып же көрсөтсөңүз болот.')}</li>}
        </ul>
    );
};

export const TajweedSwitch: React.FC = () => {
    const [on, set] = useTajweed();
    return (
        <div className="tj-switch">
            <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="tj-toggle" data-on={on || undefined}>
                <TajweedMark size={24} />
                <span className="flex-1 text-left">{t('Тажвид түстөрү')}</span>
                <span className="tj-knob" aria-hidden="true"><i /></span>
            </button>
            {on && <TajweedLegend compact />}
        </div>
    );
};
