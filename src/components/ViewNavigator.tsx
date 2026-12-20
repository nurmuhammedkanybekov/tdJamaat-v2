import React, { useLayoutEffect, useRef, useState } from 'react';
import { TABS } from './navigation';
import type { ActiveView } from './navigation';
import { t } from '../i18n';

interface ViewNavigatorProps {
    activeView: ActiveView;
    setActiveView: (view: ActiveView) => void;
}

// Tablet/desktop: a sticky row of letterspaced text tabs, centered, with a
// gold hairline under the active one. Phone: a fixed bottom bar within thumb
// reach, thin-line icons, gold when active.
export const ViewNavigator: React.FC<ViewNavigatorProps> = ({ activeView, setActiveView }) => {
    // Desktop: one gold line that slides to the active tab (measured, since
    // the tabs have different widths).
    const listRef = useRef<HTMLDivElement>(null);
    const [bar, setBar] = useState<{ left: number; width: number } | null>(null);
    useLayoutEffect(() => {
        const measure = () => {
            const list = listRef.current;
            const el = list?.querySelector<HTMLElement>(`[data-view="${activeView}"]`);
            if (!list || !el || !el.offsetWidth) return;
            setBar({ left: el.offsetLeft + 12, width: el.offsetWidth - 24 });
        };
        measure();
        window.addEventListener('resize', measure);
        document.fonts?.ready.then(measure).catch(() => undefined);
        return () => window.removeEventListener('resize', measure);
    }, [activeView]);
    return (
    <>
        <nav
            className="hidden md:block sticky top-0 z-30 page-gutter"
            style={{ backgroundColor: 'color-mix(in oklab, var(--page-plane) 90%, transparent)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}
            aria-label={t('Бөлүмдөр')}
        >
            <div ref={listRef} className="app-container relative flex justify-center gap-2 lg:gap-6" role="tablist">
                {bar && <span aria-hidden="true" className="nav-indicator" style={{ left: bar.left, width: bar.width }} />}
                {TABS.map(({ key, label, short }) => {
                    const active = activeView === key;
                    return (
                        <button
                            key={key}
                            data-view={key}
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveView(key)}
                            className="relative whitespace-nowrap px-3 py-4 text-[0.68rem] tracking-[0.26em] uppercase transition-colors hover:text-[var(--text-primary)]"
                            style={{ color: active ? 'var(--gold)' : 'var(--text-muted)' }}
                        >
                            <span className="nav-short lg:hidden">{short}</span>
                            <span className="nav-long hidden lg:inline">{label}</span>
                        </button>
                    );
                })}
            </div>
        </nav>

        <nav className="tabbar md:hidden" aria-label={t('Бөлүмдөр')}>
            <div className="tabbar-row" style={{ gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))` }} role="tablist">
                {TABS.map(({ key, short, icon: Icon }) => {
                    const active = activeView === key;
                    return (
                        <button key={key} data-view={key} role="tab" aria-selected={active} aria-current={active ? 'page' : undefined} onClick={() => setActiveView(key)} className="tabbar-item">
                            <Icon className="tabbar-icon" strokeWidth={active ? 1.75 : 1.4} aria-hidden="true" />
                            <span className="tabbar-label">{short}</span>
                        </button>
                    );
                })}
            </div>
        </nav>
    </>
);
};
