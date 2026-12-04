// The language: Кыргызча, Русский, English. The current one as two letters
// in the display face; a tap opens the three, each by its own name.
import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { LANGS, getLang, setLang } from '../i18n';

const CODE: Record<string, string> = { ky: 'KY', ru: 'RU', en: 'EN' };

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
            <button type="button" onClick={() => setOpen(v => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={now.name} title={now.name} className={`lang-btn ${className}`} style={style}><span className="lang-gem" aria-hidden="true" /><span className="lang-code-now">{CODE[now.id] ?? now.short}</span></button>
            {open && (
                <span className="lang-menu pop-in" role="menu">
                    {LANGS.map(l => (
                        <button key={l.id} type="button" role="menuitemradio" aria-checked={l.id === now.id} lang={l.id} data-on={l.id === now.id || undefined} onClick={() => { setOpen(false); setLang(l.id); }}>
                            <span className="lang-code font-display" aria-hidden="true">{CODE[l.id]}</span>
                            <span className="lang-name"><b className="font-display">{l.name}</b></span>
                            {l.id === now.id && <Check className="lang-tick" strokeWidth={1.5} aria-hidden="true" />}
                        </button>
                    ))}
                </span>
            )}
        </span>
    );
};
