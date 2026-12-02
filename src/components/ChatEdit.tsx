// The parts every chat shares (the house chat, the jamaat's chats, private
// messages): a message's text with its links, the quote of the message it
// answers, the quiet row of actions (answer, copy, change, remove) that shows
// when a message is touched (or the mouse is over it), and the strip above the
// box below saying what is being answered or changed.
import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, CornerUpLeft, Image as ImageIcon, Loader2, Pencil, Smile, Trash2, X } from 'lucide-react';
import { t } from '../i18n';
import { isPhoto, photoOf, photoUrl, uploadChatPhoto } from '../services/chatPhoto';

export interface Editing { id: number; body: string }
export interface Replying { id: number; who: string; body: string }

/** The text, with web addresses as links (opened in a new tab). */
const LINK = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;
export const MessageText: React.FC<{ text: string }> = ({ text }) => {
    if (isPhoto(text)) { const ph = photoOf(text); return <><ChatPhoto path={ph.path} />{ph.caption && <span className="chat-photo-cap"><MessageText text={ph.caption} /></span>}</>; }
    const parts = text.split(LINK);
    return <>{parts.map((p, i) => (i % 2 === 1 ? <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow" className="chat-link" onClick={e => e.stopPropagation()}>{p.replace(/^https?:\/\//, '')}</a> : <React.Fragment key={i}>{p}</React.Fragment>))}</>;
};

/** The message this one answers, quoted; a tap goes to it. */
export const Quote: React.FC<{ who: string | null; body: string | null; onClick?: () => void }> = ({ who, body, onClick }) => (
    <button type="button" className="chat-quote" onClick={e => { e.stopPropagation(); onClick?.(); }} disabled={!onClick}>
        <span className="chat-quote-who">{who ?? ''}</span>
        <span className="chat-quote-body">{body ?? t('Бул билдирүү өчүрүлгөн')}</span>
    </button>
);

/** Answer, copy, change, remove: shown when the message is touched or under the mouse. */
export const Acts: React.FC<{ text: string; onReply?: () => void; onEdit?: () => void; onDelete?: () => void }> = ({ text, onReply, onEdit, onDelete }) => {
    const [copied, setCopied] = useState(false);
    const copy = () => { navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }).catch(() => undefined); };
    return (
        <span className="chat-acts" onClick={e => e.stopPropagation()}>
            {onReply && <button onClick={onReply} aria-label={t('Жооп берүү')} title={t('Жооп берүү')}><CornerUpLeft className="w-3.5 h-3.5" /></button>}
            <button onClick={copy} aria-label={t('Көчүрүү')} title={copied ? t('Көчүрүлдү') : t('Көчүрүү')}>{copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}</button>
            {onEdit && <button onClick={onEdit} aria-label={t('Өзгөртүү')} title={t('Өзгөртүү')}><Pencil className="w-3.5 h-3.5" /></button>}
            {onDelete && <button onClick={onDelete} aria-label={t('Өчүрүү')} title={t('Өчүрүү')} className="is-danger"><Trash2 className="w-3.5 h-3.5" /></button>}
        </span>
    );
};

export const EditedMark: React.FC<{ at: string | null }> = ({ at }) => (at ? <span className="chat-edited" title={new Date(at).toLocaleString()}>{t('өзгөртүлгөн')}</span> : null);

/** The strip above the box: what is being changed, or what is being answered. */
export const ComposerBar: React.FC<{ editing?: Editing | null; replying?: Replying | null; onCancel: () => void }> = ({ editing, replying, onCancel }) => {
    if (!editing && !replying) return null;
    return (
        <div className="chat-editing max-w-[42rem] mx-auto">
            {editing ? <Pencil className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--gold)' }} /> : <CornerUpLeft className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--gold)' }} />}
            <div className="min-w-0 flex-1">
                <div className="chat-editing-h">{editing ? t('Билдирүүнү өзгөртүү') : t('Жооп: {0}', replying!.who)}</div>
                <div className="chat-editing-was">{editing ? editing.body : replying!.body}</div>
            </div>
            <button type="button" onClick={onCancel} aria-label={t('Жокко чыгаруу')} className="w-9 h-9 inline-flex items-center justify-center flex-shrink-0" style={{ color: 'var(--text-muted)' }}><X className="w-4 h-4" /></button>
        </div>
    );
};

