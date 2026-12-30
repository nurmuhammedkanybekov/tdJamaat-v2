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

/** One line of a list as an old almanac sets it: the name, a row of dots, the figure. */
export const Line: React.FC<{ name: string; note?: React.ReactNode; fig?: React.ReactNode; dim?: boolean; onClick: () => void }> = ({ name, note, fig, dim, onClick }) => (
    <li><button type="button" className="al" onClick={onClick}><span>{name}{note && <small className="tabular">{note}</small>}</span><i className="leader" aria-hidden="true" />{fig != null ? <b className="font-display tabular" data-dim={dim || undefined}>{fig}</b> : <ChevronRight aria-hidden="true" />}</button></li>
);

const turn = (i: number, of: number, r: number) => { const a = (i / of) * 2 * Math.PI; return [(50 + r * Math.sin(a)).toFixed(2), (50 - r * Math.cos(a)).toFixed(2)]; };

/** A small engraved seal, cut like the ring of the clock: a rim, a scale and a heart. The scale turns gold as far as the thing has come,
    a full heart means done, and beads in place of the scale mean it was done together. */
export const Medal: React.FC<{ share?: number; full?: boolean; beads?: boolean; miss?: boolean; children?: React.ReactNode }> = ({ share = 0, full, beads, miss, children }) => (
    <span className="md" data-full={full || undefined} aria-hidden="true">
        <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="48.5" className="md-rim" />
            {beads ? Array.from({ length: 24 }, (_, i) => { const [x, y] = turn(i, 24, 42.6); return <circle key={i} cx={x} cy={y} r="2.1" className="md-bead" style={{ animationDelay: `${i * 24}ms` }} />; })
                : Array.from({ length: 60 }, (_, i) => { const [x1, y1] = turn(i, 60, i % 5 ? 41.5 : 39.8), [x2, y2] = turn(i, 60, 45.2); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} data-in={i < share * 60 || undefined} />; })}
            <circle cx="50" cy="50" r="36.5" className="md-heart" />
            {full && <circle cx="50" cy="50" r="33.5" className="md-cut" />}
            {full && <path d="M39.5 51L47 58.4L61.5 42.4" className="md-tick" pathLength={1} />}
            {miss && <path d="M43 57L57 43" className="md-miss" />}
        </svg>
        {!full && !miss && <span>{children}</span>}
    </span>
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
