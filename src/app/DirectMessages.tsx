// Private messages: the list of conversations on #/chat, and one
// conversation at #/chat/dm/<account>. Text only; only the two people see
// it (supabase/polls-dm-2026-11.sql).
import { useStaffPhotos } from './staffPhotos';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Check, ChevronRight, Loader2, Search, X } from 'lucide-react';
import { latinName } from '../utils/personName';
import { insertAt } from '../components/chatInsert';
import { Acts, ComposerBar, EditedMark, EmojiButton, TapHint, MessageText, Quote, type Editing, type Replying } from '../components/ChatEdit';
import { showMessage } from '../components/chatScroll';
import { canEditAt, editMessage } from '../services/editMessage';

import type { Theme } from '../theme';
import { t, dateLocale } from '../i18n';
import { AppFrame, Waiting } from './AppFrame';
import { go } from './route';
import { Mark } from '../components/Ornament';
import type { Dm, DmPerson } from '../services/dmService';
import { dmEventsTouch } from '../services/chatEvents';
import { cacheGet, cacheSet } from '../services/chatCache';
import { deleteDm, dmReactsReady, fetchDmPeople, fetchDms, fetchThread, markDmRead, personLine, reactDm, sendDm, watchDms } from '../services/dmService';
import { Reactions } from './Reactions';
import { DEFAULT_REACTION } from '../services/reactions';
import { myUserId } from '../services/jamaatChatService';

const KY_MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const when = (iso: string) => {
    const d = new Date(iso), now = new Date();
    if (d.toDateString() === now.toDateString()) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'short' }) : `${d.getDate()} ${KY_MONTHS[d.getMonth()]}`;
};
const labels = () => ({ captain: t('Капитан'), admin: t('Жамааттын админи'), sheikh: t('Байке') });

export const Face: React.FC<{ p?: DmPerson; name: string }> = ({ p, name }) => {
    const photos = useStaffPhotos(!!p);
    const url = p ? photos.get(p.userId) : undefined;
    return url ? <img src={url} alt="" className="chat-staff-face" /> : <FaceSeal p={p} name={name} />;
};
const FaceSeal: React.FC<{ p?: DmPerson; name: string }> = ({ p, name }) =>
    p?.role === 'admin' || p?.role === 'admin2' ? <span className="chat-admin-seal" aria-hidden="true"><Mark size={20} /></span>
        : p?.role === 'inspector' ? <span className="chat-cl-seal" aria-hidden="true">icl</span>
            : <span className={`room-seal ${p?.role === 'leader' ? 'is-captain' : ''}`} aria-hidden="true"><span>{name.slice(0, 1)}</span></span>;

