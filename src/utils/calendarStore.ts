// The calendar's saved shape and how two copies of it become one. Pure: no
// app imports, so the cloud sync can use it (src/app/fasting.ts uses it too).

export type FastKind = 'ramadan' | 'sunnah' | 'nafl' | 'qaza';
/** plan: intended; kept: fasted; missed: did not fast (never set on its own,
 *  and for a voluntary fast it is only a note); excused: a reason the
 *  Shariah allows (illness, travel, a woman's days); broken: began and broke
 *  it; off: removed. A Ramadan day missed, excused or broken is owed. */
export type FastState = 'plan' | 'kept' | 'missed' | 'excused' | 'broken' | 'off';
export interface Fast { k: FastKind; s: FastState; at: number }

export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly';
/** A prayer the task follows, or a clock time 'HH:MM'. */
export type When = '' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | `${number}:${number}`;
export interface Task {
    id: string;
    text: string;
    /** the first day (a one-off task: its day) */
    day: string;
    when: When;
    repeat: Repeat;
    /** the last day a repeating task runs ('' = no end) */
    until: string;
    /** the days it was done on */
    done: string[];
    gone?: boolean;
    at: number;
    /** 1: important (shown first, marked) */
    prio?: number;
    /** what kind of thing it is: ibadah, family, work, study, health, other */
    tag?: TaskTag;
    /** a line or two of detail */
    memo?: string;
}
export type TaskTag = 'ibadah' | 'family' | 'work' | 'study' | 'health' | 'other';
export const TASK_TAGS: TaskTag[] = ['ibadah', 'family', 'work', 'study', 'health', 'other'];
export interface Note { v: string; at: number }

/** A note of the notes book (not tied to a day): a title, its text (lines
 *  starting "[ ] " / "[x] " are a checklist), a colour, pinned or not.
 *  Everything is a file: a doc is a page, a folder, or a handwritten page,
 *  and may live inside a folder or another page (`parent`). */
export interface Doc {
    id: string;
    title: string;
    body: string;
    color: DocColor;
    pinned: boolean;
    tags: string[];
    created: number;
    at: number;
    gone?: boolean;
    /** In the trash since then (restorable for 30 days, then emptied for good). */
    trashed?: number;
    /** 'page' (text, the default), 'folder', or 'ink' (written by hand; the strokes are kept apart, utils/ink.ts) */
    kind?: DocKind;
    /** the folder or page it lives in; none: the top */
    parent?: string;
    /** one emoji or symbol, shown before the title */
    icon?: string;
    /** a handwritten page's paper */
    paper?: Paper;
    /** its place among its neighbours, when the person has arranged them by hand */
    order?: number;
}
export type DocKind = 'page' | 'folder' | 'ink';
export type Paper = 'plain' | 'lined' | 'grid' | 'dots';
export const PAPERS: Paper[] = ['plain', 'lined', 'grid', 'dots'];
export type DocColor = 'plain' | 'gold' | 'green' | 'blue' | 'rose' | 'violet';
export const DOC_COLORS: DocColor[] = ['plain', 'gold', 'green', 'blue', 'rose', 'violet'];

export interface CalendarStore {
    fasts: Record<string, Fast>;
    tasks: Record<string, Task>;
    notes: Record<string, Note>;
    /** the notes book */
    docs: Record<string, Doc>;
    /** fasts owed from earlier years (before what the calendar records) */
    qazaOwed: number;
    /** −1, 0 or +1: the hijri date as announced where the person lives */
    offset: number;
}

