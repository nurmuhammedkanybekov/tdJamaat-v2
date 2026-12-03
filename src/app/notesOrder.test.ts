import { describe, expect, it } from 'vitest';
import { childrenOf, moveDoc, newDoc, placeDoc, removeDoc } from './fasting';
import { emptyCalendar, normalizeCalendar } from '../utils/calendarStore';

const book = () => {
    let s = emptyCalendar();
    let n = 0;
    const add = (title: string, init: Parameters<typeof newDoc>[1] = {}) => { const r = newDoc(s, { title, ...init }); s = r.store; s.docs[r.id].created = 1000 + n++; return r.id; };
    const f = add('Folder', { kind: 'folder' });
    const a = add('Alpha'), b = add('Beta'), c = add('Gamma');
    return { s, f, a, b, c };
};
const names = (s: ReturnType<typeof emptyCalendar>, p: string | null) => childrenOf(s, p).map(d => d.title);

describe('notes order', () => {
    it('sorts by hand-made order first, then folders and the newest', () => {
        const { s, a } = book();
        expect(names(s, null)).toEqual(['Folder', 'Gamma', 'Beta', 'Alpha']);
        const t = placeDoc(s, a, null, 0);
        expect(names(t, null)).toEqual(['Alpha', 'Folder', 'Gamma', 'Beta']);
    });
    it('moves down within the same row', () => {
        const { s, c } = book();
        expect(names(placeDoc(s, c, null, 3), null)).toEqual(['Folder', 'Beta', 'Alpha', 'Gamma']);
    });
    it('a new note goes first among arranged ones', () => {
        const { s, a } = book();
        const t = placeDoc(s, a, null, 2);
        const r = newDoc(t, { title: 'New' });
        expect(names(r.store, null)[0]).toBe('New');
    });
    it('drops into a folder at a place', () => {
        const { s, f, a, b } = book();
        let t = placeDoc(s, a, f, 0);
        t = placeDoc(t, b, f, 0);
        expect(names(t, f)).toEqual(['Beta', 'Alpha']);
        expect(names(t, null)).toEqual(['Folder', 'Gamma']);
    });
    it('never into itself or below itself', () => {
        const { s, f, a } = book();
        const t = placeDoc(s, a, f, 0);
        expect(placeDoc(t, f, a, 0)).toBe(t);
        expect(placeDoc(t, f, f, 0)).toBe(t);
    });
    it('a plain move into another folder lets go of the old place', () => {
        const { s, f, c } = book();
        const t = moveDoc(placeDoc(s, c, null, 0), c, f);
        expect(t.docs[c].order).toBeUndefined();
        expect(names(t, f)).toEqual(['Gamma']);
    });
    it('survives normalizing and ignores removed docs', () => {
        const { s, a, b } = book();
        const t = removeDoc(placeDoc(s, b, null, 0), a);
        const n = normalizeCalendar(JSON.parse(JSON.stringify(t)));
        expect(n.docs[b].order).toBe(0);
        expect(names(n, null)).toEqual(['Beta', 'Folder', 'Gamma']);
        expect(n.docs[a].gone).toBe(true);
    });
});
