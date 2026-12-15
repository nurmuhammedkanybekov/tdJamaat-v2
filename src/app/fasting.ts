// The calendar's own things, kept on this device (and, with a personal
// account, saved with it: cloud key 'calendar'): the fasts, the day plans
// (tasks, once or repeating) and a note for any day.
//
// Every entry carries the time it was last changed (`at`), and a removed one
// stays as a marker, so two devices agree: the later change wins, and a fast
// or a task taken away on the phone does not come back from the saved copy.
import { dayKey } from '../utils/zikr';
import { localChanged } from '../utils/localEvent';

import type { CalendarStore, Doc, FastKind, FastState, Repeat, Task, TaskTag, When, Fast } from '../utils/calendarStore';
import { emptyCalendar, normalizeCalendar } from '../utils/calendarStore';
export type { CalendarStore, Doc, DocColor, DocKind, Paper, FastKind, FastState, Repeat, Task, TaskTag, When, Fast, Note } from '../utils/calendarStore';
export { emptyCalendar, normalizeCalendar, mergeCalendarStores } from '../utils/calendarStore';

const KEY = 'tdjamaat-calendar-v1';
// The store is read by many parts of the app at every change (the notes as
// they are typed, the calendar, My Day); it is parsed once per saved text and
// shared, never again while the text is the same. The stores are never
// changed in place, only replaced, so the one parsed copy is safe to share.
let cached: { raw: string | null; s: CalendarStore } | null = null;
export const loadCalendar = (): CalendarStore => {
    let raw: string | null;
    try { raw = localStorage.getItem(KEY); } catch { return emptyCalendar(); }
    if (cached && cached.raw === raw) return cached.s;
    let s: CalendarStore;
    try { s = normalizeCalendar(JSON.parse(raw ?? 'null')); } catch { s = emptyCalendar(); }
    cached = { raw, s };
    return s;
};

export const saveCalendar = (s: CalendarStore) => {
    try { const raw = JSON.stringify(s); localStorage.setItem(KEY, raw); cached = { raw, s }; } catch { /* storage blocked */ }
    localChanged();
    try { window.dispatchEvent(new Event('tdjamaat-calendar')); } catch { /* not in a browser */ }
};

/* ── fasts ─────────────────────────────────────────────────────────────── */

export const fastOn = (s: CalendarStore, day: Date): Fast | null => {
    const f = s.fasts[dayKey(day)];
    return f && f.s !== 'off' ? f : null;
};
export const setFast = (s: CalendarStore, day: Date, k: FastKind, state: FastState): CalendarStore =>
    ({ ...s, fasts: { ...s.fasts, [dayKey(day)]: { k, s: state, at: Date.now() } } });

/** A Ramadan day in this state is owed (made up later). */
export const OWED_STATES: FastState[] = ['missed', 'excused', 'broken'];

/** Make-up fasts: owed from earlier years, plus Ramadan days not fasted, less those made up. */
export const qazaLedger = (s: CalendarStore) => {
    const all = Object.values(s.fasts);
    const missed = all.filter(f => f.k === 'ramadan' && OWED_STATES.includes(f.s)).length;
    const madeUp = all.filter(f => f.k === 'qaza' && f.s === 'kept').length;
    const owed = s.qazaOwed + missed;
    return { earlier: s.qazaOwed, missed, madeUp, owed, left: Math.max(0, owed - madeUp) };
};

/* ── notes ─────────────────────────────────────────────────────────────── */

export const noteOn = (s: CalendarStore, day: Date) => s.notes[dayKey(day)]?.v ?? '';
export const setNote = (s: CalendarStore, day: Date, text: string): CalendarStore => {
    const v = text.slice(0, 2000);
    if ((s.notes[dayKey(day)]?.v ?? '') === v) return s;
    return { ...s, notes: { ...s.notes, [dayKey(day)]: { v, at: Date.now() } } };
};

/* ── tasks ─────────────────────────────────────────────────────────────── */

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const parse = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };

