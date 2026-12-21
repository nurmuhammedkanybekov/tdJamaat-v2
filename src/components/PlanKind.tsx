import React from 'react';
import { kindLabel } from '../utils/planKind';
import { KindGlyph } from './KindGlyph';
import type { PlanKind } from '../utils/planKind';

export const KindIcon: React.FC<{ kind: PlanKind; size?: 'sm' | 'md' | 'lg'; children?: React.ReactNode }> = ({ kind, size = 'md', children }) => {
    return (
        <span className={`kind-icon is-${size}`} data-kind={kind} aria-hidden="true">
            {children ?? <KindGlyph kind={kind} className={size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-[1.35rem] h-[1.35rem]'} />}
        </span>
    );
};

export const KindTag: React.FC<{ kind: PlanKind; className?: string }> = ({ kind, className = '' }) => {
    return <span className={`kind-tag ${className}`} data-kind={kind}><KindGlyph kind={kind} className="w-3.5 h-3.5" />{kindLabel(kind)}</span>;
};
