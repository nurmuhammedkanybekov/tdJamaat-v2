import { describe, expect, it } from 'vitest';
import { addTask, emptyCalendar, leftOver, mergeCalendarStores, moveTask, normalizeCalendar, occursOn, qazaLedger, removeTask, setFast, tasksOn, toggleTask, unconfirmedFasts, isDone, fastOn, tapDay, qazaDays } from './fasting';
import { hijriOf, noFast } from '../utils/islamicCalendar';

const d = (s: string) => new Date(`${s}T12:00:00`);

describe('calendar store', () => {
    it('reads the first version (a bare kind per day, a bare note; Назир becomes nafl)', () => {
        const s = normalizeCalendar({ fasts: { '2026-11-02': 'sunnah', '2026-11-03': 'nazr', '2026-11-04': 'odd' }, notes: { '2026-11-02': 'hello' }, qazaOwed: 4 });
        expect(s.fasts['2026-11-02']).toEqual({ k: 'sunnah', s: 'kept', at: 0 });
        expect(s.fasts['2026-11-03'].k).toBe('nafl');
        expect(s.fasts['2026-11-04']).toBeUndefined();
        expect(s.notes['2026-11-02'].v).toBe('hello');
        expect(s.qazaOwed).toBe(4);
    });

    it('repeats: daily, weekly, monthly (a short month takes its last day), and stops', () => {
        let s = addTask(emptyCalendar(), d('2026-01-31'), 'monthly', '', 'monthly');
        const m = Object.values(s.tasks)[0];
        expect(occursOn(m, '2026-02-28')).toBe(true);
        expect(occursOn(m, '2026-03-31')).toBe(true);
        expect(occursOn(m, '2026-01-30')).toBe(false);
        s = addTask(emptyCalendar(), d('2026-11-26'), 'weekly', 'fajr', 'weekly');
        const w = Object.values(s.tasks)[0];
        expect(occursOn(w, '2026-12-03')).toBe(true);
        expect(occursOn(w, '2026-12-04')).toBe(false);
        s = removeTask(s, w.id, d('2026-12-10'));
        const stopped = Object.values(s.tasks)[0];
        expect(stopped.until).toBe('2026-12-09');
        expect(occursOn(stopped, '2026-12-03')).toBe(true);
        expect(occursOn(stopped, '2026-12-10')).toBe(false);
    });

    it('ticks a day, keeps the rest, sorts by prayer', () => {
        let s = addTask(emptyCalendar(), d('2026-11-28'), 'evening', 'isha');
        s = addTask(s, d('2026-11-28'), 'morning', 'fajr');
        s = addTask(s, d('2026-11-28'), 'any');
        expect(tasksOn(s, d('2026-11-28')).map(x => x.text)).toEqual(['morning', 'evening', 'any']);
        const id = tasksOn(s, d('2026-11-28'))[0].id;
        s = toggleTask(s, id, d('2026-11-28'));
        expect(isDone(s.tasks[id], d('2026-11-28'))).toBe(true);
        s = toggleTask(s, id, d('2026-11-28'));
        expect(isDone(s.tasks[id], d('2026-11-28'))).toBe(false);
    });

    it('left-over one-off tasks move to today', () => {
        let s = addTask(emptyCalendar(), d('2026-11-20'), 'old');
        s = addTask(s, d('2026-11-21'), 'done one');
        const done = Object.values(s.tasks).find(x => x.text === 'done one')!;
        s = toggleTask(s, done.id, d('2026-11-21'));
        const left = leftOver(s, d('2026-11-28'));
        expect(left.map(x => x.text)).toEqual(['old']);
        s = moveTask(s, left[0].id, d('2026-11-28'));
        expect(leftOver(s, d('2026-11-28'))).toEqual([]);
        expect(tasksOn(s, d('2026-11-28')).map(x => x.text)).toEqual(['old']);
    });

    it('make-up fasts: earlier years + missed Ramadan days − made up', () => {
        let s = { ...emptyCalendar(), qazaOwed: 3 };
        s = setFast(s, d('2026-02-20'), 'ramadan', 'missed');
        s = setFast(s, d('2026-02-21'), 'ramadan', 'kept');
        s = setFast(s, d('2026-05-04'), 'qaza', 'kept');
        s = setFast(s, d('2026-05-05'), 'qaza', 'plan');
        expect(qazaLedger(s)).toEqual({ earlier: 3, missed: 1, broken: 0, madeUp: 1, owed: 4, left: 3 });
        expect(unconfirmedFasts(s, d('2026-11-28')).length).toBe(1);
        s = setFast(s, d('2026-05-05'), 'qaza', 'off');
        expect(fastOn(s, d('2026-05-05'))).toBeNull();
    });

    it('two devices: the later change of each entry wins, so a removal does not come back', () => {
        const old = { fasts: { '2026-11-02': { k: 'sunnah', s: 'kept', at: 100 } }, notes: { '2026-11-02': { v: 'a', at: 100 } }, tasks: {} };
        const phone = { fasts: { '2026-11-02': { k: 'sunnah', s: 'off', at: 200 } }, notes: { '2026-11-02': { v: 'b', at: 50 } }, tasks: {} };
        const m = mergeCalendarStores(phone, old);
        expect(m.fasts['2026-11-02'].s).toBe('off');
        expect(m.notes['2026-11-02'].v).toBe('a');
        const saved = addTask(emptyCalendar(), d('2026-11-28'), 'from laptop');
        expect(Object.values(mergeCalendarStores(emptyCalendar(), saved).tasks).map(x => x.text)).toEqual(['from laptop']);
    });
    it('a voluntary fast that was broken is made up, a planned one that was dropped is not', () => {
        const s = { ...emptyCalendar(), fasts: { '2026-12-01': { k: 'nafl' as const, s: 'broken' as const, at: 1 }, '2026-12-03': { k: 'sunnah' as const, s: 'off' as const, at: 1 }, '2026-12-05': { k: 'qaza' as const, s: 'broken' as const, at: 1 } } };
        expect(qazaLedger(s)).toMatchObject({ broken: 1, owed: 1, left: 1 });
    });
    it('a tap marks a past day as kept, plans a coming one, and takes it back', () => {
        const today = new Date(2026, 11, 26, 12), day = (n: number) => new Date(2026, 11, n, 12);
        let s = tapDay(emptyCalendar(), day(21), today, false);
        expect(fastOn(s, day(21))).toMatchObject({ k: 'sunnah', s: 'kept' });
        expect(fastOn(tapDay(s, day(21), today, false), day(21))).toBeNull();
        expect(fastOn(tapDay(s, day(21), today, true), day(21))).toMatchObject({ k: 'qaza', s: 'kept' });
        s = tapDay(emptyCalendar(), day(28), today, true);
        expect(fastOn(s, day(28))).toMatchObject({ k: 'qaza', s: 'plan' });
        expect(fastOn(tapDay(s, day(28), today, true), day(28))).toBeNull();
        s = tapDay(tapDay(emptyCalendar(), today, today, false), today, today, false);
        expect(fastOn(s, today)).toMatchObject({ s: 'kept' });
    });
    it('Ramadan days go from kept to missed to excused, and Eid cannot be fasted', () => {
        const today = new Date(2027, 2, 20, 12), d = new Date(2027, 1, 15, 12), seen: Array<string | undefined> = [];
        let s = emptyCalendar();
        for (let i = 0; i < 4; i++) { s = tapDay(s, d, today, true); seen.push(fastOn(s, d)?.s); }
        expect(seen).toEqual(['kept', 'missed', 'excused', undefined]);
        const eid = Array.from({ length: 20 }, (_, i) => new Date(2027, 2, 1 + i, 12)).find(x => noFast(hijriOf(x)))!;
        expect(fastOn(tapDay(emptyCalendar(), eid, today, false), eid)).toBeNull();
    });
    it('make-up fasts are planned for free Mondays and Thursdays before Ramadan, no more than owed', () => {
        const today = new Date(2026, 11, 26, 12), s = setFast({ ...emptyCalendar(), qazaOwed: 3 }, new Date(2026, 11, 28, 12), 'sunnah', 'plan');
        expect(qazaDays(s, today).map(d => d.getDate())).toEqual([31, 4, 7]);
        expect(qazaDays({ ...s, qazaOwed: 40 }, new Date(2027, 0, 30, 12)).every(d => hijriOf(d)!.month !== 9)).toBe(true);
    });
});
