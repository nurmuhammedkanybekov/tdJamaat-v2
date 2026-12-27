import { describe, expect, it } from 'vitest';
import type { DataFile } from '../types';
import { house, person, week } from '../test/factory';
import { buildInsights } from './insights';
import { checkSeason, lastAnnounced, ownSeason, ownTotals, readResult, seasonNo, starsOf } from './seasonStars';

const S = { id: 1, name: '2026–27', firstWeek: 1, lastWeek: null };
const data = (...weeks: DataFile['weeks']): DataFile => ({ weeks, seasons: [S] });
const full = (n: number) => week(n, [house('A', [person('a1', 'member', 1.2), person('a2', 'member', 0.6)]), house('B', [person('b1', 'member', 1), person('b2', 'member', 0.9)])]);

describe('season stars', () => {
    it('finds the first three people and the houses', () => {
        const r = starsOf(data(full(1), full(2)), S, 1);
        expect(r.stars.map(x => [x.id, x.place])).toEqual([['a1', 1], ['b1', 2], ['b2', 3]]);
        expect(r.houses[0]).toMatchObject({ id: 'B', place: 1 });
        expect(r).toMatchObject({ weeks: 2, people: 4, of: 4, places: { a2: 4 } });
        expect(r.lights.map(l => l.id)).toEqual(['a2']);
    });
    it('someone who took part in less than half of the weeks is not a star', () => {
        const guest = (n: number, on: boolean) => week(n, [house('A', [person('a1'), ...(on ? [person('new', 'member', 3)] : [])])]);
        const r = starsOf(data(guest(1, false), guest(2, false), guest(3, true)), S, 1);
        expect(r.stars.map(x => x.id)).toEqual(['a1']);
    });
    it('those outside the first three are thanked for one thing each', () => {
        const p = (id: string, f: number, o = {}) => person(id, 'member', f, o);
        const r = starsOf(data(week(1, [house('A', [p('t1', 2), p('t2', 1.9), p('t3', 1.8), p('q', 0.8, { 'К-К': 30 }), p('s', 0.7, { 'СВТ': 9000 }), p('k', 0.6)])])), S, 1);
        expect(r.lights.slice(0, 3).map(l => [l.k, l.id, l.n])).toEqual([['К-К', 'q', 30], ['СВТ', 's', 9000], ['КТП', 'k', 18]]);
        expect(new Set(r.lights.map(l => l.id)).size).toBe(r.lights.length);
    });
    it('an empty last week is found, and closing with it would give everyone a zero', () => {
        const d = data(full(1), full(2), week(3, [house('A', [person('a1', 'member', 0)], { submitted: false }), house('B', [person('b1', 'member', 0)], { submitted: false })]));
        const bad = checkSeason(d, S, { lock: true, dropEmpty: false }), good = checkSeason(d, S, { lock: true, dropEmpty: true });
        expect(good.emptyTail.map(w => w.weekNumber)).toEqual([3]);
        expect([bad.result.weeks, good.result.weeks]).toEqual([3, 2]);
        expect(bad.result.stars[0].avg).toBeLessThan(good.result.stars[0].avg);
        expect([bad.holes.length, good.holes.length]).toEqual([1, 0]);
    });
    it('says when locking changes who wins', () => {
        const d = data(full(1), full(2), week(3, [house('A', [person('a1', 'member', 1.2), person('a2', 'member', 0.6)]), house('B', [person('b1', 'member', 0), person('b2', 'member', 0)], { submitted: false })]));
        const locked = checkSeason(d, S, { lock: true, dropEmpty: true }), open = checkSeason(d, S, { lock: false, dropEmpty: true });
        expect(locked.holes).toEqual([{ week: expect.objectContaining({ weekNumber: 3 }), houses: ['B'] }]);
        expect([locked.changes, locked.result.houses[0].id]).toEqual([true, 'A']);
        expect([open.changes, open.result.houses[0].id]).toEqual([false, 'B']);
    });
    it('a member keeps the whole season after moving to another house', () => {
        const d = data(week(1, [house('A', [person('me', 'member', 1), person('a2')]), house('B', [person('b1')])]), week(2, [house('A', [person('a2')]), house('B', [person('me', 'member', 0.5), person('b1')])]));
        const s = buildInsights(ownSeason(d, 'me', 'B')).members.get('me')!;
        expect(s.weeks.map(w => [w.houseId, w.rank])).toEqual([['A', 1], ['B', 2]]);
        expect(ownTotals(s)['СВТ']).toBe(1050);
        expect(buildInsights(ownSeason(d, 'nobody', 'B')).houses.size).toBe(1);
    });
    it('numbers the seasons and finds the last announced one', () => {
        const r = starsOf(data(full(1)), S, 1), seasons = [{ ...S, lastWeek: 1, result: r }, { id: 2, name: 'n', firstWeek: 2, lastWeek: 5 }, { id: 3, name: 'm', firstWeek: 6, lastWeek: null }];
        expect([seasonNo({ seasons }, 3), lastAnnounced(seasons)?.id, lastAnnounced([S])]).toEqual([3, 1, null]);
        expect([readResult({}), readResult(null), readResult(JSON.parse(JSON.stringify(r)))?.of]).toEqual([null, null, 4]);
        expect(starsOf(data(), S, 1).stars).toEqual([]);
    });
});
