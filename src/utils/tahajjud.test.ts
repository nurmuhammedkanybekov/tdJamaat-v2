import { describe, expect, it } from 'vitest';
import { GOAL, currentRound, emptyTahajjud, joinRound, leaveRound, mergeTahajjud, joinStart, nextRoundStart, nightOf, roundState, toggleNight } from './tahajjud';
import { hijriOf } from './islamicCalendar';

const at = (s: string) => new Date(s);
const keysFrom = (start: string, n: number) => { const out: string[] = []; const d = new Date(`${start}T12:00:00`); for (let i = 0; i < n; i++) { out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); d.setDate(d.getDate() + 1); } return out; };

describe('the Tahajjud challenge', () => {
    it('a mark before Isha is for last night, after Isha for the night begun', () => {
        const isha = at('2026-12-07T17:39:00');
        expect(nightOf(at('2026-12-07T03:00:00'), isha)).toBe('2026-12-06');
        expect(nightOf(at('2026-12-07T10:00:00'), isha)).toBe('2026-12-06');
        expect(nightOf(at('2026-12-07T23:30:00'), isha)).toBe('2026-12-07');
    });
    it('a round begins on the first of the next hijri month', () => {
        const k = nextRoundStart(at('2026-12-05T12:00:00'));
        const [y, m, d] = k.split('-').map(Number);
        expect(hijriOf(new Date(y, m - 1, d))?.day).toBe(1);
        expect(k > '2026-12-05').toBe(true);
    });
    it('a round that has begun can be joined while forty nights are still possible', () => {
        expect(joinStart(at('2026-12-10T09:00:00'))).toBe('2026-12-10');
        expect(joinStart(at('2026-12-20T09:00:00'))).toBe('2026-12-10');
        expect(joinStart(at('2026-12-31T09:00:00')) > '2026-12-31').toBe(true);
    });
    it('forty nights of sixty: soon, on, then won', () => {
        let s = joinRound(emptyTahajjud(), '2026-12-11');
        expect(roundState(s, '2026-12-11', '2026-12-05')).toMatchObject({ status: 'soon', until: 6, count: 0, need: GOAL });
        for (const k of keysFrom('2026-12-11', 10)) s = toggleNight(s, k);
        const on = roundState(s, '2026-12-11', '2026-12-21');
        expect(on).toMatchObject({ status: 'on', count: 10, day: 11, need: 30, streak: 10, possible: true });
        for (const k of keysFrom('2026-12-21', 30)) s = toggleNight(s, k);
        expect(roundState(s, '2026-12-11', '2027-01-20').status).toBe('won');
    });
    it('says when forty can no longer be reached, and ends after sixty days', () => {
        const s = joinRound(emptyTahajjud(), '2026-12-11');
        expect(roundState(s, '2026-12-11', '2027-01-01').possible).toBe(false); // 22 days gone, nothing marked
        expect(roundState(s, '2026-12-11', '2027-02-10').status).toBe('over');
    });
    it('nights outside the round do not count; tonight not yet prayed keeps the run', () => {
        let s = joinRound(emptyTahajjud(), '2026-12-11');
        s = toggleNight(s, '2026-12-10');
        s = toggleNight(s, '2026-12-11');
        s = toggleNight(s, '2026-12-12');
        expect(roundState(s, '2026-12-11', '2026-12-13')).toMatchObject({ count: 2, streak: 2 });
    });
    it('between devices the later choice for a night wins, also a night taken back', () => {
        const a = toggleNight(emptyTahajjud(), '2026-12-12', new Date(1000));
        const b = toggleNight(a, '2026-12-12', new Date(2000)); // taken back later, on another device
        expect(mergeTahajjud(a, b).nights).toEqual([]);
        expect(mergeTahajjud(b, a).nights).toEqual([]);
    });
    it('joining and leaving; the current round is the one running or coming', () => {
        let s = joinRound(emptyTahajjud(), '2026-12-11');
        expect(currentRound(s, '2026-12-05')?.start).toBe('2026-12-11');
        s = leaveRound(s, '2026-12-11');
        expect(currentRound(s, '2026-12-05')).toBeNull();
    });
});
