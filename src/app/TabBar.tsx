import React, { useState } from 'react';
import { t } from '../i18n';
import { go } from './route';

export interface Tab { page: string; to: string; label: () => string; icon: React.ComponentType<{ className?: string; full?: boolean }> }

const SLIDE = 480;
/** Where the drop of glass comes from and goes to. Every page has a bar of its own, so the way is kept here and the next bar carries it on. */
let way = { from: -1, to: -1, since: 0 };
const head = (to: number, now = performance.now()) => { if (way.to !== to) way = { from: way.to < 0 || to < 0 ? to : way.to, to, since: now }; return way; };

export const TabBar: React.FC<{ tabs: Tab[]; home: string }> = ({ tabs, home }) => {
    const here = tabs.findIndex(x => x.page === home);
    const [move, setMove] = useState(() => { const w = head(here); return { ...w, late: Math.min(SLIDE, performance.now() - w.since) }; });
    return (
        <nav className="tabbar md:hidden" aria-label={t('Бөлүмдөр')}>
            <div className="tabbar-row" key={`${move.from}-${move.to}`} data-none={move.to < 0 || undefined}
                style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, '--from': Math.max(0, move.from), '--at': Math.max(0, move.to), '--late': `-${Math.round(move.late)}ms` } as React.CSSProperties}>
                {tabs.map(({ page, to, label, icon: Icon }, i) => (
                    <button key={page} data-section={page} aria-current={i === move.to ? 'page' : undefined} className="tabbar-item"
                        onClick={() => { setMove({ ...head(i), late: 0 }); go(to); }}>
                        <Icon className="tabbar-icon" full={i === move.to} />
                        <span className="tabbar-label">{label()}</span>
                    </button>
                ))}
            </div>
        </nav>
    );
};
