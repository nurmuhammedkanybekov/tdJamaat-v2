import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';

/** A part of the day page. The sign is the same as in the menu, so a person knows where they are. */
export const Part: React.FC<{ icon: LucideIcon; title: string; more?: string; onMore?: () => void; note?: React.ReactNode; children: React.ReactNode }> = ({ icon: Icon, title, more, onMore, note, children }) => (
    <section className="pa">
        <header className="pa-h">
            <Icon strokeWidth={1.4} aria-hidden="true" /><h2 className="font-display">{title}</h2>
            {more ? <button type="button" onClick={onMore}>{more}<ChevronRight aria-hidden="true" /></button> : note && <span>{note}</span>}
        </header>
        {children}
    </section>
);

/** One line of a ruled leaf: a quiet sign, the name, what is behind it, and at the end what can be done. */
export const Row: React.FC<{ icon: LucideIcon; name: string; line?: React.ReactNode; done?: boolean; onClick?: () => void; end?: React.ReactNode }> = ({ icon: Icon, name, line, done, onClick, end }) => {
    const body = <><Icon className="rw-i" strokeWidth={1.4} aria-hidden="true" /><span className="rw-t"><b>{name}</b>{line && <small className="tabular">{line}</small>}</span></>;
    return <li className="rw" data-done={done || undefined}>{onClick ? <button type="button" className="rw-m" onClick={onClick}>{body}{!end && <ChevronRight className="rw-go" aria-hidden="true" />}</button> : <span className="rw-m">{body}</span>}{end}</li>;
};
