// My Day, in the holy months: today's milestone of the month challenge. Not
// the whole plan (that is on "My plans"), only what today asks — each goal's
// share for the day, worked out from what was left when the day began and the
// days still to come. A fast or a night is marked with one tap; pages and
// prayers are added with one tap; what the app counts by itself (the Qur'an
// reader, the Jawshan, the dhikr counter) fills in as it is done there.
// Before the month or before a level is chosen: the one line to choose it.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { t } from '../i18n';
import type { Challenge, ItemKey, TodayStep } from '../utils/challenges';
import { ITEMS, LEVEL_NAME, MONTH_NAME, addAmount, currentChallenge, expectedPct, linesOf, overall, toggleDay, todayPlan } from '../utils/challenges';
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

/** How many steps show at first: the ones that matter most today (the rest behind a tap). */
const FIRST = 5;

/** Where a step is done in the app. */
const PLACE: Partial<Record<ItemKey, string>> = { quran: '#/quran', cevsen: '#/zikr/cevsen', istighfar: '#/zikr', salawat: '#/zikr' };

const stepLine = (s: TodayStep): string => {
    const d = ITEMS[s.key];
    if (d.mode === 'day') return s.done ? t('бүгүн белгиленди') : s.must ? t('бүгүн керек') : t('бүгүн болсо жакшы');
    if (d.mode === 'daily') return `${s.got} / ${s.need}`;
    if (s.key === 'quran') return t('{0} / {1} бет', s.got, s.need);
    if (s.key === 'cevsen') return t('{0} / {1} бөлүм', s.got, s.need);
    if (s.key === 'nafl') return t('{0} / {1} жолу', s.got, s.need);
    return t('{0} / {1} бет', s.got, s.need);
};

export const ChallengeToday: React.FC<{ memberId: string }> = ({ memberId }) => {
    const now = useMemo(() => new Date(), []);
    const offset = useMemo(() => loadCalendar().offset, []);
    const cur = useMemo(() => currentChallenge(now, offset), [now, offset]);
    const span = cur?.span ?? null;
    const [c, setC] = useState<Challenge | null>(() => (span ? localChallenge(memberId, span.key) : null));
    const [off, setOff] = useState(false);
    const [tick, setTick] = useState(0);
    const [all, setAll] = useState(false);
    useEffect(() => {
        if (!span) return;
        let live = true;
        fetchMyChallenge(memberId, span.key).then(x => { if (live && x) setC(x); }).catch(e => { if (live && e instanceof ChallengesMissing) setOff(true); });
        return () => { live = false; };
    }, [memberId, span]);

    // Saving a moment after the last tap: a row of taps is one write.
    const pending = useRef<Challenge | null>(null);
    const timer = useRef(0);
    const save = useCallback((next: Challenge) => {
        setC(next);
        pending.current = next;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => { const p = pending.current; pending.current = null; if (p) saveChallenge(p).catch(() => undefined); }, 700);
    }, []);
    useEffect(() => () => { window.clearTimeout(timer.current); if (pending.current) saveChallenge(pending.current).catch(() => undefined); }, []);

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

    if (off || !cur || !span) return null;
    const open = () => go('#/house/me?jattoo');
    // Before the month, or no level yet: the line that leads to choosing.
    if (cur.state !== 'now' || !c) return <ChallengeLink memberId={memberId} onOpen={open} />;

    const day = cur.day, k = dayKey(now);
    void tick;
    const zikr = loadZikr();
    const said = zikr.days[k] ?? {};
    const added = readAdded(span.key, k);
    const steps = todayPlan(c, span, day, {
        said: { istighfar: said.istighfar ?? 0, salawat: said.salawat ?? 0 },
        pages: (loadPractice().pages[k] ?? []).length,
        sections: readToday(cevsenOf(zikr), now),
        added
    });
    const lines = linesOf(c, span, day);
    const pct = overall(lines), should = expectedPct(day, span.days);
    const done = steps.filter(s => s.done).length;

    const act = (s: TodayStep) => {
        if (s.kind === 'read') { const to = PLACE[s.key]; if (to) go(to); return; }
        if (s.kind === 'mark') { save({ ...c, progress: toggleDay(c.progress, s.key, day) }); return; }
        // add: today's share at once (a second tap takes it back)
        const by = s.done ? -(added[s.key] ?? 0) : s.need - s.got;
        if (!by) return;
        const next = { ...added, [s.key]: Math.max(0, (added[s.key] ?? 0) + by) };
        writeAdded(span.key, k, next);
        save({ ...c, progress: addAmount(c.progress, s.key, by) });
    };

    return (
        <section className="mct" data-level={c.level} aria-label={t('{0} чакырыгы', MONTH_NAME[span.month]())}>
            <button type="button" className="mct-head" onClick={open}>
                <LevelMark level={c.level} size={12} />
                <span className="min-w-0 flex-1">
                    <span className="mct-k eyebrow">{t('{0} чакырыгы', MONTH_NAME[span.month]())} · {t('{0}-күн', day)}</span>
                    <b className="font-display">{t('Бүгүнкү белес')}</b>
                </span>
                <span className="mct-count font-display tabular" data-all={(steps.length > 0 && done === steps.length) || undefined}>{done}<small> / {steps.length}</small></span>
            </button>
            <div className="mct-meter" aria-label={t('Ай: {0}% · бүгүнкү күнгө {1}%', pct, should)}>
                <span className="mct-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /><u style={{ left: `${should}%` }} /></span>
                <small className="tabular">{LEVEL_NAME[c.level]()} · {t('айдын {0}%', pct)}{pct < should ? ` · ${t('{0}% артта', should - pct)}` : ''}</small>
            </div>
            {steps.length === 0
                ? <p className="mct-empty">{t('Бүгүнкү белес аткарылды: айдын максаттарына жетиштиңиз.')}</p>
                : (
                    <ul className="mct-list">
                        {(all ? steps : steps.slice(0, FIRST)).map(s => (
                            <li key={s.key} data-done={s.done || undefined} data-must={(s.must && !s.done) || undefined}>
                                <button type="button" onClick={() => act(s)} aria-pressed={s.kind !== 'read' ? s.done : undefined}>
                                    <i className="mct-tick" aria-hidden="true">{s.done ? <Check className="w-3 h-3" strokeWidth={3} /> : s.kind === 'add' ? <Plus className="w-3 h-3" strokeWidth={2.5} /> : null}</i>
                                    <span className="mct-name">{ITEMS[s.key].name()}</span>
                                    <span className="mct-v tabular">{stepLine(s)}</span>
                                    {s.kind === 'read' && !s.done && <ChevronRight className="mct-go w-4 h-4" aria-hidden="true" />}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            {steps.length > FIRST && (
                <button type="button" className="mct-more" onClick={() => setAll(v => !v)} aria-expanded={all}>
                    {all ? t('Азыраак') : t('Дагы {0}', steps.length - FIRST)}<ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
            )}
            {c.note && <p className="mct-note">«{c.note}»</p>}
        </section>
    );
};
