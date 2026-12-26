import { dayKey } from '../utils/zikr';
import { hijriOf, noFast, shift, sunnahFast } from '../utils/islamicCalendar';
import { localChanged } from '../utils/localEvent';

import type { CalendarStore, Doc, FastKind, FastState, Repeat, Task, TaskTag, When, Fast } from '../utils/calendarStore';
import { emptyCalendar, normalizeCalendar } from '../utils/calendarStore';
export type { CalendarStore, Doc, DocColor, DocKind, Paper, FastKind, FastState, Repeat, Task, TaskTag, When, Fast, Note } from '../utils/calendarStore';
export { emptyCalendar, normalizeCalendar, mergeCalendarStores } from '../utils/calendarStore';

const KEY = 'tdjamaat-calendar-v1';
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
    try { const raw = JSON.stringify(s); localStorage.setItem(KEY, raw); cached = { raw, s }; }
    catch { try { window.dispatchEvent(new Event('tdjamaat-no-room')); } catch {} return; }
    localChanged();
    try { window.dispatchEvent(new Event('tdjamaat-calendar')); } catch {}
};

export const fastOn = (s: CalendarStore, day: Date): Fast | null => {
    const f = s.fasts[dayKey(day)];
    return f && f.s !== 'off' ? f : null;
};
export const setFast = (s: CalendarStore, day: Date, k: FastKind, state: FastState): CalendarStore =>
    ({ ...s, fasts: { ...s.fasts, [dayKey(day)]: { k, s: state, at: Date.now() } } });

export const OWED_STATES: FastState[] = ['missed', 'excused', 'broken'];

export const qazaLedger = (s: CalendarStore) => {
    const all = Object.values(s.fasts);
    const missed = all.filter(f => f.k === 'ramadan' && OWED_STATES.includes(f.s)).length;
    // a voluntary fast that was begun and then broken is made up too (Hanafi school)
    const broken = all.filter(f => (f.k === 'nafl' || f.k === 'sunnah') && f.s === 'broken').length;
    const madeUp = all.filter(f => f.k === 'qaza' && f.s === 'kept').length;
    const owed = s.qazaOwed + missed + broken;
    return { earlier: s.qazaOwed, missed, broken, madeUp, owed, left: Math.max(0, owed - madeUp) };
};

/** The next state of a day when it is tapped. A day that has come is marked as kept, a day ahead as planned. */
export const tapDay = (s: CalendarStore, day: Date, today: Date, qaza: boolean): CalendarStore => {
    const h = hijriOf(day, s.offset), f = fastOn(s, day), key = dayKey(day), now = dayKey(today);
    if (noFast(h)) return f ? setFast(s, day, f.k, 'off') : s;
    const kind: FastKind = h?.month === 9 ? 'ramadan' : qaza ? 'qaza' : sunnahFast(day, h) ? 'sunnah' : 'nafl';
    const begin: FastState = key < now ? 'kept' : 'plan';
    if (!f) return setFast(s, day, kind, begin);
    if (kind !== 'ramadan' && qaza && f.k !== 'qaza') return setFast(s, day, 'qaza', f.s === 'kept' ? 'kept' : begin);
    if (key > now) return setFast(s, day, f.k, 'off');
    if (f.s === 'plan') return setFast(s, day, f.k, 'kept');
    if (f.k === 'ramadan' && f.s !== 'excused') return setFast(s, day, f.k, f.s === 'kept' ? 'missed' : 'excused');
    return setFast(s, day, f.k, 'off');
};
export const plannedQaza = (s: CalendarStore, today: Date) => { const now = dayKey(today); return Object.entries(s.fasts).filter(([d, f]) => d >= now && f.k === 'qaza' && f.s === 'plan').length; };
/** Free Mondays and Thursdays ahead, before Ramadan, no more than are owed. */
export const qazaDays = (s: CalendarStore, today: Date, most = 8): Date[] => {
    const want = Math.min(most, qazaLedger(s).left - plannedQaza(s, today)), out: Date[] = [];
    for (let i = 1; i < 120 && out.length < want; i++) {
        const d = shift(today, i), h = hijriOf(d, s.offset);
        if (h?.month === 9) break;
        if ((d.getDay() === 1 || d.getDay() === 4) && !noFast(h) && !fastOn(s, d)) out.push(d);
    }
    return out;
};

