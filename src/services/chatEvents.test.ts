import { describe, expect, it } from 'vitest';
import { dmEventsTouch, planChatEvents } from './chatEvents';
import type { LiveEvent } from './live';

const T = { messages: 'm', reactions: 'r', votes: 'v', who: 'who' };
type M = { id: number; body: string; reactions: Array<{ who: string; emoji: string }> };
const toMsg = (r: Record<string, unknown>): M | null => (typeof r.id === 'number' ? { id: r.id, body: String(r.body), reactions: [] } : null);
const ev = (table: string, eventType: LiveEvent['eventType'], n: Record<string, unknown> = {}, o: Record<string, unknown> = {}): LiveEvent => ({ table, eventType, new: n, old: o });
const list: M[] = [{ id: 1, body: 'a', reactions: [] }, { id: 2, body: 'b', reactions: [{ who: 'x', emoji: '🤲' }] }];
const shown = new Set([1, 2]);

describe('planChatEvents', () => {
    it('reloads when nothing is known (a wake, a reconnect)', () => {
        expect(planChatEvents([], T, shown, toMsg).reload).toBe(true);
    });
    it('puts a new message on screen without a request, once', () => {
        const p = planChatEvents([ev('m', 'INSERT', { id: 3, body: 'c' }), ev('m', 'INSERT', { id: 3, body: 'c' })], T, shown, toMsg);
        expect(p.reload).toBe(false);
        expect(p.apply(list).map(m => m.id)).toEqual([1, 2, 3]);
        expect(p.apply(p.apply(list)).map(m => m.id)).toEqual([1, 2, 3]);
    });
    it('ignores reactions and votes on messages not on screen', () => {
        const p = planChatEvents([ev('r', 'INSERT', { message_id: 99, who: 'y' }), ev('v', 'INSERT', { message_id: 99 })], T, shown, toMsg);
        expect(p.reload).toBe(false);
        expect(p.apply(list)).toEqual(list);
    });
    it('applies a reaction set and taken back', () => {
        const p = planChatEvents([ev('r', 'DELETE', {}, { message_id: 2, who: 'x' }), ev('r', 'INSERT', { message_id: 1, who: 'y', emoji: '❤️' })], T, shown, toMsg);
        expect(p.reload).toBe(false);
        const out = p.apply(list);
        expect(out[0].reactions).toEqual([{ who: 'y', emoji: '❤️' }]);
        expect(out[1].reactions).toEqual([]);
    });
    it('reloads for an edit, a deletion, or a vote on a shown message', () => {
        expect(planChatEvents([ev('m', 'UPDATE', { id: 1 })], T, shown, toMsg).reload).toBe(true);
        expect(planChatEvents([ev('m', 'DELETE', {}, { id: 1 })], T, shown, toMsg).reload).toBe(true);
        expect(planChatEvents([ev('v', 'INSERT', { message_id: 1 })], T, shown, toMsg).reload).toBe(true);
    });
});

describe('dmEventsTouch', () => {
    const e = (n: Record<string, unknown>, type: LiveEvent['eventType'] = 'INSERT'): LiveEvent => ({ table: 'direct_messages', eventType: type, new: type === 'DELETE' ? {} : n, old: type === 'DELETE' ? n : {} });
    it('a letter with someone else does not concern this conversation', () => {
        expect(dmEventsTouch([e({ sender: 'me', recipient: 'other' })], 'peer')).toBe(false);
    });
    it('a letter from or to the peer does, and so may a deletion (id only) or a wake', () => {
        expect(dmEventsTouch([e({ sender: 'peer', recipient: 'me' })], 'peer')).toBe(true);
        expect(dmEventsTouch([e({ id: 4 }, 'DELETE')], 'peer')).toBe(true);
        expect(dmEventsTouch([], 'peer')).toBe(true);
    });
});
