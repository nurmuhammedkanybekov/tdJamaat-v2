// My Day, in the holy months: today's milestone of the month challenge. Not
// the whole plan (that is on "My plans"), only what today asks — each goal's
// share for the day, worked out from what was left when the day began and the
// days still to come. A fast or a night is marked with one tap; pages and
// prayers are added with one tap; what the app counts by itself (the Qur'an
// reader, the Jawshan, the dhikr counter) fills in as it is done there.
// Before the month or before a level is chosen: the one line to choose it.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToday } from '../hooks/useNow';
import { t } from '../i18n';
import type { Challenge, ItemKey, TodayStep } from '../utils/challenges';
import { ITEMS, MONTH_NAME, currentChallenge, handOn, setHand, fromOf, fullStreak, linesOf, overall, paceOf, setFullDay, toggleDay, todayPlan } from '../utils/challenges';
import { toggleNight } from '../utils/tahajjud';
import { useTahajjud } from '../app/tahajjudStore';
import { Check, ChevronRight, Flame, Minus, Plus } from 'lucide-react';
import { ChallengesMissing, fetchMyChallenge, localChallenge, saveChallenge } from '../services/challengeService';
import { autoProgress } from '../app/challengeAuto';
import { loadCalendar } from '../app/fasting';
import { loadPractice } from '../app/practice';
import { dayKey, loadZikr } from '../utils/zikr';
import { cevsenOf, readToday } from '../utils/cevsen';
import { go } from '../app/route';
import { ChallengeLink, LevelMark } from './MonthChallenge';

/* Today's steps in three kinds: what is marked once (a fast, a night, a prayer
   made up), today's share of an amount (pages, sections, prayers), and the
   dhikr counted on the counter. */
type Group = 'mark' | 'share' | 'dhikr';
const GROUPS: Array<{ key: Group; label: () => string }> = [
    { key: 'mark', label: () => t('Белгилөө') }, { key: 'share', label: () => t('Бүгүнкү үлүш') }, { key: 'dhikr', label: () => t('Зикир') }
];
const groupOf = (st: TodayStep): Group => (ITEMS[st.key].mode === 'amount' || ITEMS[st.key].mode === 'count' ? 'share' : st.kind === 'read' ? 'dhikr' : 'mark');

const METAL_OF: Record<string, string> = { gold: 'var(--metal-gold)', silver: 'var(--metal-silver)', bronze: 'var(--metal-bronze)' };

/** Where a step is done in the app. */
const PLACE: Partial<Record<ItemKey, string>> = { quran: '#/quran', cevsen: '#/zikr/cevsen', istighfar: '#/zikr', salawat: '#/zikr' };

/** compact: My Day's small column (the figure, the month, today's count),
 *  still keeping the day's record as the full block does. */