/** Does the task fall on this day? */
export const occursOn = (task: Task, key: string): boolean => {
    if (task.gone || key < task.day || (task.until && key > task.until)) return false;
    if (task.repeat === 'none') return key === task.day;
    if (task.repeat === 'daily') return true;
    const a = parse(task.day), b = parse(key);
    if (task.repeat === 'weekly') return a.getDay() === b.getDay();
    // monthly: the same date; on a shorter month, its last day
    const last = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
    return b.getDate() === Math.min(a.getDate(), last);
};

// Prayers in their order through the day; clock times sort among them.
const WHEN_RANK: Record<string, number> = { fajr: 5 * 60, dhuhr: 13 * 60, asr: 16 * 60 + 30, maghrib: 18 * 60 + 30, isha: 20 * 60 };
const rank = (w: When) => (!w ? 24 * 60 : w in WHEN_RANK ? WHEN_RANK[w] : (() => { const [h, m] = w.split(':').map(Number); return h * 60 + m; })());

export const tasksOn = (s: CalendarStore, day: Date): Task[] => {
    const key = dayKey(day);
    return Object.values(s.tasks).filter(t => occursOn(t, key)).sort((a, b) => rank(a.when) - rank(b.when) || a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
};
export const isDone = (task: Task, day: Date) => task.done.includes(dayKey(day));

/** One-off tasks of earlier days left undone (the oldest first). */
export const leftOver = (s: CalendarStore, today: Date): Task[] => {
    const key = dayKey(today);
    return Object.values(s.tasks).filter(t => !t.gone && t.repeat === 'none' && t.day < key && !t.done.includes(t.day)).sort((a, b) => a.day.localeCompare(b.day));
};

/** Planned fasts of earlier days, not yet marked kept or missed. */
export const unconfirmedFasts = (s: CalendarStore, today: Date) => {
    const key = dayKey(today);
    return Object.entries(s.fasts).filter(([d, f]) => f.s === 'plan' && d < key).map(([d, f]) => ({ day: parse(d), fast: f })).sort((a, b) => a.day.getTime() - b.day.getTime());
};

const put = (s: CalendarStore, task: Task): CalendarStore => ({ ...s, tasks: { ...s.tasks, [task.id]: { ...task, at: Date.now() } } });

export const addTask = (s: CalendarStore, day: Date, text: string, when: When = '', repeat: Repeat = 'none', extra: Partial<Pick<Task, 'prio' | 'tag' | 'memo'>> = {}): CalendarStore => {
    const v = text.trim().slice(0, 300);
    if (!v) return s;
    return put(s, { id: newId(), text: v, day: dayKey(day), when, repeat, until: '', done: [], at: 0, ...extra });
};
export const editTask = (s: CalendarStore, id: string, change: Partial<Pick<Task, 'text' | 'when' | 'repeat' | 'prio' | 'tag' | 'memo'>>): CalendarStore => {
    const task = s.tasks[id];
    if (!task) return s;
    const next = { ...task, ...change };
    if (change.text !== undefined) { next.text = change.text.trim().slice(0, 300); if (!next.text) return removeTask(s, id, parse(task.day)); }
    return put(s, next);
};
export const toggleTask = (s: CalendarStore, id: string, day: Date): CalendarStore => {
    const task = s.tasks[id];
    if (!task) return s;
    const key = dayKey(day);
    const done = task.done.includes(key) ? task.done.filter(d => d !== key) : [...task.done, key].sort();
    return put(s, { ...task, done });
};
/** A one-off task to another day (the left-over ones to today). */
export const moveTask = (s: CalendarStore, id: string, to: Date): CalendarStore => {
    const task = s.tasks[id];
    if (!task || task.repeat !== 'none') return s;
    return put(s, { ...task, day: dayKey(to), done: [] });
};
/** A one-off task goes; a repeating one stops from this day on (the days before keep their ticks). */
export const removeTask = (s: CalendarStore, id: string, from: Date): CalendarStore => {
    const task = s.tasks[id];
    if (!task) return s;
    const key = dayKey(from);
    if (task.repeat === 'none' || key <= task.day) return put(s, { ...task, gone: true });
    const prev = new Date(from); prev.setDate(prev.getDate() - 1);
    return put(s, { ...task, until: dayKey(prev) });
};

/* ── the notes book ───────────────────────────────────────────────────── */

/** A doc that is neither removed nor in the trash. */
export const alive = (d: Doc | undefined): d is Doc => !!d && !d.gone && !d.trashed;
export const docsOf = (s: CalendarStore) => Object.values(s.docs).filter(alive);
export const newDoc = (s: CalendarStore, init: Partial<Pick<Doc, 'title' | 'body' | 'color' | 'tags' | 'kind' | 'parent' | 'icon' | 'paper'>> = {}): { store: CalendarStore; id: string } => {
    const id = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();
    const doc: Doc = {
        id, title: init.title ?? '', body: init.body ?? '', color: init.color ?? 'plain', pinned: false, tags: init.tags ?? [], created: now, at: now,
        ...(init.kind && init.kind !== 'page' ? { kind: init.kind } : {}),
        ...(init.parent ? { parent: init.parent } : {}),
        ...(init.icon ? { icon: init.icon } : {}),
        ...(init.paper ? { paper: init.paper } : {})
    };
    // Among neighbours arranged by hand, a new note goes first.
    const placed = docsOf(s).filter(d => (d.parent ?? null) === (init.parent ?? null) && d.order !== undefined).map(d => d.order!);
    if (placed.length) doc.order = Math.min(...placed) - 1;
    return { store: { ...s, docs: { ...s.docs, [id]: doc } }, id };
};
export const editDoc = (s: CalendarStore, id: string, change: Partial<Pick<Doc, 'title' | 'body' | 'color' | 'pinned' | 'tags' | 'parent' | 'icon' | 'paper'>>): CalendarStore => {
    const d = s.docs[id];
    if (!d) return s;
    return { ...s, docs: { ...s.docs, [id]: { ...d, ...change, at: Date.now() } } };
};
/** Removed, but kept as a marker so another device's copy does not bring it back.
 *  A folder or page takes everything inside it along. */
export const removeDoc = (s: CalendarStore, id: string): CalendarStore => {
    if (!s.docs[id]) return s;
    const gone = new Set([id, ...descendantsOf(s, id, true)]);
    const now = Date.now();
    const docs = { ...s.docs };
    for (const k of gone) { const d = docs[k]; if (d) docs[k] = { ...d, title: '', body: '', tags: [], gone: true, at: now }; }
    return { ...s, docs };
};
/* ── the trash: a removed note can be brought back for thirty days ── */
export const TRASH_DAYS = 30;
/** To the trash, with everything inside it (all at the same moment, so they come back together). */
export const trashDoc = (s: CalendarStore, id: string, now = Date.now()): CalendarStore => {
    if (!alive(s.docs[id])) return s;
    const docs = { ...s.docs };
    for (const k of [id, ...descendantsOf(s, id)]) docs[k] = { ...docs[k], trashed: now, at: now };
    return { ...s, docs };
};
/** Back from the trash with what went with it; to the top if its folder is gone. */
export const restoreDoc = (s: CalendarStore, id: string, now = Date.now()): CalendarStore => {
    const d = s.docs[id];
    if (!d || d.gone || !d.trashed) return s;
    const when = d.trashed;
    const docs = { ...s.docs };
    for (const k of [id, ...descendantsOf(s, id, true)]) {
        const x = docs[k];
        if (x.trashed !== when) continue;
        const { trashed: _t, ...rest } = x; void _t;
        docs[k] = { ...rest, at: now };
    }
    if (d.parent && !alive(docs[d.parent])) { const { parent: _p, order: _o, ...rest } = docs[id]; void _p; void _o; docs[id] = rest; }
    return { ...s, docs };
};
/** What is in the trash, as it was thrown: the outermost of each, the latest first. */
export const trashOf = (s: CalendarStore): Doc[] => Object.values(s.docs)
    .filter(d => !d.gone && d.trashed && !(d.parent && s.docs[d.parent]?.trashed === d.trashed))
    .sort((a, b) => (b.trashed ?? 0) - (a.trashed ?? 0));
/** Emptied for good: what has been in the trash longer than thirty days (or all of it). */
export const emptyTrash = (s: CalendarStore, all = false, now = Date.now()): { store: CalendarStore; ids: string[] } => {
    const ids = Object.values(s.docs).filter(d => !d.gone && d.trashed && (all || now - d.trashed > TRASH_DAYS * 86400000)).map(d => d.id);
    if (!ids.length) return { store: s, ids };
    const docs = { ...s.docs };
    for (const k of ids) docs[k] = { ...docs[k], title: '', body: '', tags: [], gone: true, at: now, trashed: undefined };
    return { store: { ...s, docs }, ids };
};
/** What lives directly inside a folder or page (none: the top): first in the
 *  order the person arranged by hand, then the rest: folders first, the newest first. */
export const childrenOf = (s: CalendarStore, parent: string | null) => docsOf(s)
    .filter(d => (parent ? d.parent === parent : !d.parent || !alive(s.docs[d.parent])))
    .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || Number(b.kind === 'folder') - Number(a.kind === 'folder') || Number(b.pinned) - Number(a.pinned) || b.created - a.created || a.id.localeCompare(b.id));
