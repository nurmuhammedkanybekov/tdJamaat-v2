import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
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

/** One line of a list as an old almanac sets it: the name, a row of dots, the figure. */
export const Line: React.FC<{ name: string; note?: React.ReactNode; fig?: React.ReactNode; dim?: boolean; onClick: () => void }> = ({ name, note, fig, dim, onClick }) => (
    <li><button type="button" className="al" onClick={onClick}><span>{name}{note && <small className="tabular">{note}</small>}</span><i className="leader" aria-hidden="true" />{fig != null ? <b className="font-display tabular" data-dim={dim || undefined}>{fig}</b> : <ChevronRight aria-hidden="true" />}</button></li>
);

const STAR = 'M20,1 L25.54,6.62 L33.44,6.56 L33.38,14.46 L39,20 L33.38,25.54 L33.44,33.44 L25.54,33.38 L20,39 L14.46,33.38 L6.56,33.44 L6.62,25.54 L1,20 L6.62,14.46 L6.56,6.56 L14.46,6.62 Z';

/** The eight-pointed star that numbers the surahs. Here it stands for something that is done or still open:
    an open line, a soft light with a tick, and eight small stars around it when it was done together. */
export const Star: React.FC<{ on?: boolean; together?: boolean; miss?: boolean; children?: React.ReactNode }> = ({ on, together, miss, children }) => (
    <span className="st" data-full={on || undefined} aria-hidden="true">
        <svg viewBox="-3 -3 46 46">
            <path d={STAR} className="st-out" /><path d={STAR} className="st-in" transform="translate(20 20) scale(.84) translate(-20 -20)" />
            {together && Array.from({ length: 8 }, (_, i) => <circle key={i} cx="20" cy="-1.6" r="1" className="st-dot" transform={`rotate(${i * 45 + 22.5} 20 20) translate(0 3.4)`} />)}
            {on && <path d="M15 20.4L18.6 23.9L25.4 16.4" className="st-tick" pathLength={1} />}{miss && <path d="M17 23L23 17" className="st-miss" />}
        </svg>
        {!on && !miss && children}
    </span>
);

/** One line of the day. What can be ticked has its circle first, the rest has its sign there. */
export const Row: React.FC<{ icon?: LucideIcon; tick?: { on: boolean; set: () => void }; name: string; line?: React.ReactNode; onClick?: () => void; end?: React.ReactNode }> = ({ icon: Icon, tick, name, line, onClick, end }) => {
    const body = <><span className="rw-t"><b>{name}</b>{line && <small className="tabular">{line}</small>}</span>{onClick && !end && <ChevronRight className="rw-go" aria-hidden="true" />}</>;
    return (
        <li className="rw" data-done={tick?.on || undefined}>
            {tick ? <button type="button" className="rw-tick" aria-pressed={tick.on} aria-label={`${name}, ${tick.on ? t('Аткарылды. Белгини алуу') : t('Аткарылды деп белгилөө')}`} onClick={tick.set}><Star on={tick.on} /></button>
                : Icon && <Icon className="rw-i" strokeWidth={1.4} aria-hidden="true" />}
            {onClick ? <button type="button" className="rw-m" onClick={onClick}>{body}</button> : <span className="rw-m">{body}</span>}
            {end}
        </li>
    );
};
