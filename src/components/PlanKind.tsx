// What a plan or a note is, at a glance: Quran memorization, a hadith, a
// dua, dhikr, the 99 Names, something else learned by heart, Quran reading,
// or a book. Each kind has its own sign and colour, used the same way on
// every page (plans, profiles, the captain's board), so nobody has to guess.
import React from 'react';
import { KINDS, kindLabel } from '../utils/planKind';
import type { PlanKind } from '../utils/planKind';

/** The kind's sign in a tinted tile (or a bare sign, `bare`). */
export const KindIcon: React.FC<{ kind: PlanKind; size?: 'sm' | 'md' | 'lg'; children?: React.ReactNode }> = ({ kind, size = 'md', children }) => {
    const Icon = KINDS[kind].icon;
    return (
        <span className={`kind-icon is-${size}`} data-kind={kind} aria-hidden="true">
            {children ?? <Icon className={size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-[1.15rem] h-[1.15rem]'} strokeWidth={1.6} />}
        </span>
    );
};

/** The kind as a small labelled pill: "Хадис жаттоо". */
export const KindTag: React.FC<{ kind: PlanKind; className?: string }> = ({ kind, className = '' }) => {
    const Icon = KINDS[kind].icon;
    return <span className={`kind-tag ${className}`} data-kind={kind}><Icon className="w-3 h-3" strokeWidth={2} />{kindLabel(kind)}</span>;
};
