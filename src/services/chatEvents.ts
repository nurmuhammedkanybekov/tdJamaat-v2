// What a chat screen does with a burst of live events. Most events need no
// request at all: a new message comes with its row, a reaction with who and
// what, and an event for a message not on screen (another house, an old
// message) changes nothing here. Everything else (an edit, a deletion, a
// vote, a reconnect) still reloads, so nothing is missed.
import type { LiveEvent } from './live';
import type { Reaction } from './reactions';

interface Tables { messages: string; reactions: string; votes: string; who: string }
interface Msg { id: number; reactions: Reaction[] }

export interface ChatPlan<M> { reload: boolean; apply: (list: M[]) => M[] }

export const planChatEvents = <M extends Msg>(events: LiveEvent[], tables: Tables, shown: ReadonlySet<number>, toMsg: (row: Record<string, unknown>) => M | null): ChatPlan<M> => {
    const keep = (list: M[]) => list;
    if (!events.length) return { reload: true, apply: keep };
    const added: M[] = [];
    const reacts: Array<{ id: number; who: string; emoji: string | null }> = [];
    let reload = false;
    for (const e of events) {
        if (e.table === tables.messages) {
            const m = e.eventType === 'INSERT' ? toMsg(e.new) : null;
            if (m && Number.isFinite(m.id)) { if (!added.some(x => x.id === m.id)) added.push(m); } else reload = true;
            continue;
        }
        const id = Number(e.new.message_id ?? e.old.message_id);
        if (e.table !== tables.reactions && e.table !== tables.votes) { reload = true; continue; }
        if (!Number.isFinite(id)) { reload = true; continue; }
        if (!shown.has(id) && !added.some(m => m.id === id)) continue;
        if (e.table === tables.votes) { reload = true; continue; }
        const row = e.eventType === 'DELETE' ? e.old : e.new;
        const who = row[tables.who];
        if (typeof who !== 'string' && typeof who !== 'number') { reload = true; continue; }
        reacts.push({ id, who: String(who), emoji: e.eventType === 'DELETE' ? null : typeof e.new.emoji === 'string' && e.new.emoji ? e.new.emoji : '🤲' });
    }
    return {
        reload,
        apply: list => {
            let out = list;
            if (added.length) {
                const have = new Set(out.map(m => m.id));
                const fresh = added.filter(m => !have.has(m.id));
                if (fresh.length) out = [...out, ...fresh].sort((a, b) => a.id - b.id);
            }
            for (const r of reacts) {
                out = out.map(m => (m.id !== r.id ? m : { ...m, reactions: [...m.reactions.filter(x => x.who !== r.who), ...(r.emoji ? [{ who: r.who, emoji: r.emoji }] : [])] }));
            }
            return out;
        }
    };
};

/** Whether a burst of letter events can concern the conversation with `peer`
 *  (a deletion carries only its id, so it might). */
export const dmEventsTouch = (events: LiveEvent[], peer: string) =>
    !events.length || events.some(e => {
        const r = e.eventType === 'DELETE' ? e.old : e.new;
        return typeof r.sender !== 'string' || r.sender === peer || r.recipient === peer;
    });
