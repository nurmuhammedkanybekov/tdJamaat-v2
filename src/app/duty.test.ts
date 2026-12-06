import { describe, expect, it } from 'vitest';
import { dutyOf } from './duty';
import type { DataFile } from '../types';

const data = (subs: boolean[], locked = false) => ({
    seasons: [],
    weeks: [{ weekNumber: 3, globalWeek: 3, seasonId: 1, seasonWeek: 3, date: '', locked, teams: subs.map((s, i) => ({ id: `h${i}`, name: `H${i}`, miniCard: {}, members: [], submitted: s })) }]
}) as unknown as DataFile;

describe('the week to do', () => {
    it('a captain: their own house, entered or not', () => {
        expect(dutyOf(data([true, false]), 'leader', 'h1')).toMatchObject({ kind: 'captain', week: 3, entered: false });
        expect(dutyOf(data([true, false]), 'leader', 'h0')).toMatchObject({ entered: true });
    });
    it('the admin: how many houses have entered', () => {
        expect(dutyOf(data([true, false, true]), 'admin', null)).toMatchObject({ kind: 'admin', done: 2, total: 3, entered: false });
        expect(dutyOf(data([true, true]), 'admin2', null)).toMatchObject({ entered: true });
    });
    it('nobody else, and nothing without data', () => {
        expect(dutyOf(data([true]), 'member', 'h0')).toBeNull();
        expect(dutyOf(data([true]), 'leader', 'nope')).toBeNull();
        expect(dutyOf(null, 'admin', null)).toBeNull();
    });
});
