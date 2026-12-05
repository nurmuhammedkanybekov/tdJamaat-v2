// Үйдүн сөзү — the house's own conversation. Only the people of the house,
// its captain and the admin can read it (supabase/house-chat-2026-11.sql).
// Messages arrive at once; a message can be answered with "Аамин".
import { isAdminRole } from '../services/authService';
import React, { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChartNoAxesColumn, Check, Loader2 } from 'lucide-react';
import { insertAt } from '../components/chatInsert';
import { Acts, ComposerBar, EditedMark, EmojiButton, TapHint, MessageText, Quote, type Editing, type Replying } from '../components/ChatEdit';
import { showMessage } from '../components/chatScroll';
import { canEditAt, editMessage } from '../services/editMessage';

import type { Theme } from '../theme';
import { t, dateLocale } from '../i18n';
import { AppFrame, Waiting } from './AppFrame';
import { Avatar } from '../components/Avatar';
import { Mark } from '../components/Ornament';
import type { ChatMessage } from '../services/chatService';
import { cacheGet, cacheSet } from '../services/chatCache';
import { planChatEvents } from '../services/chatEvents';
import { closeHousePoll, deleteMessage, fetchMessages, toMessage, housePollsReady, markSeen, reactHouse, sendHousePoll, sendMessage, voteHousePoll, watchHouse } from '../services/chatService';
import { PollCard, PollForm } from './PollCard';
import { Reactions } from './Reactions';
import { DEFAULT_REACTION } from '../services/reactions';
import type { Self } from './self';
import { useMemberData } from './memberData';
import { GoalBanner, NotifyToggle } from './Community';
import { AppContext } from './context';

