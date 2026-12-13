import { describe, expect, it } from 'vitest';
import { childrenOf, docsOf, emptyTrash, newDoc, restoreDoc, trashDoc, trashOf } from './fasting';
import { emptyCalendar } from '../utils/calendarStore';

const book = () => {
    let s = emptyCalendar();
    const f = newDoc(s, { kind: 'folder', title: 'Сабактар' }); s = f.store;
    const a = newDoc(s, { title: 'Биринчи', body: 'текст', parent: f.id }); s = a.store;
    const b = newDoc(s, { title: 'Экинчи', parent: f.id }); s = b.store;
    return { s, f: f.id, a: a.id, b: b.id };
};

describe('the notes trash', () => {
    it('a folder goes to the trash with what is inside, and comes back with it', () => {
        const { s, f, a } = book();
        const t1 = trashDoc(s, f, 1000);
        expect(docsOf(t1)).toHaveLength(0);
        expect(trashOf(t1).map(d => d.id)).toEqual([f]); // the outermost only
        const back = restoreDoc(t1, f, 2000);
        expect(docsOf(back)).toHaveLength(3);
        expect(back.docs[a].body).toBe('текст');
    });
    it('a note thrown before its folder stays in the trash when the folder comes back', () => {
        const { s, f, a } = book();
        const t1 = trashDoc(trashDoc(s, a, 1000), f, 2000);
        const back = restoreDoc(t1, f, 3000);
        expect(childrenOf(back, f).map(d => d.id)).not.toContain(a);
        expect(trashOf(back).map(d => d.id)).toEqual([a]);
    });
    it('a note whose folder is gone comes back to the top', () => {
        const { s, f, a } = book();
        const t1 = trashDoc(trashDoc(s, a, 1000), f, 2000);
        const back = restoreDoc(t1, a, 3000);
        expect(childrenOf(back, null).map(d => d.id)).toContain(a);
    });
    it('after thirty days it is emptied for good (and on asking, at once)', () => {
        const { s, a } = book();
        const t1 = trashDoc(s, a, 1);
        expect(emptyTrash(t1, false, 29 * 86400000).ids).toEqual([]);
        const gone = emptyTrash(t1, false, 31 * 86400000);
        expect(gone.ids).toEqual([a]);
        expect(gone.store.docs[a]).toMatchObject({ gone: true, body: '' });
        expect(emptyTrash(t1, true, 1).ids).toEqual([a]);
    });
});
