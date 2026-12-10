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
import { ITEMS, MONTH_NAME, addAmount, currentChallenge, expectedPct, fullStreak, linesOf, overall, setFullDay, toggleDay, todayPlan } from '../utils/challenges';
import { toggleNight } from '../utils/tahajjud';
import { useTahajjud } from '../app/tahajjudStore';
import { Flame } from 'lucide-react';
import { ChallengesMissing, fetchMyChallenge, localChallenge, saveChallenge } from '../services/challengeService';
import { autoProgress } from '../app/challengeAuto';
import { loadCalendar } from '../app/fasting';
import { loadPractice } from '../app/practice';
import { dayKey, loadZikr } from '../utils/zikr';
import { cevsenOf, readToday } from '../utils/cevsen';
import { go } from '../app/route';
import { ChallengeLink, LevelMark } from './MonthChallenge';

/* What was added by hand today (pages of a book, prayers): kept on this phone
   for the day only, so a share added is shown as done until midnight. */
const ADDED = 'tdjamaat-mc-today-v1';
type Added = { k: string; month: string; n: Partial<Record<ItemKey, number>> };
const readAdded = (month: string, k: string): Partial<Record<ItemKey, number>> => {
    try { const a = JSON.parse(localStorage.getItem(ADDED) ?? 'null') as Added | null; return a && a.k === k && a.month === month ? a.n : {}; } catch { return {}; }
};
const writeAdded = (month: string, k: string, n: Partial<Record<ItemKey, number>>) => {
    try { localStorage.setItem(ADDED, JSON.stringify({ k, month, n })); } catch { /* the step shows again tomorrow anyway */ }
};

const METAL_OF: Record<string, string> = { gold: 'var(--metal-gold)', silver: 'var(--metal-silver)', bronze: 'var(--metal-bronze)' };

/** Where a step is done in the app. */
const PLACE: Partial<Record<ItemKey, string>> = { quran: '#/quran', cevsen: '#/zikr/cevsen', istighfar: '#/zikr', salawat: '#/zikr' };

export const ChallengeToday: React.FC<{ memberId: string }> = ({ memberId }) => {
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
            const auto = autoProgress(span, daily);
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
    const added = span ? readAdded(span.key, k) : {};
    const steps = live && span && c ? todayPlan(c, span, day, {
        said: { istighfar: said.istighfar ?? 0, salawat: said.salawat ?? 0 },
        pages: (loadPractice().pages[k] ?? []).length,
        sections: readToday(cevsenOf(zikr), now),
        added
    }) : [];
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
    if (cur.state !== 'now' || !c) return <ChallengeLink memberId={memberId} onOpen={open} />;

    const lines = linesOf(c, span, day);
    const pct = overall(lines), should = expectedPct(day, span.days);
    const streak = fullStreak(c.progress, day);
    const fullSet = new Set(c.progress.full ?? []);

    const act = (s: TodayStep) => {
        if (s.kind === 'read') { const to = PLACE[s.key]; if (to) go(to); return; }
        // Tahajjud: the one night log (the night before today's Fajr), read back by the app's own count.
        if (s.key === 'tahajjud') { const eve = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1); toggleTahajjud(x => toggleNight(x, dayKey(eve))); return; }
        if (s.kind === 'mark') { save({ ...c, progress: toggleDay(c.progress, s.key, day) }); return; }
        // add: today's share at once (a second tap takes it back)
        const by = s.done ? -(added[s.key] ?? 0) : s.need - s.got;
        if (!by) return;
        const next = { ...added, [s.key]: Math.max(0, (added[s.key] ?? 0) + by) };
        writeAdded(span.key, k, next);
        save({ ...c, progress: addAmount(c.progress, s.key, by) });
    };

    // Units, small and in words only where a number needs one.
    const unit = (st: TodayStep) => st.key === 'quran' || st.key === 'risale' || st.key === 'pirlanta' ? t('бет') : st.key === 'cevsen' ? t('бөлүм') : st.key === 'nafl' ? t('жолу') : '';
    return (
        <section className="mct" data-level={c.level} aria-label={t('{0} чакырыгы', MONTH_NAME[span.month]())}>
            <button type="button" className="mct-head" onClick={open} aria-label={t('{0} чакырыгы', MONTH_NAME[span.month]())}>
                <span className="mct-k eyebrow">{MONTH_NAME[span.month]()} · {t('{0}-күн', day)}</span>
                <LevelMark level={c.level} size={10} />
                {streak > 1 && <span className="mct-streak tabular" title={t('Катары менен {0} толук күн', streak)}><Flame className="w-3.5 h-3.5" strokeWidth={1.6} />{streak}</span>}
                <span className="mct-count font-display tabular" data-all={allDone || undefined}>{done}<small>/{steps.length}</small></span>
            </button>
            {allDone && <p className="mct-won" role="status">{t('Бүгүнкү тапшырма толук. Машаллах!')}</p>}
            {/* The month: a gold hairline filling, a fine tick where it should be by today. */}
            <div className="mct-meter" role="img" aria-label={t('Ай: {0}% · бүгүнкү күнгө {1}%', pct, should)}>
                <span className="mct-bar"><i style={{ width: `${pct}%` }} /><u style={{ left: `${should}%` }} /></span>
                <small className="tabular">{pct}%</small>
            </div>
            {/* The month as a path: a full day gold, today a ring, a day gone faint, the days to come a dot. */}
            <ol className="mct-path" aria-label={t('{0} толук күн', fullSet.size)}>
                {Array.from({ length: span.days }, (_, i) => i + 1).map(d => (
                    <li key={d} data-full={fullSet.has(d) || undefined} data-today={d === day || undefined} data-past={(d < day && !fullSet.has(d)) || undefined} title={t('{0}-күн', d)} />
                ))}
            </ol>
            {steps.length === 0
                ? <p className="mct-empty">{t('Айдын максаттарына жетиштиңиз.')}</p>
                : (
                    <ol className="mct-grid">
                        {steps.map(st => {
                            const mark = ITEMS[st.key].mode === 'day';
                            const fill = st.need ? Math.min(100, (st.got / st.need) * 100) : 0;
                            return (
                                <li key={st.key} data-done={st.done || undefined} data-must={(st.must && !st.done) || undefined}>
                                    <button type="button" onClick={() => act(st)} aria-pressed={st.kind !== 'read' ? st.done : undefined}
                                        aria-label={`${ITEMS[st.key].name()}: ${mark ? (st.done ? t('бүгүн белгиленди') : t('белгилөө')) : `${st.got} / ${st.need} ${unit(st)}`}`}>
                                        <span className="mct-fig">
                                            {mark
                                                ? <i className="mct-dot" aria-hidden="true" />
                                                : <><span className="mct-n font-display tabular" style={{ color: METAL_OF[c.level] }}>{st.done ? st.need : st.need - st.got}</span>{unit(st) && <small>{unit(st)}</small>}</>}
                                        </span>
                                        <span className="mct-line" aria-hidden="true"><i style={{ width: `${mark ? (st.done ? 100 : 0) : fill}%` }} /></span>
                                        <b>{ITEMS[st.key].name()}</b>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                )}
            {c.note && <p className="mct-note">«{c.note}»</p>}
        </section>
    );
};
