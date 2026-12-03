// How far each conversation has been read: house chats ("house:<id>") and the
// jamaat's rooms ("room:<id>"). Kept on this device and, with an account, in
// the person's prefs (user_store), so a message read on the phone is read on
// the laptop too, and a notification for it is not shown again.
//
// A mark is the newest read message's own server time, kept exactly as the
// server wrote it (with microseconds): the unread count asks the database for
// messages created after it, so a rounded mark would count the last read
// message as new again.
import { localChanged } from './localEvent';

const PREFS = 'tdjamaat-prefs-v1';
// The marks this device kept before they followed the account.
const OLD = { house: 'tdjamaat-chat-seen-v1', room: 'tdjamaat-room-seen-v1' } as const;
export const SEEN_EVENT = 'tdjamaat-chat-seen';

type Marks = Record<string, string>;
const json = (k: string): Record<string, unknown> => { try { const v = JSON.parse(localStorage.getItem(k) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };

/** A server time as milliseconds; microseconds and any offset are fine. */
export const timeOf = (s: string | null | undefined): number => {
    if (!s) return NaN;
    const t = Date.parse(s);
    if (!Number.isNaN(t)) return t;
    // Some browsers do not read more than three digits of a second.
    return Date.parse(s.replace(/(\.\d{3})\d+/, '$1'));
};
/** The later of two marks (by time, not by spelling). */
export const laterMark = (a: string | null | undefined, b: string | null | undefined): string | null => {
    if (!a) return b ?? null;
    if (!b) return a;
    const ta = timeOf(a), tb = timeOf(b);
    if (Number.isNaN(ta)) return b;
    if (Number.isNaN(tb)) return a;
    if (ta !== tb) return ta > tb ? a : b;
    return a.length >= b.length ? a : b; // the same millisecond: the finer spelling
};

/** Two sets of marks joined: each conversation read as far as either says. */
export const mergeMarks = (x: unknown, y: unknown): Marks => {
    const out: Marks = {};
    for (const src of [x, y]) {
        if (!src || typeof src !== 'object') continue;
        for (const [k, v] of Object.entries(src as Record<string, unknown>)) if (typeof v === 'string') out[k] = laterMark(out[k], v) ?? v;
    }
    return out;
};

const all = (): Marks => {
    const p = json(PREFS);
    const old = Object.fromEntries([
        ...Object.entries(json(OLD.house)).map(([k, v]) => [`house:${k}`, v]),
        ...Object.entries(json(OLD.room)).map(([k, v]) => [`room:${k}`, v])
    ]);
    return mergeMarks(old, p.seen);
};

export const seenMark = (key: string): string | null => all()[key] ?? null;

/** Read up to `at` (the newest message's server time). Never moves back. */
export const markRead = (key: string, at: string | null | undefined) => {
    if (!at || Number.isNaN(timeOf(at))) return;
    const marks = all();
    const next = laterMark(marks[key], at);
    if (next === marks[key]) return;
    const p = json(PREFS);
    try { localStorage.setItem(PREFS, JSON.stringify({ ...p, seen: { ...marks, [key]: next } })); } catch { /* not critical */ }
    localChanged();
    window.dispatchEvent(new Event(SEEN_EVENT));
};

/** Is a message from `at` already read in that conversation? */
export const isRead = (key: string, at: string | null | undefined): boolean => {
    const m = seenMark(key);
    if (!m || !at) return false;
    return timeOf(at) <= timeOf(m);
};
