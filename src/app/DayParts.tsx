import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Check, ChevronRight } from 'lucide-react';
import { t } from '../i18n';

export const More: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => <button type="button" className="sec-more" onClick={onClick}>{children}<ChevronRight aria-hidden="true" /></button>;

/** A part of a page, headed the way every page of the app heads its parts: a name over a gold line, and the way further at its end. */
export const Part: React.FC<{ title: string; more?: string; onMore?: () => void; note?: React.ReactNode; hint?: string; children: React.ReactNode }> = ({ title, more, onMore, note, hint, children }) => (
    <section className="sec">
        <div className="app-sec-h flex items-baseline justify-between gap-3 pb-3"><h2 className="eyebrow">{title}</h2>{more && onMore ? <More onClick={onMore}>{more}</More> : note && <span className="sec-note">{note}</span>}</div>
        {hint && <p className="sec-hint">{hint}</p>}
        {children}
    </section>
);

/** A figure, its name and one line about it. Cells stand side by side with a thin line between them. */
export const Cell: React.FC<{ fig: React.ReactNode; name: string; line?: React.ReactNode; dim?: boolean; onClick: () => void }> = ({ fig, name, line, dim, onClick }) => (
    <button type="button" onClick={onClick} data-dim={dim || undefined}><b className="font-display tabular">{fig}</b><span>{name}</span>{line && <small className="tabular">{line}</small>}</button>
);

/** One line of the day. What can be ticked has its circle first, the rest has its sign there. */
export const Row: React.FC<{ icon?: LucideIcon; tick?: { on: boolean; set: () => void }; name: string; line?: React.ReactNode; onClick?: () => void; end?: React.ReactNode }> = ({ icon: Icon, tick, name, line, onClick, end }) => {
    const body = <><span className="rw-t"><b>{name}</b>{line && <small className="tabular">{line}</small>}</span>{onClick && !end && <ChevronRight className="rw-go" aria-hidden="true" />}</>;
    return (
        <li className="rw" data-done={tick?.on || undefined}>
            {tick ? <button type="button" className="rw-tick" aria-pressed={tick.on} aria-label={`${name}, ${tick.on ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}`} onClick={tick.set}><i>{tick.on && <Check strokeWidth={2.6} />}</i></button>
                : Icon && <Icon className="rw-i" strokeWidth={1.4} aria-hidden="true" />}
            {onClick ? <button type="button" className="rw-m" onClick={onClick}>{body}</button> : <span className="rw-m">{body}</span>}
            {end}
        </li>
    );
};