/** Put a doc into a folder or page (or the top) at a place among what is
 *  already there; its neighbours are numbered again so the order holds on
 *  every device. Never into itself or what is inside it. */
export const placeDoc = (s: CalendarStore, id: string, parent: string | null, index: number): CalendarStore => {
    const d = s.docs[id];
    if (!d || (parent && (parent === id || descendantsOf(s, id).includes(parent)))) return s;
    const moved = moveDoc(s, id, parent);
    const row = childrenOf(moved, parent).filter(x => x.id !== id);
    row.splice(Math.max(0, Math.min(row.length, index)), 0, moved.docs[id]);
    const now = Date.now();
    const docs = { ...moved.docs };
    row.forEach((x, i) => { if (x.order !== i || x.id === id) docs[x.id] = { ...docs[x.id], order: i, at: now }; });
    return { ...moved, docs };
};
/** Everything inside, at any depth. */
export const descendantsOf = (s: CalendarStore, id: string, withTrash = false): string[] => {
    const out: string[] = [];
    const walk = (p: string) => { for (const d of Object.values(s.docs)) if (d.parent === p && !d.gone && (withTrash || !d.trashed) && !out.includes(d.id)) { out.push(d.id); walk(d.id); } };
    walk(id);
    return out;
};
/** The way from the top to a doc: its folders and pages, outermost first. */
export const pathOf = (s: CalendarStore, id: string): Doc[] => {
    const out: Doc[] = [];
    let cur = s.docs[id]?.parent;
    const seen = new Set<string>();
    while (cur && alive(s.docs[cur]) && !seen.has(cur)) { seen.add(cur); out.unshift(s.docs[cur]); cur = s.docs[cur].parent; }
    return out;
};
/** Move a doc into a folder or page (or to the top); never into itself or what is inside it. */
export const moveDoc = (s: CalendarStore, id: string, parent: string | null): CalendarStore => {
    if (parent && (parent === id || descendantsOf(s, id).includes(parent))) return s;
    const d = s.docs[id];
    if (!d) return s;
    const { parent: _old, order: _o, ...rest } = d; void _old; void _o;
    if ((d.parent ?? null) === parent) return { ...s, docs: { ...s.docs, [id]: { ...d, at: Date.now() } } };
    return { ...s, docs: { ...s.docs, [id]: { ...rest, ...(parent ? { parent } : {}), at: Date.now() } } };
};
/** A checklist line: "[ ] text" / "[x] text". */
// A checkbox line, also inside a nested list (two spaces a level).
export const CHECK = /^(?: {2})*\[( |x)\] ?(.*)$/i;
export const docChecks = (body: string) => {
    const lines = body.split('\n').map(l => CHECK.exec(l)).filter(Boolean) as RegExpExecArray[];
    return { all: lines.length, done: lines.filter(m => m[1].toLowerCase() === 'x').length };
};
export const toggleCheckLine = (body: string, index: number) => body.split('\n').map((l, i) => {
    if (i !== index) return l;
    const m = CHECK.exec(l);
    const pad = /^ */.exec(l)![0];
    return m ? `${pad}[${m[1] === ' ' ? 'x' : ' '}] ${m[2]}` : l;
}).join('\n');

