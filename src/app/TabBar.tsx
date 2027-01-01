import React, { useRef, useState } from 'react';
import { t } from '../i18n';
import { go } from './route';
import { dropAt } from '../utils/tabDrag';

export interface Tab { page: string; to: string; label: () => string; icon: React.ComponentType<{ className?: string; full?: boolean }> }

const SLIDE = 480;
/** Where the drop of glass comes from and goes to. Every page has a bar of its own, so the way is kept here and the next bar carries it on. */
type Way = { from: number; to: number; since: number };
const ways: Record<string, Way> = {};
const wayOf = (bar: string) => (ways[bar] ??= { from: -1, to: -1, since: 0 });
const head = (at: string, to: number, from = wayOf(at).to, now = performance.now()) => { if (wayOf(at).to !== to || from !== ways[at].to) ways[at] = { from: from < 0 || to < 0 ? to : from, to, since: now }; return ways[at]; };

/** The bar: at the foot of a phone, at the top of an iPad or a laptop. A tap opens a section. A finger laid on the glass can also slide along it: the drop follows, and the section under it opens when the finger lifts. */
export const TabBar: React.FC<{ tabs: Tab[]; home: string; at?: 'foot' | 'top'; onOpen?: (page: string) => void }> = ({ tabs, home, at = 'foot', onOpen }) => {
    const bar = `${at}${onOpen ? '-results' : ''}`;
    const here = tabs.findIndex(x => x.page === home);
    const [move, setMove] = useState(() => { const w = head(bar, here); return { ...w, late: Math.min(SLIDE, performance.now() - w.since) }; });
    const [over, setOver] = useState<number | null>(null);
    const row = useRef<HTMLDivElement>(null), hold = useRef<{ id: number; x: number; at: number | null } | null>(null), slid = useRef(false);
    const open = (i: number, from?: number) => {
        setMove({ ...head(bar, i, from), late: 0 });
        if (onOpen) onOpen(tabs[i].page); else if (window.location.hash === tabs[i].to) window.scrollTo({ top: 0, behavior: 'smooth' }); else go(tabs[i].to);
    };
    const drag = (e: React.PointerEvent) => {
        const h = hold.current, el = row.current;
        if (!h || !el || h.id !== e.pointerId) return;
        if (h.at === null) { if (Math.abs(e.clientX - h.x) < 9) return; try { el.setPointerCapture(h.id); } catch {} slid.current = true; }
        const r = el.getBoundingClientRect();
        h.at = dropAt(e.clientX, r.left, r.width, tabs.length);
        el.style.setProperty('--drag', h.at.toFixed(3));
        setOver(Math.round(h.at));
    };
    const lift = (e: React.PointerEvent, take: boolean) => {
        const h = hold.current;
        if (!h || h.id !== e.pointerId) return;
        hold.current = null; setOver(null);
        if (h.at !== null && take) open(Math.round(h.at), h.at);
        window.setTimeout(() => { slid.current = false; }, 0);
    };
    const lit = over ?? move.to;
    return (
        <nav className={at === 'top' ? 'tabbar is-top max-md:hidden' : 'tabbar md:hidden'} aria-label={t('Бөлүмдөр')}>
            <div ref={row} className="tabbar-row" data-none={lit < 0 || undefined} data-drag={over !== null || undefined}
                onPointerDown={e => { if (e.isPrimary && e.button === 0) { slid.current = false; hold.current = { id: e.pointerId, x: e.clientX, at: null }; } }}
                onPointerMove={drag} onPointerUp={e => lift(e, true)} onPointerCancel={e => lift(e, false)} onLostPointerCapture={e => lift(e, false)}
                style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, '--n': tabs.length, '--from': Math.max(0, move.from), '--at': Math.max(0, move.to), '--late': `-${Math.round(move.late)}ms` } as React.CSSProperties}>
                <span key={`${move.from}-${move.to}`} className="tabbar-drop" aria-hidden="true" />
                {tabs.map(({ page, to, label, icon: Icon }, i) => (
                    <button key={page} type="button" data-section={page} data-to={to} data-lit={i === lit || undefined} aria-current={i === move.to ? 'page' : undefined} className="tabbar-item"
                        onClick={() => { if (!slid.current) open(i); }}>
                        <Icon className="tabbar-icon" full={i === lit} />
                        <span className="tabbar-label">{label()}</span>
                    </button>
                ))}
            </div>
        </nav>
    );
};