export const ChallengeToday: React.FC<{ memberId: string; compact?: boolean }> = ({ memberId, compact }) => {
    const now = useToday();
    const offset = useMemo(() => loadCalendar().offset, []);
    const cur = useMemo(() => currentChallenge(now, offset), [now, offset]);
    const span = cur?.span ?? null;
    const [held, setC] = useState<Challenge | null>(() => (span ? localChallenge(memberId, span.key) : null));
    // Only this month's: when the date crosses into the next month, last month's is never shown or written to.
    const c = held && span && held.month === span.key ? held : null;
    const [off, setOff] = useState(false);
    const [tick, setTick] = useState(0);
    const [, toggleTahajjud] = useTahajjud();
    useEffect(() => {
        if (!span) return;
        let live = true;
        fetchMyChallenge(memberId, span.key, dayKey(span.start)).then(x => { if (live && x) setC(x); }).catch(e => { if (live && e instanceof ChallengesMissing) setOff(true); });
        return () => { live = false; };
    }, [memberId, span]);

    // Saving a moment after the last tap: a row of taps is one write.
    const pending = useRef<Challenge | null>(null);
    const startsRef = useRef(span ? dayKey(span.start) : undefined);
    startsRef.current = span ? dayKey(span.start) : undefined;
    const timer = useRef(0);
    const save = useCallback((next: Challenge) => {
        setC(next);
        pending.current = next;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => { const p = pending.current; pending.current = null; if (p) saveChallenge(p, startsRef.current).catch(() => undefined); }, 700);
    }, []);
    useEffect(() => () => { window.clearTimeout(timer.current); if (pending.current) saveChallenge(pending.current, startsRef.current).catch(() => undefined); }, []);

    // The app's own counts (fasts, pages, dhikr, Jawshan) kept fresh while the page is open.
    useEffect(() => {
        if (!span || !c || cur?.state !== 'now') return;
        const refresh = () => {
            const daily: Partial<Record<ItemKey, number>> = {};
            for (const l of linesOf(c, span)) if (l.def.mode === 'daily') daily[l.def.key] = l.target;
            const auto = autoProgress(span, daily, fromOf(c.progress));
            if (JSON.stringify(auto) !== JSON.stringify(c.progress.auto ?? {})) save({ ...c, progress: { ...c.progress, auto } });
            setTick(x => x + 1);
        };
        refresh();
        const evs = ['tdjamaat-calendar', 'tdjamaat-practice', 'tdjamaat-zikr', 'focus'];
        evs.forEach(e => window.addEventListener(e, refresh));
        return () => evs.forEach(e => window.removeEventListener(e, refresh));
    }, [span, c, cur?.state, save]);

    // Today's steps (computed before any early return: the full-day record below is an effect).
    const live = !off && !!cur && !!span && cur.state === 'now' && !!c;
    const day = cur?.day ?? 0, k = dayKey(now);
    void tick;
    const zikr = loadZikr();
    const said = zikr.days[k] ?? {};
    const added = c ? handOn(c.progress, day) : {};
    // Read in the app today; what was written by hand comes on top (a paper mushaf, a printed Jawshan).
    const inApp: Partial<Record<ItemKey, number>> = { quran: (loadPractice().pages[k] ?? []).length, cevsen: readToday(cevsenOf(zikr), now) };
    const todayOf = (key: ItemKey) => (inApp[key] ?? 0) + (added[key] ?? 0);
    const steps = live && span && c ? todayPlan(c, span, day, {
        said: { istighfar: said.istighfar ?? 0, salawat: said.salawat ?? 0 },
        pages: todayOf('quran'),
        sections: todayOf('cevsen'),
        added
    }) : [];
    const [editing, setEditing] = useState<ItemKey | null>(null);
    const done = steps.filter(s => s.done).length;
    const allDone = steps.length > 0 && done === steps.length;
    // A day whose milestone is done in full is kept (the streak, the path, the captain's view).
    useEffect(() => {
        if (!live || !c || !day) return;
        const next = setFullDay(c.progress, day, allDone);
        if (next !== c.progress) save({ ...c, progress: next });
    }, [live, allDone, day, c, save]);

    if (off || !cur || !span) return null;
    // The month challenge has one home: the Challenges page, opened at the month.
    const open = () => go('#/challenges/month');
    // Before the month, or no level yet: the line that leads to choosing.
    if (compact && (cur.state !== 'now' || !c)) return (
        <button type="button" className="now3-col" onClick={open}>
            <span className="now3-n font-display tabular" aria-hidden="true">{cur.state === 'now' ? cur.day : cur.daysLeft}</span>
            <span className="now3-t font-display">{MONTH_NAME[span.month]()}</span>
            <span className="now3-s">{cur.state === 'now' ? t('Деңгээлиңизди тандаңыз') : t('{0} күндөн кийин башталат', cur.daysLeft)}</span>
        </button>
    );
    if (cur.state !== 'now' || !c) return <ChallengeLink memberId={memberId} onOpen={open} />;

    const lines = linesOf(c, span, day);
    // Where one should be by the end of today, and by the end of yesterday: behind only by the days that are over.
    const pct = overall(lines), should = paceOf(c.progress, day, span.days), due = paceOf(c.progress, day - 1, span.days);
    const from = fromOf(c.progress);
    const streak = fullStreak(c.progress, day);
    const fullSet = new Set(c.progress.full ?? []);

    // Today's amount as the person writes it: never below what the app itself counted today.
    const setToday = (key: ItemKey, total: number) => {
        const next = setHand(c.progress, day, key, total - (inApp[key] ?? 0));
        if (next !== c.progress) save({ ...c, progress: next });
    };
    const amount = (s: TodayStep) => ITEMS[s.key].mode === 'amount' || ITEMS[s.key].mode === 'count';
    const act = (s: TodayStep) => {
        // An amount opens its line: today's number, as much as was done.
        if (amount(s)) { setEditing(e => (e === s.key ? null : s.key)); return; }
        if (s.kind === 'read') { const to = PLACE[s.key]; if (to) go(to); return; }
        // Tahajjud: the one night log (the night before today's Fajr), read back by the app's own count.
        if (s.key === 'tahajjud') { const eve = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1); toggleTahajjud(x => toggleNight(x, dayKey(eve))); return; }
        save({ ...c, progress: toggleDay(c.progress, s.key, day) });
    };

    // Units, small and in words only where a number needs one (in the number's own plural).
    const unitN = (key: ItemKey, n: number) => (key === 'quran' || key === 'risale' || key === 'pirlanta' ? t('{0} бет', n) : key === 'cevsen' ? t('{0} бөлүм', n) : key === 'nafl' ? t('{0} жолу', n) : '');
    const unit = (key: ItemKey, n: number) => unitN(key, n).replace(/^\d+\s*/, '');
    const opened = editing ? steps.find(st => st.key === editing) ?? null : null;
    if (compact) return (
        <button type="button" className="now3-col" onClick={open}>
            <span className="now3-n font-display tabular" aria-hidden="true">{pct}<small>%</small></span>
            <span className="now3-t font-display">{MONTH_NAME[span.month]()}</span>
            <span className="now3-s tabular">{allDone ? t('Бүгүнкү үлүш толду') : t('бүгүн {0} / {1}', done, steps.length)}</span>
        </button>
    );
    return (
        <section className="mct" data-level={c.level} aria-label={t('{0} чакырыгы', MONTH_NAME[span.month]())}>
            <button type="button" className="mct-head2" onClick={open} aria-label={t('{0} чакырыгы', MONTH_NAME[span.month]())}>
                <span className="mct-head2-l">
                    <span className="mct-k eyebrow"><LevelMark level={c.level} size={9} />{t('{0} чакырыгы', MONTH_NAME[span.month]())}</span>
                    <span className="mct-day"><b className="font-display">{t('{0}-күн', day)}</b><small>{t('{0} күн калды', span.days - day)}</small>
                        {streak > 1 && <span className="mct-streak tabular" title={t('Катары менен {0} толук күн', streak)}><Flame className="w-3.5 h-3.5" strokeWidth={1.6} />{streak}</span>}</span>
                </span>
                <span className="mct-pct" data-ahead={pct >= due || undefined}><b className="font-display tabular">{pct}<small>%</small></b><small>{pct >= should ? t('пландан алдыда') : pct >= due ? t('Бүгүнкү максат: {0}%', should) : t('пландан {0}% артта', due - pct)}</small></span>
            </button>
            {allDone && <p className="mct-won" role="status">{t('Бүгүнкү тапшырма толук. Машаллах!')}</p>}
            {/* The month as a path: a full day gold, today a ring, a day gone faint, the days to come a dot. */}
            <ol className="mct-path" aria-label={t('{0} толук күн', fullSet.size)}>
                {Array.from({ length: span.days }, (_, i) => i + 1).map(d => (
                    <li key={d} data-full={fullSet.has(d) || undefined} data-today={d === day || undefined} data-past={(d < day && d >= from && !fullSet.has(d)) || undefined} data-before={d < from || undefined} title={t('{0}-күн', d)} />
                ))}
            </ol>
            {steps.length === 0
                ? <p className="mct-empty">{t('Айдын максаттарына жетиштиңиз.')}</p>
                : (
                    <div className="mct-groups">
                        <p className="mct-today">{t('Бүгүн')} <b className="tabular" data-all={allDone || undefined}>{done} / {steps.length}</b></p>
                        {GROUPS.map(g => {
                            const list = steps.filter(st => groupOf(st) === g.key);
                            if (!list.length) return null;
                            return (
                                <section key={g.key} className="mct-group">
                                    <h4 className="mct-group-h">{g.label()}</h4>
                                    <ol className="mct-grid">
                        {list.map(st => {
                            const mark = ITEMS[st.key].mode === 'day';
                            const amt = amount(st);
                            const fill = st.need ? Math.min(100, (st.got / st.need) * 100) : 0;
                            // Done: what was done (more than asked shows as more); not yet: what is left today.
                            const shown = st.done ? (amt ? todayOf(st.key) : st.got) : st.need - st.got;
                            return (
                                <li key={st.key} data-done={st.done || undefined} data-must={(st.must && !st.done) || undefined} data-open={editing === st.key || undefined}>
                                    <button type="button" onClick={() => act(st)} aria-pressed={amt ? undefined : st.kind !== 'read' ? st.done : undefined} aria-expanded={amt ? editing === st.key : undefined}
                                        aria-label={`${ITEMS[st.key].name()}: ${mark ? (st.done ? t('бүгүн белгиленди') : t('белгилөө')) : amt ? `${todayOf(st.key)} / ${unitN(st.key, st.need)}` : `${st.got} / ${st.need}`}`}>
                                        <span className="mct-fig">
                                            {mark
                                                ? <i className="mct-dot" aria-hidden="true">{st.done && <Check className="w-3 h-3" strokeWidth={3} />}</i>
                                                : <>
                                                    {st.done && <Check className="mct-ok w-3.5 h-3.5" strokeWidth={2.4} aria-hidden="true" />}
                                                    <span className="mct-n font-display tabular" style={{ color: METAL_OF[c.level] }}>{shown}</span>
                                                    {unit(st.key, shown) && <small>{unit(st.key, shown)}</small>}
                                                </>}
                                        </span>
                                        <span className="mct-line" aria-hidden="true"><i style={{ width: `${mark ? (st.done ? 100 : 0) : fill}%` }} /></span>
                                        <b>{ITEMS[st.key].name()}</b>
                                    </button>
                                </li>
                            );
                        })}
                                    </ol>
                                </section>
                            );
                        })}
                    </div>
                )}
            {opened && <TodayAmount key={opened.key} item={opened.key} total={todayOf(opened.key)} inApp={inApp[opened.key] ?? 0} need={opened.need} unit={n => unit(opened.key, n)}
                onSet={n => setToday(opened.key, n)} onClose={() => setEditing(null)} />}
            {from > 1 && <p className="mct-note">{t('{0}-күндөн тартып: максаттар калган күндөргө ылайыкталды.', from)}</p>}
            {c.note && <p className="mct-note">«{c.note}»</p>}
        </section>
    );
};

