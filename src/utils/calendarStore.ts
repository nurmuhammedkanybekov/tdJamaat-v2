export type FastKind = 'ramadan' | 'sunnah' | 'nafl' | 'qaza';
export type FastState = 'plan' | 'kept' | 'missed' | 'excused' | 'broken' | 'off';
export interface Fast { k: FastKind; s: FastState; at: number }

export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly';
export type When = '' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | `${number}:${number}`;
export interface Task {
    id: string;
    text: string;
    day: string;
    when: When;
    repeat: Repeat;
    until: string;
    done: string[];
    gone?: boolean;
    at: number;
    prio?: number;
    tag?: TaskTag;
    memo?: string;
}
export type TaskTag = 'ibadah' | 'family' | 'work' | 'study' | 'health' | 'other';
export const TASK_TAGS: TaskTag[] = ['ibadah', 'family', 'work', 'study', 'health', 'other'];
export interface Note { v: string; at: number }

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
    trashed?: number;
    kind?: DocKind;
    parent?: string;
    icon?: string;
    paper?: Paper;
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
    docs: Record<string, Doc>;
    qazaOwed: number;
    offset: number;
}

export const emptyCalendar = (): CalendarStore => ({ fasts: {}, tasks: {}, notes: {}, docs: {}, qazaOwed: 0, offset: 0 });

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const KINDS: FastKind[] = ['ramadan', 'sunnah', 'nafl', 'qaza'];
const STATES: FastState[] = ['plan', 'kept', 'missed', 'excused', 'broken', 'off'];
const REPEATS: Repeat[] = ['none', 'daily', 'weekly', 'monthly'];
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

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

export const mergeCalendarStores = (local: unknown, saved: unknown): CalendarStore => {
    const l = normalizeCalendar(local), s = normalizeCalendar(saved);
    const pick = <T extends { at: number }>(a: Record<string, T>, b: Record<string, T>) => {
        const out: Record<string, T> = { ...b };
        for (const [k, v] of Object.entries(a)) if (!out[k] || v.at >= out[k].at) out[k] = v;
        return out;
    };
    const tasks = pick(l.tasks, s.tasks);
    return { fasts: pick(l.fasts, s.fasts), tasks, notes: pick(l.notes, s.notes), docs: pick(l.docs, s.docs), qazaOwed: l.qazaOwed, offset: l.offset };
};

