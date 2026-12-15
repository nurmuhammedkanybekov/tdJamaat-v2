// How each page looks, as Notion's "Style": the typeface, small text, full
// width. Kept per page on this device (a matter of taste, not content).
import { useEffect, useState } from 'react';

export type NoteFont = 'serif' | 'sans' | 'mono';
export interface NoteStyle { font: NoteFont; small: boolean; wide: boolean }
const KEY = 'tdjamaat-note-style';
const EVENT = 'tdjamaat-note-style';
const DEFAULT: NoteStyle = { font: 'serif', small: false, wide: false };
const all = (): Record<string, Partial<NoteStyle>> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };

export const styleOf = (id: string): NoteStyle => ({ ...DEFAULT, ...(all()[id] ?? {}) });
export const setStyle = (id: string, patch: Partial<NoteStyle>) => {
    const map = all();
    map[id] = { ...styleOf(id), ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* not critical */ }
    window.dispatchEvent(new Event(EVENT));
};
export const useNoteStyle = (id: string): NoteStyle => {
    const [s, set] = useState(() => styleOf(id));
    useEffect(() => {
        set(styleOf(id));
        const on = () => set(styleOf(id));
        window.addEventListener(EVENT, on);
        return () => window.removeEventListener(EVENT, on);
    }, [id]);
    return s;
};

/** The notes list: as cards or as rows, and in which order. */
export type NotesView = { layout: 'cards' | 'list'; sort: 'manual' | 'edited' | 'created' | 'title' };
const VKEY = 'tdjamaat-notes-view';
export const loadView = (): NotesView => { try { return { layout: 'cards', sort: 'manual', ...JSON.parse(localStorage.getItem(VKEY) ?? '{}') }; } catch { return { layout: 'cards', sort: 'manual' }; } };
export const saveView = (v: NotesView) => { try { localStorage.setItem(VKEY, JSON.stringify(v)); } catch { /* not critical */ } };