/** One amount for today, written as it was: the steppers move by a few, the
 *  field takes any number; what the app counted itself (pages read in the
 *  reader, sections in the Jawshan) is the least it can be. */
const STEP: Partial<Record<ItemKey, number>> = { quran: 1, cevsen: 1, nafl: 1, risale: 5, pirlanta: 5 };
const TodayAmount: React.FC<{ item: ItemKey; total: number; inApp: number; need: number; unit: (n: number) => string; onSet: (n: number) => void; onClose: () => void }> = ({ item, total, inApp, need, unit, onSet, onClose }) => {
    const [v, setV] = useState(String(total));
    useEffect(() => { setV(String(total)); }, [total]);
    const step = STEP[item] ?? 1;
    const set = (n: number) => { const x = Math.max(inApp, Math.min(100000, Math.round(n))); setV(String(x)); onSet(x); };
    const commit = () => { const n = Number(v); if (Number.isFinite(n)) set(n); else setV(String(total)); };
    const reader = PLACE[item];
    return (
        <div className="mct-amt" role="group" aria-label={ITEMS[item].name()}>
            <div className="mct-amt-row">
                <span className="mct-amt-k">{ITEMS[item].name()} · {t('бүгүн')}</span>
                <span className="mct-amt-step">
                    <button type="button" onClick={() => set(total - step)} disabled={total <= inApp} aria-label={t('Азайтуу')}><Minus className="w-4 h-4" /></button>
                    <input type="number" inputMode="numeric" min={inApp} max={100000} value={v} onChange={e => setV(e.target.value)} onBlur={commit}
                        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} className="font-display tabular" aria-label={t('Бүгүн канча')} />
                    <button type="button" onClick={() => set(total + step)} aria-label={t('Көбөйтүү')}><Plus className="w-4 h-4" /></button>
                </span>
                <span className="mct-amt-u">{unit(Number(v) || 0)}</span>
            </div>
            <div className="mct-amt-foot">
                {total < need && <button type="button" className="mct-amt-share" onClick={() => set(need)}>{t('Бүгүнкү үлүш: {0}', need)}</button>}
                {inApp > 0 && <span>{t('Колдонмодо: {0}', inApp)}</span>}
                {reader && <a href={reader} className="mct-amt-go">{t('Окуу')}<ChevronRight className="w-3.5 h-3.5" /></a>}
                <button type="button" className="mct-amt-done" onClick={onClose}>{t('Даяр')}</button>
            </div>
        </div>
    );
};
