/** On iPhones the fixed parts of the page sometimes stay measured against the short screen of the keyboard after it has closed,
 *  so the bottom bar hangs in the middle. When nothing is being typed and the page is still told it is short, ask for a new measure. */
export const looksStuck = (inner: number, full: number, typing: boolean) => !typing && full > 0 && inner > 0 && inner < full * 0.62;

const typing = () => { const e = document.activeElement as HTMLElement | null; return !!e && (e.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)); };

export const watchViewport = () => {
    if (!window.matchMedia?.('(pointer: coarse)').matches) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const usual = meta.content;
    let timer = 0, tries = 0;
    const barBottom = () => document.querySelector('nav.tabbar')?.getBoundingClientRect().bottom ?? window.innerHeight;
    const check = () => {
        const portrait = window.matchMedia('(orientation: portrait)').matches || window.innerWidth <= Math.min(screen.width, screen.height);
        const full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
        if (window.visualViewport && window.visualViewport.scale > 1.05) return;
        if (!looksStuck(Math.min(window.innerHeight, barBottom()), full, typing())) { tries = 0; return; }
        if (tries++ > 3) return;
        meta.content = `${usual}, minimum-scale=1.0`;
        window.scrollTo(window.scrollX, window.scrollY + 1);
        requestAnimationFrame(() => { meta.content = usual; window.scrollTo(window.scrollX, window.scrollY - 1); soon(); });
    };
    const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(check, 450); };
    window.addEventListener('focusout', soon);
    window.addEventListener('pageshow', soon);
    window.addEventListener('orientationchange', soon);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); });
    window.visualViewport?.addEventListener('resize', soon);
};