export const noteOn = (s: CalendarStore, day: Date) => s.notes[dayKey(day)]?.v ?? '';
export const setNote = (s: CalendarStore, day: Date, text: string): CalendarStore => {
    const v = text.slice(0, 2000);
    if ((s.notes[dayKey(day)]?.v ?? '') === v) return s;
    return { ...s, notes: { ...s.notes, [dayKey(day)]: { v, at: Date.now() } } };
};

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const parse = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };

export const occursOn = (task: Task, key: string): boolean => {
    if (task.gone || key < task.day || (task.until && key > task.until)) return false;
    if (task.repeat === 'none') return key === task.day;
    if (task.repeat === 'daily') return true;
    const a = parse(task.day), b = parse(key);
    if (task.repeat === 'weekly') return a.getDay() === b.getDay();
    const last = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
    return b.getDate() === Math.min(a.getDate(), last);
};

const WHEN_RANK: Record<string, number> = { fajr: 5 * 60, dhuhr: 13 * 60, asr: 16 * 60 + 30, maghrib: 18 * 60 + 30, isha: 20 * 60 };
const rank = (w: When) => (!w ? 24 * 60 : w in WHEN_RANK ? WHEN_RANK[w] : (() => { const [h, m] = w.split(':').map(Number); return h * 60 + m; })());

export const tasksOn = (s: CalendarStore, day: Date): Task[] => {
    const key = dayKey(day);
    return Object.values(s.tasks).filter(t => occursOn(t, key)).sort((a, b) => rank(a.when) - rank(b.when) || a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
};
export const isDone = (task: Task, day: Date) => task.done.includes(dayKey(day));

export const leftOver = (s: CalendarStore, today: Date): Task[] => {
    const key = dayKey(today);
    return Object.values(s.tasks).filter(t => !t.gone && t.repeat === 'none' && t.day < key && !t.done.includes(t.day)).sort((a, b) => a.day.localeCompare(b.day));
};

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
export const moveTask = (s: CalendarStore, id: string, to: Date): CalendarStore => {
    const task = s.tasks[id];
    if (!task || task.repeat !== 'none') return s;
    return put(s, { ...task, day: dayKey(to), done: [] });
};
export const removeTask = (s: CalendarStore, id: string, from: Date): CalendarStore => {
    const task = s.tasks[id];
    if (!task) return s;
    const key = dayKey(from);
    if (task.repeat === 'none' || key <= task.day) return put(s, { ...task, gone: true });
    const prev = new Date(from); prev.setDate(prev.getDate() - 1);
    return put(s, { ...task, until: dayKey(prev) });
};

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
    const placed = docsOf(s).filter(d => (d.parent ?? null) === (init.parent ?? null) && d.order !== undefined).map(d => d.order!);
    if (placed.length) doc.order = Math.min(...placed) - 1;
    return { store: { ...s, docs: { ...s.docs, [id]: doc } }, id };
};
export const editDoc = (s: CalendarStore, id: string, change: Partial<Pick<Doc, 'title' | 'body' | 'color' | 'pinned' | 'tags' | 'parent' | 'icon' | 'paper'>>): CalendarStore => {
    const d = s.docs[id];
    if (!d) return s;
    return { ...s, docs: { ...s.docs, [id]: { ...d, ...change, at: Date.now() } } };
};
export const removeDoc = (s: CalendarStore, id: string): CalendarStore => {
    if (!s.docs[id]) return s;
    const gone = new Set([id, ...descendantsOf(s, id, true)]);
    const now = Date.now();
    const docs = { ...s.docs };
    for (const k of gone) { const d = docs[k]; if (d) docs[k] = { ...d, title: '', body: '', tags: [], gone: true, at: now }; }
    return { ...s, docs };
};
export const TRASH_DAYS = 30;
export const trashDoc = (s: CalendarStore, id: string, now = Date.now()): CalendarStore => {
    if (!alive(s.docs[id])) return s;
    const docs = { ...s.docs };
    for (const k of [id, ...descendantsOf(s, id)]) docs[k] = { ...docs[k], trashed: now, at: now };
    return { ...s, docs };
};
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
export const trashOf = (s: CalendarStore): Doc[] => Object.values(s.docs)
    .filter(d => !d.gone && d.trashed && !(d.parent && s.docs[d.parent]?.trashed === d.trashed))
    .sort((a, b) => (b.trashed ?? 0) - (a.trashed ?? 0));