/** The conversations on #/chat, and the way to start one. Hidden until the SQL has run. */
export const DmSection: React.FC = () => {
    const [people, setPeople] = useState<DmPerson[] | null>(null);
    const [dms, setDms] = useState<Dm[] | null>(null);
    const [me, setMe] = useState<string | null>(null);
    const [picking, setPicking] = useState(false);
    const [q, setQ] = useState('');
    const [house, setHouse] = useState('');
    // A refresh that fails keeps what is on screen; the next one tries again.
    const load = useCallback(() => { fetchDms().then(d => setDms(prev => (d === null && prev ? prev : d))).catch(() => undefined); }, []);
    useEffect(() => {
        myUserId().then(setMe).catch(() => undefined);
        let tries = 0;
        const people = () => fetchDmPeople().then(setPeople).catch(() => { if (++tries < 4) window.setTimeout(people, 1500 * tries); });
        people();
        load();
    }, [load]);
    // Live once the account is known (one channel, shared with the rest of the app).
    useEffect(() => (me ? watchDms(load, me) : undefined), [load, me]);
    const threads = useMemo(() => {
        if (!dms || !me) return [];
        const by = new Map<string, { peer: string; last: Dm; unread: number }>();
        for (const m of dms) {
            const peer = m.sender === me ? m.recipient : m.sender;
            const cur = by.get(peer) ?? { peer, last: m, unread: 0 };
            if (m.recipient === me && !m.readAt) cur.unread++;
            by.set(peer, cur);
        }
        return [...by.values()];
    }, [dms, me]);
    if (!people) return null;
    const find = (id: string) => people.find(p => p.userId === id);
    // One entry per leader: the old password account of the icl or the
    // sheikh is left out when the same role also signs in with Google
    // (they would both read "icl"); a conversation already open stays.
    const talked = new Set(threads.map(th => th.peer));
    const seen = new Set<string>();
    const everyone = [...people].sort((a, b) => Number(talked.has(b.userId)) - Number(talked.has(a.userId))).filter(p => {
        if (p.role !== 'inspector' && p.role !== 'admin2') return true;
        const k = `${p.role}|${p.name}`;
        if (seen.has(k) && !talked.has(p.userId)) return false;
        seen.add(k);
        return true;
    });
    const ORDER: Record<DmPerson['role'], number> = { admin2: 0, admin: 1, inspector: 2, leader: 3, member: 4 };
    const sorted = [...everyone].sort((a, b) => ORDER[a.role] - ORDER[b.role] || (a.houseName ?? '').localeCompare(b.houseName ?? '') || a.name.localeCompare(b.name));
    const houses = [...new Set(everyone.filter(p => p.houseName).map(p => p.houseName!))].sort();
    // Search in any alphabet: "uluk" finds Улук, "мес" finds Mester.
    const norm = (x: string) => latinName(x).toLowerCase();
    const needle = norm(q.trim());
    const hit = (p: DmPerson) => !needle || norm(`${p.name} ${p.houseName ?? ''} ${p.role === 'leader' ? t('Капитан') : ''} ${p.role === 'admin2' ? t('Байке') : ''} ${p.role === 'inspector' ? 'icl' : ''}`).includes(needle);
    const shown = sorted.filter(p => hit(p) && (!house || p.houseName === house));
    const leaders = shown.filter(p => p.role !== 'member' && p.role !== 'leader');
    const groups = houses.map(h => ({ h, list: shown.filter(p => (p.role === 'member' || p.role === 'leader') && p.houseName === h) })).filter(g => g.list.length);
    const personRow = (p: DmPerson) => (
        <li key={p.userId}>
            <button onClick={() => go(`#/chat/dm/${p.userId}`)} className="dm-person">
                <Face p={p} name={p.name} />
                <span className="flex-1 min-w-0">
                    <span className="dm-person-n">{p.role === 'member' ? p.name : p.role === 'leader' ? (p.name && p.name !== 'Капитан' ? p.name : t('Капитан')) : personLine(p, labels())}</span>
                    {p.role === 'leader' && p.name && p.name !== 'Капитан' && <span className="dm-person-r">{t('Капитан')}</span>}
                </span>
                {talked.has(p.userId) && <span className="dm-person-was">{t('маек бар')}</span>}
                <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--gold)' }} />
            </button>
        </li>
    );
    return (
        <section className="mt-10">
            <div className="flex items-center justify-between gap-3 pb-3" style={{ borderBottom: '1px solid var(--gold-dim)' }}>
                <h2 className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Жеке каттар')}</h2>
                {everyone.length > 0 && <button onClick={() => { setPicking(v => !v); setQ(''); setHouse(''); }} className="dm-new" aria-expanded={picking}>{picking ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}{picking ? t('Жабуу') : t('Адам издөө')}</button>}
            </div>
            {picking && (
                <div className="dm-pick pop-in">
                    <label className="dm-search">
                        <Search className="w-[1.1rem] h-[1.1rem] flex-shrink-0" />
                        <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Аты же үйү')} aria-label={t('Адам издөө')} autoFocus />
                        {q && <button type="button" onClick={() => setQ('')} aria-label={t('Тазалоо')}><X className="w-4 h-4" /></button>}
                    </label>
                    {houses.length > 1 && (
                        <div className="dm-houses" role="radiogroup" aria-label={t('Үй')}>
                            <button role="radio" aria-checked={!house} data-on={!house || undefined} onClick={() => setHouse('')}>{t('Баары')}</button>
                            {houses.map(h => <button key={h} role="radio" aria-checked={house === h} data-on={house === h || undefined} onClick={() => setHouse(house === h ? '' : h)}>{h}</button>)}
                        </div>
                    )}
                    <div className="dm-results">
                        {leaders.length > 0 && <><div className="dm-group">{t('Жамааттын жетекчилери')}</div><ul>{leaders.map(personRow)}</ul></>}
                        {groups.map(g => <React.Fragment key={g.h}><div className="dm-group">{g.h}<span>{g.list.length}</span></div><ul>{g.list.map(personRow)}</ul></React.Fragment>)}
                        {shown.length === 0 && <p className="py-6 text-center text-[0.9rem] italic" style={{ color: 'var(--text-muted)' }}>{t('Эч ким табылган жок.')}</p>}
                    </div>
                    <p className="text-[0.76rem] italic mt-3" style={{ color: 'var(--text-muted)' }}>{t('Аккаунту барлар гана. Капитан дарегин жазып, адам бир жолу киргенде тизмеге кошулат.')}</p>
                </div>
            )}
            {threads.length === 0 && !picking && (
                <p className="py-5 text-[0.92rem] italic" style={{ color: 'var(--text-muted)' }}>{people.length ? t('Азырынча жеке кат жок. «Адам издөө» басып, атын жазыңыз.') : t('Жеке кат жазууга азырынча эч ким жок.')}</p>
            )}
            <ul>
                {threads.map(th => {
                    const p = find(th.peer);
                    const name = p ? (p.role === 'member' ? p.name : personLine(p, labels())) : t('Мурунку маек');
                    return (
                        <li key={th.peer} style={{ borderBottom: '1px solid var(--border)' }}>
                            <button onClick={() => go(`#/chat/dm/${th.peer}`)} className="room-row w-full" data-new={th.unread > 0 || undefined}>
                                <Face p={p} name={name} />
                                <span className="flex-1 min-w-0 text-left">
                                    <span className="flex items-baseline justify-between gap-3">
                                        <span className="font-display text-[1.3rem] leading-tight truncate" style={{ color: 'var(--text-primary)' }}>{name}</span>
                                        <span className="text-[0.75rem] tabular flex-shrink-0" style={{ color: th.unread ? 'var(--gold)' : 'var(--text-muted)' }}>{when(th.last.createdAt)}</span>
                                    </span>
                                    <span className="flex items-center justify-between gap-3">
                                        <span className="block text-[0.88rem] truncate" style={{ color: th.unread ? 'var(--text-primary)' : 'var(--text-muted)' }}>{th.last.sender === me ? `${t('Сиз')}: ` : ''}{th.last.body}</span>
                                        {th.unread > 0 && <span className="dm-unread tabular">{th.unread}</span>}
                                    </span>
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};

/** One private conversation. */
export const DmChat: React.FC<{ peer: string; theme: Theme; onToggleTheme: () => void }> = ({ peer, theme, onToggleTheme }) => {
    const [me, setMe] = useState<string | null>(null);
    const [person, setPerson] = useState<DmPerson | null | undefined>(undefined);
    const [list, setListRaw] = useState<Dm[] | null | undefined>(() => cacheGet<Dm>(`dm:${peer}`));
    const setList = useCallback<typeof setListRaw>(v => setListRaw(prev => { const next = typeof v === 'function' ? (v as (p: typeof prev) => typeof prev)(prev) : v; if (next) cacheSet(`dm:${peer}`, next); return next; }), [peer]);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const input = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        myUserId().then(setMe).catch(() => undefined);
        // Who this is: asked again if the network failed (never "you can't write" for a hiccup).
        let tries = 0;
        const ask = () => fetchDmPeople().then(ps => setPerson(ps === null ? null : ps.find(p => p.userId === peer) ?? null)).catch(() => { if (++tries < 4) window.setTimeout(ask, 1500 * tries); });
        ask();
    }, [peer]);
    // A refresh that fails keeps what is on screen; the next one tries again.
    const [limit, setLimit] = useState(100);
    // Only the newest load may change the screen (an older one arriving late
    // would take messages away), and a burst of changes is one load.
    const seq = useRef(0);
    // What I just did, kept over a load that does not have it yet: my reaction
    // for a few seconds, my letter until the server has it.
    const myReacts = useRef(new Map<number, { emoji: string | null; at: number }>());
    const outbox = useRef<Array<{ temp: Dm; after: number }>>([]);
    const withMine = useCallback((l: Dm[]) => {
        const now = Date.now();
        for (const [id, r] of myReacts.current) if (now - r.at > 12000) myReacts.current.delete(id);
        const out = l.map(x => {
            const r = myReacts.current.get(x.id);
            if (!r || !me) return x;
            const others = x.reactions.filter(z => z.who !== me);
            return { ...x, reactions: r.emoji ? [...others, { who: me, emoji: r.emoji }] : others };
        });
        const used = new Set<number>();
        outbox.current = outbox.current.filter(({ temp, after }) => {
            if (now - new Date(temp.createdAt).getTime() > 60000) return false;
            const got = l.find(x => x.id > after && !used.has(x.id) && x.sender === temp.sender && x.body === temp.body);
            if (got) { used.add(got.id); return false; }
            return true;
        });
        return outbox.current.length ? [...out, ...outbox.current.map(o => o.temp)] : out;
    }, [me]);
    const load = useCallback(() => {
        if (!me) return;
        const mine = ++seq.current;
        fetchThread(me, peer, limit).then(l => { if (mine !== seq.current) return; setList(prev => (l === null && prev ? prev : l ? withMine(l) : l)); if (l?.some(m => m.recipient === me && !m.readAt)) markDmRead(peer).catch(() => undefined); }).catch(() => undefined);
    }, [me, peer, limit, setList, withMine]);
    useEffect(() => {
        load();
        let tm: number | undefined;
        const stop = watchDms(events => { if (!dmEventsTouch(events, peer)) return; window.clearTimeout(tm); tm = window.setTimeout(load, 250); }, me);
        return () => { window.clearTimeout(tm); stop(); };
    }, [load, me, peer]);
    // Down to the newest message when one comes (not when earlier ones are added above).
    const lastId = list?.[list.length - 1]?.id;
    useLayoutEffect(() => { window.scrollTo(0, document.documentElement.scrollHeight); }, [lastId]);
    useLayoutEffect(() => { const el = input.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; } }, [text]);

    const name = person ? (person.role === 'member' ? person.name : personLine(person, labels())) : t('Жеке кат');
    const [editing, setEditing] = useState<Editing | null>(null);
    const [replying, setReplying] = useState<Replying | null>(null);
    const [sel, setSel] = useState<number | null>(null);
    const startEdit = (m: Dm) => { setReplying(null); setSel(null); setEditing({ id: m.id, body: m.body }); setText(m.body); window.setTimeout(() => input.current?.focus(), 0); };
    const stopEdit = () => { if (editing) setText(''); setEditing(null); setReplying(null); };
    const startReply = (m: Dm) => { setEditing(null); setSel(null); setReplying({ id: m.id, who: m.sender === me ? t('Сиз') : name, body: m.body }); window.setTimeout(() => input.current?.focus(), 0); };
    const send = async (body = text) => {
        const clean = body.trim();
        if (!clean || sending) return;
        if (editing) {
            if (clean === editing.body) { stopEdit(); return; }
            setSending(true); setError('');
            const id = editing.id;
            setList(cur => cur?.map(x => (x.id === id ? { ...x, body: clean, editedAt: new Date().toISOString() } : x)));
            try { await editMessage('dm', id, clean); stopEdit(); } catch (e) { setError((e as Error)?.message ?? ''); load(); }
            finally { setSending(false); }
            return;
        }
        // On screen at once; the database a moment later (and the reload puts the real one in its place).
        setError('');
        const reply = replying?.id ?? null;
        const temp: Dm = { id: -Date.now(), sender: me ?? '', recipient: peer, body: clean, createdAt: new Date().toISOString(), readAt: null, editedAt: null, replyTo: reply, reactions: [] };
        outbox.current = [...outbox.current, { temp, after: list?.reduce((a, x) => Math.max(a, x.id), 0) ?? 0 }];
        setList(cur => [...(cur ?? []), temp]);
        setText(''); setReplying(null); input.current?.focus();
        try { await sendDm(peer, clean, reply); load(); }
        catch (e) {
            outbox.current = outbox.current.filter(o => o.temp.id !== temp.id);
            setList(cur => cur?.filter(x => x.id !== temp.id)); setText(clean);
            const msg = (e as Error)?.message ?? ''; setError(/row-level security/i.test(msg) ? t('Бул адамга жеке кат жазууга болбойт.') : msg || t('Жөнөтүлгөн жок'));
        }
    };
    // One reaction each: at once on screen, the database a moment later.
    const react = (m: Dm, emoji: string | null) => {
        if (!me || m.id < 0) return;
        setList(cur => cur?.map(x => (x.id === m.id ? { ...x, reactions: [...x.reactions.filter(r => r.who !== me), ...(emoji ? [{ who: me, emoji }] : [])] } : x)));
        myReacts.current.set(m.id, { emoji, at: Date.now() });
        reactDm(m.id, emoji).catch(e => { myReacts.current.delete(m.id); setError(t('Реакция сакталган жок: {0}', (e as Error)?.message ?? '')); load(); });
    };
    const canReact = dmReactsReady();
    // The letters are drawn again only when they (or the selection) change, not on each letter typed.
    const listEls = useMemo(() => (list && list.map((m, i) => {
                    const mine = m.sender === me;
                    const prev = list[i - 1];
                    const run = prev && prev.sender === m.sender && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60000;
                    return (
                        <div key={m.id} id={`m-${m.id}`} data-sel={sel === m.id || undefined} onClick={() => setSel(s => (s === m.id ? null : m.id))} className={`chat-row ${mine ? 'is-mine' : ''} ${run ? 'is-run' : ''}`}>
                            <div className="chat-body">
                                <div className="chat-bubble" onDoubleClick={() => { if (canReact && !m.reactions.some(r => r.who === me && r.emoji === DEFAULT_REACTION)) react(m, DEFAULT_REACTION); }}>
                                    {m.replyTo && (() => { const q = list.find(x => x.id === m.replyTo); return <Quote who={q ? (q.sender === me ? t('Сиз') : name) : null} body={q?.body ?? null} onClick={q ? () => showMessage(q.id) : undefined} />; })()}
                                    <MessageText text={m.body} />
                                        <span className="chat-stamp"><EditedMark at={m.editedAt} /><span className="tabular">{when(m.createdAt)}</span>{mine && <span className="chat-tick" data-read={m.readAt ? '' : undefined} aria-label={m.readAt ? t('окулду') : t('жөнөтүлдү')}>{m.readAt ? '✓✓' : '✓'}</span>}</span>
                                </div>
                                {canReact && <Reactions list={m.reactions} me={me} disabled={!me || m.id < 0} onPick={e => react(m, e)} align={mine ? 'end' : 'start'} />}
                                <div className="chat-meta">
                                    <Acts text={m.body} onReply={() => startReply(m)} onEdit={mine && canEditAt(m.createdAt) ? () => startEdit(m) : undefined} onDelete={mine ? () => { if (window.confirm(t('Бул катты өчүрөсүзбү?'))) deleteDm(m.id).then(load).catch(e => setError((e as Error)?.message ?? '')); } : undefined} />
                                </div>
                            </div>
                        </div>
                    );
                    // eslint-disable-next-line react-hooks/exhaustive-deps
                })), [list, sel, me, name, canReact, load]);
    return (
        <AppFrame page="chat" title={name} back="#/chat" theme={theme} onToggleTheme={onToggleTheme} ownBar>
            <div className="max-w-[42rem] mx-auto pt-2 pb-6">
                <header className="text-center pt-5 pb-3">
                    <div className="inline-flex justify-center"><Face p={person ?? undefined} name={name} /></div>
                    <h1 className="font-display text-[1.9rem] leading-tight mt-2" style={{ color: 'var(--text-primary)' }}>{name}</h1>
                    <p className="text-[0.8rem] mt-1" style={{ color: 'var(--text-muted)' }}>{person?.role === 'member' ? `${person.houseName ?? ''} · ` : ''}{t('Жеке кат: экөөңүз гана көрөсүз')}</p>
                </header>
                {list === undefined && <Waiting />}
                {list === null && <p className="mt-6 text-[0.9rem]" style={{ color: 'var(--text-muted)' }}>{t('Жеке каттар азырынча ачыла элек.')}</p>}
                {list && list.length === 0 && <p className="text-center font-display text-[1.3rem] pt-8" style={{ color: 'var(--text-primary)' }}>{t('Биринчи кат сизден болсун')}</p>}
                {list && list.length >= limit && <div className="text-center"><button className="chat-earlier" onClick={() => setLimit(l => l + 100)}>{t('Мурунку билдирүүлөр')}</button></div>}
                {listEls}
            </div>
            {list !== null && (person !== null || !!list?.some(m => m.sender === peer)) && (
                <div className="fixed left-0 right-0 bottom-0 z-30 page-gutter" style={{ paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))', paddingTop: '0.6rem', backgroundColor: 'color-mix(in oklab, var(--page-plane) 94%, transparent)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: '1px solid var(--border)' }}>
                    {error && <p className="max-w-[42rem] mx-auto text-[0.82rem] mb-2" style={{ color: 'var(--danger)' }}>{error}</p>}
                    <TapHint />
                    <ComposerBar editing={editing} replying={replying} onCancel={stopEdit} />
                    <form className="chat-compose max-w-[42rem] mx-auto flex items-end gap-2" onSubmit={e => { e.preventDefault(); send(); }}>
                        <EmojiButton onPick={e => setText(x => insertAt(input.current, x, e))} />
                        <textarea ref={input} rows={1} value={text} maxLength={2000} onChange={e => setText(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Escape' && (editing || replying)) stopEdit(); if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); send(); } }}
                            placeholder={t('{0}: жазуу…', name)} aria-label={t('Билдирүү')} className="login-field flex-1 min-w-0 resize-none px-3.5 py-3 text-base leading-snug"
                            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }} />
                        <button type="submit" disabled={!text.trim() || sending} aria-label={editing ? t('Сактоо') : t('Жөнөтүү')} className="w-12 h-12 rounded-full inline-flex items-center justify-center flex-shrink-0 transition-opacity disabled:opacity-35" style={{ backgroundColor: 'var(--gold)', color: 'var(--page-plane)' }}>
                            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : editing ? <Check className="w-5 h-5" /> : <ArrowUp className="w-5 h-5" />}
                        </button>
                    </form>
                </div>
            )}
            {person === null && list !== undefined && !list?.some(m => m.sender === peer) && <p className="max-w-[42rem] mx-auto text-[0.85rem] italic" style={{ color: 'var(--text-muted)' }}>{t('Бул адамга жеке кат жазууга болбойт.')}</p>}
        </AppFrame>
    );
};
