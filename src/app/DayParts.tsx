import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Check, ChevronRight } from 'lucide-react';

const at = (x: number, r: number) => { const a = (x - 0.25) * 2 * Math.PI; return `${(40 + r * Math.cos(a)).toFixed(2)} ${(40 + r * Math.sin(a)).toFixed(2)}`; };
const arc = (x: number, y: number, r = 34) => `M${at(x, r)}A${r} ${r} 0 ${y - x > 0.5 ? 1 : 0} 1 ${at(y, r)}`;

/** A ring with the sign of the thing inside. The ring is how far it has come: parts when they can be counted, one line when not. */
export const Ring: React.FC<{ icon?: LucideIcon; n?: number; of?: number; on?: boolean; children?: React.ReactNode }> = ({ icon: Icon, n = 0, of = 0, on, children }) => {
    const parts = of > 1 && of <= 12 ? of : 0, share = parts || !of ? 0 : Math.min(0.9995, n / of);
    return (
        <span className="rg" data-on={on || undefined} aria-hidden="true">
            <svg viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="39" className="rg-rim" /><circle cx="40" cy="40" r="34" className="rg-beads" pathLength={36} />
                {parts ? Array.from({ length: Math.min(n, parts) }, (_, i) => <path key={i} d={arc((i + 0.07) / parts, (i + 0.93) / parts)} />) : share > 0.004 && <path d={arc(0, share)} />}
                <circle cx="40" cy="40" r="29" className="rg-in" />
            </svg>
            {on ? <Check strokeWidth={2} /> : Icon ? <Icon strokeWidth={1.25} /> : children}
        </span>
    );
};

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

export const More: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => <button type="button" className="dy-more" onClick={onClick}>{children}<ChevronRight aria-hidden="true" /></button>;

/** A part of My Day: its sign, its name and the way further on one line, a word for newcomers under it. */
export const DayPart: React.FC<{ icon: LucideIcon; title: string; hint?: string; more?: string; onMore?: () => void; children: React.ReactNode }> = ({ icon: Icon, title, hint, more, onMore, children }) => (
    <section className="dy">
        <header className="dy-h"><Icon strokeWidth={1.3} aria-hidden="true" /><h2 className="font-display">{title}</h2>{more && onMore ? <More onClick={onMore}>{more}</More> : <span />}{hint && <p>{hint}</p>}</header>
        {children}
    </section>
);

/** A quiet name inside a part, for things that belong to the same thought. */
export const DaySub: React.FC<{ children: React.ReactNode; more?: string; onMore?: () => void }> = ({ children, more, onMore }) => <div className="dy-sub"><h3>{children}</h3>{more && onMore && <More onClick={onMore}>{more}</More>}</div>;

/** A door to a page: sign, name, and one line that says what is behind it. */
export const Door: React.FC<{ ring: React.ReactNode; name: string; line?: React.ReactNode; onClick: () => void }> = ({ ring, name, line, onClick }) => (
    <button type="button" className="do" onClick={onClick}>{ring}<b className="font-display">{name}</b>{line && <small className="tabular">{line}</small>}</button>
);

export const Row: React.FC<{ ring: React.ReactNode; name: string; line?: React.ReactNode; done?: boolean; onClick?: () => void; end?: React.ReactNode }> = ({ ring, name, line, done, onClick, end }) => {
    const body = <>{ring}<span className="rw-t"><b>{name}</b>{line && <small className="tabular">{line}</small>}</span></>;
    return <li className="rw" data-done={done || undefined}>{onClick ? <button type="button" className="rw-m" onClick={onClick}>{body}{!end && <ChevronRight className="rw-go" aria-hidden="true" />}</button> : <span className="rw-m">{body}</span>}{end}</li>;
};
