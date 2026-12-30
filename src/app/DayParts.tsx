import React from 'react';
import { ChevronRight } from 'lucide-react';

export const More: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => <button type="button" className="sec-more" onClick={onClick}>{children}<ChevronRight aria-hidden="true" /></button>;

/** A part of a page, headed the way every page of the app heads its parts: a name over a gold line, and the way further at its end. */
export const Part: React.FC<{ title: string; more?: string; onMore?: () => void; note?: React.ReactNode; hint?: string; children: React.ReactNode }> = ({ title, more, onMore, note, hint, children }) => (
    <section className="sec">
        <div className="app-sec-h flex items-baseline justify-between gap-3 pb-3"><h2 className="eyebrow">{title}</h2>{more && onMore ? <More onClick={onMore}>{more}</More> : note && <span className="sec-note">{note}</span>}</div>
        {hint && <p className="sec-hint">{hint}</p>}
        {children}
    </section>
);

/** One line of a list as an old almanac sets it: the name, a row of dots, the figure. */
export const Line: React.FC<{ name: string; note?: React.ReactNode; fig?: React.ReactNode; dim?: boolean; onClick: () => void }> = ({ name, note, fig, dim, onClick }) => (
    <li><button type="button" className="al" onClick={onClick}><span>{name}{note && <small className="tabular">{note}</small>}</span><i className="leader" aria-hidden="true" />{fig != null ? <b className="font-display tabular" data-dim={dim || undefined}>{fig}</b> : <ChevronRight aria-hidden="true" />}</button></li>
);