const HOUSE_TABLES = { messages: 'house_messages', reactions: 'house_message_amins', votes: 'house_poll_votes', who: 'member_id' };
const houseRow = (r: Record<string, unknown>): ChatMessage | null => (typeof r.id === 'number' && typeof r.body === 'string' && typeof r.created_at === 'string' ? toMessage(r as unknown as Parameters<typeof toMessage>[0]) : null);

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const dayLabel = (d: Date, now = new Date()) => {
    const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (a === b) return t('Бүгүн');
    if (b - a === 86400000) return t('Кечээ');
    return dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`;
};
const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Ways to begin, for an empty conversation. */
const STARTERS = [
    () => t('Ассалому алейкум!'),
    () => t('Бүгүнкү тасбихатты окудум, алхамдулиллах.'),
    () => t('Дуба кылып коюңуздар.'),
    () => t('Ушул аптанын планын бирге аткаралы!')
];

/** The admin's mark in the conversation: the jamaat's seal instead of a face. */
const AdminSeal: React.FC = () => (
    <span className="chat-admin-seal" aria-hidden="true"><Mark size={20} /></span>
);

export const HouseChat: React.FC<{ self: Self; canModerate: boolean; theme: Theme; onToggleTheme: () => void; back?: string }> = ({ self, canModerate, theme, onToggleTheme, back = '#/chat' }) => {
    const { data } = useMemberData();
    // The admin's account speaks as "Админ", its own voice, not as the person
    // the admin is on the site (the database marks every admin message).
    const ctx = useContext(AppContext);
    const asAdmin = ctx.signedIn && isAdminRole(ctx.role);
    const week = data?.weeks.length ? data.weeks[data.weeks.length - 1].globalWeek : null;
    const [messages, setMessagesRaw] = useState<ChatMessage[] | null | undefined>(() => cacheGet<ChatMessage>(`house:${self.houseId}`));
    const setMessages = useCallback<typeof setMessagesRaw>(v => setMessagesRaw(prev => { const next = typeof v === 'function' ? (v as (p: typeof prev) => typeof prev)(prev) : v; if (next) cacheSet(`house:${self.houseId}`, next); return next; }), [self.houseId]);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const list = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    const stick = useRef(true);

    // Names and photos of the house's people (and anyone who wrote before moving).
    // The last known list is kept on the phone, so faces show at once on the
    // next visit instead of after the whole results file has loaded.
    type Person = { name: string; photoUrl: string | null; role: 'imam' | 'zam' | 'member' };
    const peopleKey = `tdjamaat-chat-people-${self.houseId}`;
    const people = useMemo(() => {
        const map = new Map<string, Person>();
        if (!data) {
            try { for (const [id, p] of JSON.parse(localStorage.getItem(peopleKey) ?? '[]') as Array<[string, Person]>) map.set(id, p); } catch { /* none kept */ }
            return map;
        }
        for (const w of data.weeks) for (const tm of w.teams) for (const m of tm.members) map.set(m.id, { name: m.name, photoUrl: m.photoUrl, role: m.role });
        try { localStorage.setItem(peopleKey, JSON.stringify([...map])); } catch { /* not critical */ }
        return map;
    }, [data, peopleKey]);

    // A refresh that fails keeps what is on screen; the next one tries again.
    const [limit, setLimit] = useState(80);
    // Only the newest load may change the screen (an older answer arriving
    // late would take messages away again); a burst of changes is one load.
    const seq = useRef(0);
    // What I just did, kept over any answer that does not have it yet: my
    // reaction for a few seconds, my message until the server has it. A late
    // or racing load can no longer take either off the screen.
    const myReacts = useRef(new Map<number, { emoji: string | null; at: number }>());
    const outbox = useRef<ChatMessage[]>([]);
    const sentAfter = useRef(new Map<number, number>());
    const withMine = useCallback((list: ChatMessage[]) => {
        const now = Date.now();
        for (const [id, r] of myReacts.current) if (now - r.at > 12000) myReacts.current.delete(id);
        let out = list.map(x => {
            const r = myReacts.current.get(x.id);
            if (!r) return x;
            const others = x.reactions.filter(z => z.who !== self.memberId);
            return { ...x, reactions: r.emoji ? [...others, { who: self.memberId, emoji: r.emoji }] : others };
        });
        // A message the server has is its temp's: each server message answers one
        // temp only, and only one newer than what was on screen when it was sent.
        const used = new Set<number>();
        outbox.current = outbox.current.filter(tm => {
            if (now - new Date(tm.createdAt).getTime() > 60000) return false;
            const after = sentAfter.current.get(tm.id) ?? 0;
            const got = list.find(x => x.id > after && !used.has(x.id) && x.memberId === tm.memberId && x.body === tm.body);
            if (got) { used.add(got.id); return false; }
            return true;
        });
        for (const id of sentAfter.current.keys()) if (!outbox.current.some(x => x.id === id)) sentAfter.current.delete(id);
        if (outbox.current.length) out = [...out, ...outbox.current];
        return out;
    }, [self.memberId]);
    const load = useCallback(() => {
        const mine = ++seq.current;
        fetchMessages(self.houseId, limit).then(m => { if (mine !== seq.current) return; setMessages(prev => (m === null && prev ? prev : m ? withMine(m) : m)); markSeen(self.houseId, m?.length ? m[m.length - 1].createdAt : null); }).catch(() => undefined);
    }, [self.houseId, limit, setMessages, withMine]);
    const pending = useRef(0);
    const shown = useRef(messages);
    useEffect(() => { shown.current = messages; }, [messages]);
    useEffect(() => {
        load();
        let tm: number | undefined;
        // A new message or a reaction is put on screen from the event itself; only
        // what the event cannot tell (an edit, a deletion, a vote, a reconnect) reloads.
        let again = false;
        const stop = watchHouse(self.houseId, events => {
            const plan = planChatEvents<ChatMessage>(events, HOUSE_TABLES, new Set((shown.current ?? []).filter(x => x.id > 0).map(x => x.id)), houseRow);
            if (!plan.reload) {
                setMessages(prev => (prev ? withMine(plan.apply(prev.filter(x => x.id > 0))) : prev));
                const last = events.filter(e => e.eventType === 'INSERT' && e.table === 'house_messages').pop();
                if (last && typeof last.new.created_at === 'string') markSeen(self.houseId, last.new.created_at);
                return;
            }
            again = true;
            window.clearTimeout(tm);
            tm = window.setTimeout(() => { if (!pending.current && again) { again = false; load(); } }, 250);
        });
        return () => { window.clearTimeout(tm); stop(); };
    }, [load, self.houseId, setMessages, withMine]);

    // Follow the newest message — unless the reader has scrolled up to read.
    // Scrolled up, a button brings the reader back down and counts what came meanwhile.
    const [away, setAway] = useState(false);
    const [fresh, setFresh] = useState(0);
    const seenCount = useRef(0);
    useEffect(() => {
        const onScroll = () => {
            stick.current = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 160;
            setAway(!stick.current);
            if (stick.current) setFresh(0);
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);
    useLayoutEffect(() => {
        const n = messages?.length ?? 0;
        if (stick.current) window.scrollTo(0, document.documentElement.scrollHeight);
        else if (n > seenCount.current) setFresh(f => f + n - seenCount.current);
        seenCount.current = n;
    }, [messages]);
    const toNewest = () => { setFresh(0); window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }); };

    const [editing, setEditing] = useState<Editing | null>(null);
    const [replying, setReplying] = useState<Replying | null>(null);
    const [sel, setSel] = useState<number | null>(null);
    const startEdit = (m: ChatMessage) => { setReplying(null); setSel(null); setEditing({ id: m.id, body: m.body }); setText(m.body); window.setTimeout(() => input.current?.focus(), 0); };
    const stopEdit = () => { if (editing) setText(''); setEditing(null); setReplying(null); };
    const whoName = (m: ChatMessage) => (m.authorRole === 'admin' || !m.memberId ? t('Админ') : m.memberId === self.memberId && !asAdmin ? t('Сиз') : people.get(m.memberId)?.name ?? t('Мүчө'));
    const startReply = (m: ChatMessage) => { setEditing(null); setSel(null); setReplying({ id: m.id, who: whoName(m), body: m.body }); window.setTimeout(() => input.current?.focus(), 0); };
    const send = async (body = text) => {
        const clean = body.trim();
        if (!clean || sending) return;
        if (editing) {
            if (clean === editing.body) { stopEdit(); return; }
            setSending(true); setError('');
            const id = editing.id;
            setMessages(cur => cur?.map(x => (x.id === id ? { ...x, body: clean, editedAt: new Date().toISOString() } : x)));
            try { await editMessage('house', id, clean); stopEdit(); } catch (e) { setError((e as Error)?.message ?? ''); load(); }
            finally { setSending(false); }
            return;
        }
        // On screen at once; the database a moment later (the reload puts the real one in its place).
        setError('');
        const reply = replying?.id ?? null;
        const temp: ChatMessage = { id: -Date.now(), houseId: self.houseId, memberId: asAdmin ? null : self.memberId, body: clean, createdAt: new Date().toISOString(), editedAt: null, replyTo: reply, authorRole: asAdmin ? 'admin' : null, reactions: [], poll: null };
        outbox.current = [...outbox.current, temp];
        sentAfter.current.set(temp.id, messages?.reduce((a, x) => Math.max(a, x.id), 0) ?? 0);
        setMessages(cur => [...(cur ?? []), temp]);
        setText(''); setReplying(null); stick.current = true; input.current?.focus();
        pending.current++;
        try { await sendMessage(self.houseId, asAdmin ? null : self.memberId, clean, reply); }
        catch (e) {
            outbox.current = outbox.current.filter(x => x.id !== temp.id);
            setMessages(cur => cur?.filter(x => x.id !== temp.id)); setText(clean);
            const msg = (e as Error)?.message ?? ''; setError(asAdmin && /row-level security|violates|null value/i.test(msg) ? t('«Админ» катары жазуу үчүн supabase/admin-chat-2026-11.sql файлын иштетүү керек.') : msg || t('Жөнөтүлгөн жок'));
        }
        finally { pending.current--; if (!pending.current) load(); }
    };
    // One reaction per person: at once on screen, the database a moment later.
    const react = async (m: ChatMessage, emoji: string | null) => {
        if (asAdmin || m.id < 0) return;
        setMessages(cur => cur?.map(x => (x.id === m.id ? { ...x, reactions: [...x.reactions.filter(r => r.who !== self.memberId), ...(emoji ? [{ who: self.memberId, emoji }] : [])] } : x)));
        myReacts.current.set(m.id, { emoji, at: Date.now() });
        pending.current++;
        try { await reactHouse(m.id, self.memberId, emoji); }
        catch (e) { myReacts.current.delete(m.id); setError(t('Реакция сакталган жок: {0}', (e as Error)?.message ?? '')); }
        finally { pending.current--; if (!pending.current) load(); }
    };
    // Polls (house-polls-2026-12.sql): a vote is this person's, shown at once.
    const [polling, setPolling] = useState(false);
    const vote = async (m: ChatMessage, option: number, on: boolean) => {
        if (asAdmin || !m.poll) return;
        const me = self.memberId;
        setMessages(cur => cur?.map(x => {
            if (x.id !== m.id || !x.poll) return x;
            let votes = x.poll.votes.filter(v => !(v.who === me && (v.option === option || (!x.poll!.multi && on))));
            if (on) votes = [...votes, { who: me, option }];
            return { ...x, poll: { ...x.poll, votes } };
        }));
        pending.current++;
        try { await voteHousePoll(m.id, me, option, on); } catch (e) { setError((e as Error)?.message ?? ''); }
        finally { pending.current--; if (!pending.current) load(); }
    };
    const sendAPoll = async (q: string, options: string[], multi: boolean) => {
        setError('');
        try { await sendHousePoll(self.houseId, asAdmin ? null : self.memberId, q, options, multi); setPolling(false); stick.current = true; load(); }
        catch (e) { setError((e as Error)?.message ?? ''); }
    };
    const remove = async (m: ChatMessage) => {
        if (!window.confirm(t('Бул билдирүүнү өчүрөсүзбү?'))) return;
        setMessages(cur => cur?.filter(x => x.id !== m.id));
        try { await deleteMessage(m.id); } catch { load(); }
    };

    // Grow the box with the text, up to a few lines.
    useLayoutEffect(() => {
        const el = input.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    }, [text]);

    // The messages are drawn again only when they (or the selection) change, not on each letter typed.
    const listEls = useMemo(() => (messages && messages.map((m, i) => {
                    const at = new Date(m.createdAt);
                    const prev = messages[i - 1];
                    const newDay = !prev || new Date(prev.createdAt).toDateString() !== at.toDateString();
                    // Messages close together from one person read as one.
                    const byAdmin = m.authorRole === 'admin';
                    const sameRun = !newDay && prev && prev.memberId === m.memberId && (prev.authorRole === 'admin') === byAdmin && at.getTime() - new Date(prev.createdAt).getTime() < 5 * 60000;
                    const mine = asAdmin ? byAdmin : m.memberId === self.memberId && !byAdmin;
                    const who = byAdmin || !m.memberId ? null : people.get(m.memberId);
                    return (
                        <React.Fragment key={m.id}>
                            {newDay && <div className="chat-day"><span>{dayLabel(at)}</span></div>}
                            <div id={`m-${m.id}`} data-sel={sel === m.id || undefined} onClick={() => setSel(s => (s === m.id ? null : m.id))} className={`chat-row ${mine ? 'is-mine' : ''} ${sameRun ? 'is-run' : ''} ${byAdmin ? 'is-admin' : ''}`}>
                                {!mine && <div className="w-9 flex-shrink-0">{!sameRun && (byAdmin ? <AdminSeal /> : <Avatar name={who?.name ?? '?'} role={who?.role ?? 'member'} photoUrl={who?.photoUrl ?? null} size="sm" />)}</div>}
                                <div className="chat-body">
                                    {!mine && !sameRun && (
                                        byAdmin
                                            ? <div className="chat-name is-admin">{t('Админ')}<span className="chat-tag">{t('жамааттын админи')}</span></div>
                                            : <div className="chat-name">{who?.name ?? t('Мүчө')}{m.authorRole === 'leader' && <span className="chat-tag">{t('капитан')}</span>}</div>
                                    )}
                                    {mine && byAdmin && !sameRun && <div className="chat-name is-admin justify-end">{t('Админ')}</div>}
                                    <div className={`chat-bubble${m.poll ? ' is-poll' : ''}`} onDoubleClick={() => { if (!asAdmin && !m.reactions.some(r => r.who === self.memberId && r.emoji === DEFAULT_REACTION)) react(m, DEFAULT_REACTION); }}>
                                        {m.replyTo && (() => { const q = messages.find(x => x.id === m.replyTo); return <Quote who={q ? whoName(q) : null} body={q?.body ?? null} onClick={q ? () => showMessage(q.id) : undefined} />; })()}
                                        {m.poll
                                            ? <PollCard question={m.body} poll={m.poll} me={asAdmin ? null : self.memberId} canClose={mine || canModerate} onVote={(o, on) => vote(m, o, on)} onClose={() => { closeHousePoll(m.id).then(load).catch(e => setError((e as Error)?.message ?? '')); }} />
                                            : <MessageText text={m.body} />}
                                        <span className="chat-stamp"><EditedMark at={m.editedAt} /><span className="tabular">{hm(at)}</span></span>
                                    </div>
                                    <Reactions list={m.reactions} me={asAdmin ? null : self.memberId} disabled={asAdmin} onPick={e => react(m, e)} align={mine ? 'end' : 'start'} />
                                    <div className="chat-meta">
                                        <Acts text={m.body} onReply={() => startReply(m)} onEdit={mine && !m.poll && canEditAt(m.createdAt) ? () => startEdit(m) : undefined} onDelete={mine || canModerate ? () => remove(m) : undefined} />
                                    </div>
                                </div>
                            </div>
                        </React.Fragment>
                    );
                    // eslint-disable-next-line react-hooks/exhaustive-deps
                })), [messages, sel, people, asAdmin, self, canModerate, load]);

    return (
        <AppFrame page="house" title={self.memberId ? t('Үйдүн чаты') : self.houseName} back={back} theme={theme} onToggleTheme={onToggleTheme} ownBar>
            <div ref={list} className="max-w-[42rem] mx-auto pt-2 pb-6">
                <header className="text-center pt-2 pb-1">
                    <Mark size={30} className="mx-auto" style={{ color: 'var(--gold)' }} />
                    <div className="eyebrow mt-2" style={{ color: 'var(--gold)' }}>{t('Үйдүн чаты')}</div>
                    <h1 className="font-display text-[1.65rem] sm:text-[2rem] leading-tight mt-0.5" style={{ color: 'var(--text-primary)' }}>{self.houseName}</h1>
                    <p className="text-[0.8rem] mt-1" style={{ color: 'var(--text-muted)' }}>{asAdmin ? t('Бул жерде «Админ» болуп жазасыз. Билдирүүлөрдү өчүрө аласыз.') : t('Үйдүн адамдары, капитан жана админ гана көрөт.')}</p>
                    <div className="mt-2"><NotifyToggle /></div>
                </header>
                <GoalBanner houseId={self.houseId} week={week} canEdit={canModerate} />

                {messages === undefined && <Waiting />}
                {messages === null && (
                    <p className="mt-8 px-4 py-3 text-[0.9rem]" style={{ borderLeft: '2px solid var(--gold)', color: 'var(--text-secondary)' }}>{t('Үйдүн чаты азырынча ачыла элек. Админ supabase/house-chat-2026-11.sql файлын иштетиши керек.')}</p>
                )}
                {messages && messages.length === 0 && (
                    <div className="text-center pt-10">
                        <p className="font-display text-[1.4rem]" style={{ color: 'var(--text-primary)' }}>{t('Биринчи билдирүү сизден болсун')}</p>
                        <div className="flex flex-wrap justify-center gap-2 mt-5">
                            {STARTERS.map((s, i) => <button key={i} onClick={() => send(s())} className="px-3 py-2 text-[0.88rem] transition-colors hover:text-[var(--gold)]" style={{ border: '1px solid var(--border-strong)', color: 'var(--text-secondary)' }}>{s()}</button>)}
                        </div>
                    </div>
                )}

                {messages && messages.length >= limit && <div className="text-center"><button className="chat-earlier" onClick={() => { stick.current = false; setLimit(l => l + 100); }}>{t('Мурунку билдирүүлөр')}</button></div>}
                {listEls}
            </div>

            {/* Writing, at the bottom within thumb reach. */}
            {messages !== null && (
                <div className="fixed left-0 right-0 bottom-0 z-30 page-gutter" style={{ paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))', paddingTop: '0.6rem', backgroundColor: 'color-mix(in oklab, var(--page-plane) 94%, transparent)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: '1px solid var(--border)' }}>
                    {away && (
                        <button onClick={toNewest} aria-label={t('Акыркы билдирүүлөргө')} className="absolute right-4 sm:right-8 -top-14 h-10 min-w-10 px-3 inline-flex items-center justify-center gap-1.5 rounded-full pop-in"
                            style={{ backgroundColor: 'var(--page-plane)', border: `1px solid ${fresh ? 'var(--gold)' : 'var(--border-strong)'}`, color: fresh ? 'var(--gold)' : 'var(--text-secondary)', boxShadow: '0 6px 18px -10px rgba(0,0,0,0.35)' }}>
                            {fresh > 0 && <span className="text-[0.8rem] tabular">{t('{0} жаңы', fresh)}</span>}
                            <ArrowDown className="w-4 h-4" />
                        </button>
                    )}
                    {error && <p className="max-w-[42rem] mx-auto text-[0.82rem] mb-2" style={{ color: 'var(--danger)' }}>{error}</p>}
                    {!polling && <><TapHint /><ComposerBar editing={editing} replying={replying} onCancel={stopEdit} /></>}
                    {polling ? <PollForm onSend={sendAPoll} onCancel={() => setPolling(false)} /> : (
                    <form className="chat-compose max-w-[42rem] mx-auto flex items-end gap-2" onSubmit={e => { e.preventDefault(); send(); }}>
                        {housePollsReady() && !editing && <button type="button" onClick={() => { setReplying(null); setPolling(true); }} aria-label={t('Сурамжылоо')} title={t('Сурамжылоо')} className="w-11 h-12 inline-flex items-center justify-center flex-shrink-0 transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }}><ChartNoAxesColumn className="w-5 h-5" /></button>}
                        <EmojiButton onPick={e => setText(x => insertAt(input.current, x, e))} />
                        <textarea
                            ref={input} rows={1} value={text} maxLength={2000}
                            onChange={e => setText(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Escape' && (editing || replying)) stopEdit(); if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); send(); } }}
                            placeholder={asAdmin ? t('Админ катары жазуу…') : t('{0} үйүнө жазуу…', self.houseName)} aria-label={t('Билдирүү')}
                            className="login-field flex-1 min-w-0 resize-none px-3.5 py-3 text-base leading-snug"
                            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                        />
                        <button type="submit" disabled={!text.trim() || sending} aria-label={editing ? t('Сактоо') : t('Жөнөтүү')} className="w-12 h-12 rounded-full inline-flex items-center justify-center flex-shrink-0 transition-opacity disabled:opacity-35" style={{ backgroundColor: 'var(--gold)', color: 'var(--page-plane)' }}>
                            {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : editing ? <Check className="w-5 h-5" /> : <ArrowUp className="w-5 h-5" />}
                        </button>
                    </form>
                    )}
                </div>
            )}
        </AppFrame>
    );
};