/** A small tray of emoji to put into the message, in every chat. */
const EMOJI = ['🤲', '❤️', '👍', '😊', '😂', '🙏', '🌙', '✨', '🔥', '👏', '💯', '🌹', '🤝', '😢', '😮', '✅', '📖', '🕌', '☀️', '🎉'];
export const EmojiButton: React.FC<{ onPick: (e: string) => void }> = ({ onPick }) => {
    const [open, setOpen] = useState(false);
    return (
        <span className="chat-emoji">
            <button type="button" onClick={() => setOpen(o => !o)} aria-label={t('Эмодзи')} aria-expanded={open} title={t('Эмодзи')}><Smile className="w-5 h-5" /></button>
            {open && (
                <span className="chat-emoji-tray pop-in" role="listbox">
                    {EMOJI.map(e => <button key={e} type="button" onClick={() => { onPick(e); setOpen(false); }}>{e}</button>)}
                </span>
            )}
        </span>
    );
};


/** A photo in a message: loads its one-hour link, opens full size on a tap. */
const ChatPhoto: React.FC<{ path: string }> = ({ path }) => {
    const [url, setUrl] = useState<string | null | undefined>(undefined);
    const [big, setBig] = useState(false);
    useEffect(() => { let on = true; photoUrl(path).then(u => { if (on) setUrl(u); }).catch(() => { if (on) setUrl(null); }); return () => { on = false; }; }, [path]);
    if (url === null) return <span className="chat-photo is-gone">{t('Сүрөт ачылган жок')}</span>;
    return (
        <>
            <button type="button" className="chat-photo" onClick={e => { e.stopPropagation(); if (url) setBig(true); }} aria-label={t('Сүрөттү ачуу')}>
                {url ? <img src={url} alt="" loading="lazy" /> : <span className="chat-photo-wait"><Loader2 className="w-5 h-5 animate-spin" /></span>}
            </button>
            {big && url && <div className="chat-photo-big" role="dialog" onClick={e => { e.stopPropagation(); setBig(false); }}><img src={url} alt="" /><button type="button" aria-label={t('Жабуу')}><X className="w-6 h-6" /></button></div>}
        </>
    );
};

/** Picks a photo, makes it small, uploads it and hands back the message to send. */
export const PhotoButton: React.FC<{ onSend: (body: string) => void; onError: (m: string) => void }> = ({ onSend, onError }) => {
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const pick = async (f?: File) => {
        if (!f) return;
        setBusy(true);
        try { onSend(`[photo]${await uploadChatPhoto(f)}`); }
        catch (e) { onError(/bucket|not found|row-level|policy/i.test(String((e as Error)?.message)) ? t('Сүрөт жөнөтүү үчүн админ supabase/chats-2026-12.sql файлын иштетиши керек.') : (e as Error)?.message ?? ''); }
        setBusy(false);
    };
    return (
        <span className="chat-emoji">
            <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label={t('Сүрөт жөнөтүү')} title={t('Сүрөт жөнөтүү')}>{busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImageIcon className="w-5 h-5" />}</button>
            <input ref={input} type="file" accept="image/*" className="hidden" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </span>
    );
};

/** Shown until the first tap on a message: how to edit, reply, delete. */
export const TapHint: React.FC = () => {
    const [seen, setSeen] = useState(() => { try { return localStorage.getItem('tdjamaat-chat-taphint') === '1'; } catch { return true; } });
    if (seen) return null;
    const close = () => { try { localStorage.setItem('tdjamaat-chat-taphint', '1'); } catch { /* not critical */ } setSeen(true); };
    return (
        <div className="chat-taphint max-w-[42rem] mx-auto">
            <Pencil className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="flex-1">{t('Билдирүүнү бир басыңыз: жооп берүү, көчүрүү, өзгөртүү (48 саатка чейин), өчүрүү.')}</span>
            <button type="button" onClick={close} aria-label={t('Түшүндүм')}><X className="w-3.5 h-3.5" /></button>
        </div>
    );
};
