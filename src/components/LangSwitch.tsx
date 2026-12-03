// The language: Кыргызча, Русский, English. A small button with the current
// one; a tap opens the three.
import React, { useEffect, useRef, useState } from 'react';
import { LANGS, getLang, setLang } from '../i18n';

/** A word of welcome in each tongue, in that tongue. */
const HELLO: Record<string, string> = { ky: 'Кош келиңиз', ru: 'Добро пожаловать', en: 'Welcome' };

export const LangSwitch: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className = '', style }) => {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLSpanElement>(null);
    const now = LANGS.find(l => l.id === getLang()) ?? LANGS[0];
    useEffect(() => {
        if (!open) return;
        const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', off);
        document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
    }, [open]);
    return (
        <span ref={box} className="lang-switch">
            <button type="button" onClick={() => setOpen(v => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={now.name} className={`lang-btn ${className}`} style={style}>{now.short}<i aria-hidden="true" /></button>
            {open && (
                <span className="lang-menu pop-in" role="menu">
                    {/* A small engraved card: the three tongues, each in its own words. */}
                    <span className="lang-head" aria-hidden="true">Тил · Язык · Language</span>
                    {LANGS.map(l => (
                        <button key={l.id} type="button" role="menuitemradio" aria-checked={l.id === now.id} lang={l.id} data-on={l.id === now.id || undefined} onClick={() => { setOpen(false); setLang(l.id); }}>
                            <i className="lang-mark" aria-hidden="true" />
                            <span className="lang-name"><b className="font-display">{l.name}</b><small>{HELLO[l.id]}</small></span>
                            <span className="lang-code tabular">{l.short}</span>
                        </button>
                    ))}
                </span>
            )}
        </span>
    );
};