/* ── quick add: what a typed line means ───────────────────────────────── */

const PRAYER_WORDS: Array<[RegExp, When]> = [
    [/(?<!\p{L})(багымдат\S*|таң\S*|фаджр\S*|fajr|фаджр)/iu, 'fajr'],
    [/(?<!\p{L})(бешим\S*|зухр\S*|dhuhr|зухр)/iu, 'dhuhr'],
    [/(?<!\p{L})(аср\S*|асыр\S*|asr)/iu, 'asr'],
    [/(?<!\p{L})(шам\S*|магриб\S*|maghrib|ифтар\S*)/iu, 'maghrib'],
    [/(?<!\p{L})(куптан\S*|иша\S*|isha)/iu, 'isha']
];
const TAG_WORDS: Array<[RegExp, TaskTag]> = [
    [/#(ибадат|ibadah|ибадат)/iu, 'ibadah'], [/#(үй-?бүлө|family|семья|үй)/iu, 'family'], [/#(иш|work|работа)/iu, 'work'],
    [/#(окуу|study|учеба|учёба)/iu, 'study'], [/#(ден-?соолук|спорт|health|здоровье)/iu, 'health'], [/#(башка|other)/iu, 'other']
];
/** "Куран 20 бет бешимден кийин !" → the text, the prayer (or "14:30"),
 *  important or not, the kind (#иш), and "ар күнү" / "ар жума" repeats.
 *  The prayer word stays in the text (it reads naturally); a clock time and
 *  the marks are taken out. */
export const parseQuickTask = (raw: string): { text: string; when: When; repeat: Repeat; prio: number; tag?: TaskTag } => {
    let text = ` ${raw} `;
    let when: When = '';
    const clockM = /(?:саат\s*)?(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)\b/u.exec(text);
    if (clockM) { when = `${clockM[1].padStart(2, '0')}:${clockM[2]}` as When; text = text.replace(clockM[0], ' '); }
    else for (const [re, w] of PRAYER_WORDS) {
        const m = re.exec(text);
        if (!m) continue;
        when = w;
        // "бешимден кийин" / "after dhuhr" / "после зухра": the time says it now, the text need not.
        const before = text.slice(0, m.index), after = text.slice(m.index + m[0].length);
        const tail = /^\s+(кийин|after|после)(?!\p{L})/iu.exec(after);
        const head = /(?<!\p{L})(after|после)\s+$/iu.exec(before);
        if (tail) text = `${before} ${after.slice(tail[0].length)}`;
        else if (head) text = `${before.slice(0, head.index)} ${after}`;
        break;
    }
    let repeat: Repeat = 'none';
    if (/(?<!\p{L})(ар\s+күн\S*|күн\s+сайын|every\s+day|каждый\s+день)/iu.test(text)) { repeat = 'daily'; text = text.replace(/(?<!\p{L})(ар\s+күн\S*|күн\s+сайын|every\s+day|каждый\s+день)/iu, ' '); }
    else if (/(?<!\p{L})(ар\s+жума\S*|жума\s+сайын|every\s+week|каждую\s+неделю)/iu.test(text)) { repeat = 'weekly'; text = text.replace(/(?<!\p{L})(ар\s+жума\S*|жума\s+сайын|every\s+week|каждую\s+неделю)/iu, ' '); }
    let prio = 0;
    if (/(^|\s)!+(?=\s|$)/u.test(text)) { prio = 1; text = text.replace(/(^|\s)!+(?=\s|$)/gu, ' '); }
    let tag: TaskTag | undefined;
    for (const [re, k] of TAG_WORDS) if (re.test(text)) { tag = k; text = text.replace(re, ' '); break; }
    return { text: text.replace(/\s+/g, ' ').trim(), when, repeat, prio, ...(tag ? { tag } : {}) };
};