export const emptyTrash = (s: CalendarStore, all = false, now = Date.now()): { store: CalendarStore; ids: string[] } => {
    const ids = Object.values(s.docs).filter(d => !d.gone && d.trashed && (all || now - d.trashed > TRASH_DAYS * 86400000)).map(d => d.id);
    if (!ids.length) return { store: s, ids };
    const docs = { ...s.docs };
    for (const k of ids) docs[k] = { ...docs[k], title: '', body: '', tags: [], gone: true, at: now, trashed: undefined };
    return { store: { ...s, docs }, ids };
};
export const childrenOf = (s: CalendarStore, parent: string | null) => docsOf(s)
    .filter(d => (parent ? d.parent === parent : !d.parent || !alive(s.docs[d.parent])))
    .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || Number(b.kind === 'folder') - Number(a.kind === 'folder') || Number(b.pinned) - Number(a.pinned) || b.created - a.created || a.id.localeCompare(b.id));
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
export const descendantsOf = (s: CalendarStore, id: string, withTrash = false): string[] => {
    const out: string[] = [];
    const walk = (p: string) => { for (const d of Object.values(s.docs)) if (d.parent === p && !d.gone && (withTrash || !d.trashed) && !out.includes(d.id)) { out.push(d.id); walk(d.id); } };
    walk(id);
    return out;
};
export const pathOf = (s: CalendarStore, id: string): Doc[] => {
    const out: Doc[] = [];
    let cur = s.docs[id]?.parent;
    const seen = new Set<string>();
    while (cur && alive(s.docs[cur]) && !seen.has(cur)) { seen.add(cur); out.unshift(s.docs[cur]); cur = s.docs[cur].parent; }
    return out;
};
export const moveDoc = (s: CalendarStore, id: string, parent: string | null): CalendarStore => {
    if (parent && (parent === id || descendantsOf(s, id).includes(parent))) return s;
    const d = s.docs[id];
    if (!d) return s;
    const { parent: _old, order: _o, ...rest } = d; void _old; void _o;
    if ((d.parent ?? null) === parent) return { ...s, docs: { ...s.docs, [id]: { ...d, at: Date.now() } } };
    return { ...s, docs: { ...s.docs, [id]: { ...rest, ...(parent ? { parent } : {}), at: Date.now() } } };
};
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
export const parseQuickTask = (raw: string): { text: string; when: When; repeat: Repeat; prio: number; tag?: TaskTag } => {
    let text = ` ${raw} `;
    let when: When = '';
    const clockM = /(?:саат\s*)?(?<!\d)([01]?\d|2[0-3])[:.]([0-5]\d)\b/u.exec(text);
    if (clockM) { when = `${clockM[1].padStart(2, '0')}:${clockM[2]}` as When; text = text.replace(clockM[0], ' '); }
    else for (const [re, w] of PRAYER_WORDS) {
        const m = re.exec(text);
        if (!m) continue;
        when = w;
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