export const emptyCalendar = (): CalendarStore => ({ fasts: {}, tasks: {}, notes: {}, docs: {}, qazaOwed: 0, offset: 0 });

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const KINDS: FastKind[] = ['ramadan', 'sunnah', 'nafl', 'qaza'];
const STATES: FastState[] = ['plan', 'kept', 'missed', 'excused', 'broken', 'off'];
const REPEATS: Repeat[] = ['none', 'daily', 'weekly', 'monthly'];
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Any saved shape (the first version kept a bare kind per day and a bare note) → this one. */
export const normalizeCalendar = (raw: unknown): CalendarStore => {
    const s = isObj(raw) ? raw : {};
    const fasts: Record<string, Fast> = {};
    for (const [day, v] of Object.entries(isObj(s.fasts) ? s.fasts : {})) {
        if (typeof v === 'string') {
            const k = v === 'nazr' ? 'nafl' : v;
            if (KINDS.includes(k as FastKind)) fasts[day] = { k: k as FastKind, s: 'kept', at: 0 };
        } else if (isObj(v) && KINDS.includes(v.k as FastKind)) {
            fasts[day] = { k: v.k as FastKind, s: STATES.includes(v.s as FastState) ? v.s as FastState : 'kept', at: num(v.at) };
        }
    }
    const notes: Record<string, Note> = {};
    for (const [day, v] of Object.entries(isObj(s.notes) ? s.notes : {})) {
        if (typeof v === 'string') notes[day] = { v, at: 0 };
        else if (isObj(v) && typeof v.v === 'string') notes[day] = { v: v.v, at: num(v.at) };
    }
    const tasks: Record<string, Task> = {};
    for (const [id, v] of Object.entries(isObj(s.tasks) ? s.tasks : {})) {
        if (!isObj(v) || typeof v.text !== 'string' || typeof v.day !== 'string') continue;
        tasks[id] = {
            id, text: v.text, day: v.day,
            when: (typeof v.when === 'string' ? v.when : '') as When,
            repeat: REPEATS.includes(v.repeat as Repeat) ? v.repeat as Repeat : 'none',
            until: typeof v.until === 'string' ? v.until : '',
            done: Array.isArray(v.done) ? v.done.filter((d): d is string => typeof d === 'string') : [],
            gone: v.gone === true || undefined,
            at: num(v.at),
            ...(num(v.prio) ? { prio: num(v.prio) } : {}),
            ...(TASK_TAGS.includes(v.tag as TaskTag) ? { tag: v.tag as TaskTag } : {}),
            ...(typeof v.memo === 'string' && v.memo ? { memo: v.memo.slice(0, 600) } : {})
        };
    }
    const docs: Record<string, Doc> = {};
    for (const [id, v] of Object.entries(isObj(s.docs) ? s.docs : {})) {
        if (!isObj(v)) continue;
        docs[id] = {
            id, title: typeof v.title === 'string' ? v.title.slice(0, 200) : '', body: typeof v.body === 'string' ? v.body.slice(0, 200000) : '',
            color: DOC_COLORS.includes(v.color as DocColor) ? v.color as DocColor : 'plain', pinned: v.pinned === true,
            tags: Array.isArray(v.tags) ? v.tags.filter((x): x is string => typeof x === 'string').slice(0, 8) : [],
            created: num(v.created, num(v.at)), at: num(v.at), gone: v.gone === true || undefined,
            ...(typeof v.trashed === 'number' && v.trashed > 0 && v.gone !== true ? { trashed: v.trashed } : {}),
            ...(v.kind === 'folder' || v.kind === 'ink' ? { kind: v.kind } : {}),
            ...(typeof v.parent === 'string' && v.parent && v.parent !== id ? { parent: v.parent.slice(0, 40) } : {}),
            ...(typeof v.icon === 'string' && v.icon ? { icon: [...v.icon].slice(0, 2).join('') } : {}),
            ...(PAPERS.includes(v.paper as Paper) ? { paper: v.paper as Paper } : {}),
            ...(typeof v.order === 'number' && Number.isFinite(v.order) ? { order: Math.max(-1e6, Math.min(1e6, Math.round(v.order))) } : {})
        };
    }
    return { fasts, tasks, notes, docs, qazaOwed: Math.max(0, Math.min(9999, Math.round(num(s.qazaOwed)))), offset: Math.max(-2, Math.min(2, Math.round(num(s.offset)))) };
};

/** Two copies (this device's and the saved one) → one: for each day and task, the later change. */
export const mergeCalendarStores = (local: unknown, saved: unknown): CalendarStore => {
    const l = normalizeCalendar(local), s = normalizeCalendar(saved);
    const pick = <T extends { at: number }>(a: Record<string, T>, b: Record<string, T>) => {
        const out: Record<string, T> = { ...b };
        for (const [k, v] of Object.entries(a)) if (!out[k] || v.at >= out[k].at) out[k] = v;
        return out;
    };
    // a tick or untick changes the task's time too, so the later copy holds the right days
    const tasks = pick(l.tasks, s.tasks);
    return { fasts: pick(l.fasts, s.fasts), tasks, notes: pick(l.notes, s.notes), docs: pick(l.docs, s.docs), qazaOwed: l.qazaOwed, offset: l.offset };
};

