// The top of the Quran page: one block for today's reading, in place of the
// bookmark, the khatm rosette and the plan card that each said part of it.
//   · where the reading goes on — the surah in Arabic, the verse, the page —
//     and one button to go on;
//   · today: the pages to read (the plan's share) or read so far, each a
//     square that turns gold when marked; «Окудум» to mark;
//   · the khatm: thirty cells, one per juz, filling as pages are read, with
//     the plan's word (ahead, behind, the day it ends) and the plan itself.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Plus } from 'lucide-react';
import { dateLocale, t } from '../i18n';
import { Sheet } from '../components/ui';
import { go } from './route';
import type { Surah } from './quranData';
import { loadLastRead, loadMarkedAt, loadMode } from './quranStore';
import { juzOf, juzPages, surahAt } from './quranPages';
import { loadPractice, pagesOfDay } from './practice';
import { resumeOf } from '../utils/quranResume';
import { MUSHAF_PAGES, khatmOf, planState, type KhatmPlanShape } from '../utils/quranKhatm';
import { loadPref } from '../utils/prefs';
import { ReadSheet } from './ReadSheet';
import { KhatmPlan } from './QuranHelp';

const loadPlan = (): KhatmPlanShape | null => {
    try { return loadPref<KhatmPlanShape>('khatm') ?? (JSON.parse(localStorage.getItem('tdjamaat-khatm-plan') ?? 'null') as KhatmPlanShape | null); } catch { return null; }
};
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const shortDate = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`);

export const QuranToday: React.FC<{ index: Surah[] | null }> = ({ index }) => {
    // Marks made anywhere (the reader, another device) show at once; the
    // plan sheet changes the plan.
    const [, bump] = useState(0);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        ['tdjamaat-practice', 'tdjamaat-cloud', 'focus', 'tdjamaat-local'].forEach(e => window.addEventListener(e, on));
        return () => ['tdjamaat-practice', 'tdjamaat-cloud', 'focus', 'tdjamaat-local'].forEach(e => window.removeEventListener(e, on));
    }, []);
    const [marking, setMarking] = useState(false);
    const [planOpen, setPlanOpen] = useState(false);

    const store = loadPractice();
    const kh = khatmOf(store.pages);
    const last = loadLastRead();
    const resume = resumeOf({ opened: last, marked: loadMarkedAt(), read: kh.round });
    const byMark = resume.from === 'marked';
    const surahN = byMark ? surahAt(resume.page) : last?.surah ?? 1;
    const surah = index?.[surahN - 1];
    const page = byMark ? resume.page : last?.page ?? surah?.page ?? 1;
    const started = !!last || byMark;
    const open = () => go(byMark ? `#/quran/p/${resume.page}` : last ? (loadMode() !== 'surah' && last.page ? `#/quran/p/${last.page}` : `#/quran/${last.surah}:${last.ayah}`) : '#/quran/1');

    // Today: the plan's pages (the unread ones from where the reading goes on),
    // with those already marked today; without a plan, the pages marked today.
    const today = pagesOfDay(store);
    const plan = loadPlan();
    const ps = plan ? planState(plan, store.pages) : null;
    const planned: number[] = [];
    if (ps && !ps.done && ps.todayLeft > 0) {
        for (let k = 0, p = resume.page || page; k < MUSHAF_PAGES && planned.length < ps.todayLeft; k++, p = (p % MUSHAF_PAGES) + 1) if (!kh.round.has(p)) planned.push(p);
    }
    const chips = [...new Set([...today, ...planned])].sort((a, b) => a - b);
    const target = ps && !ps.done ? today.length + ps.todayLeft : null;
    const doneToday = target !== null && today.length >= target;

    // The khatm by juz: how much of each of the thirty is read.
    const juzFill = Array.from({ length: 30 }, (_, i) => {
        const [a, b] = juzPages(i + 1);
        let n = 0; for (let q = a; q <= b; q++) if (kh.round.has(q)) n++;
        return n / (b - a + 1);
    });
    const here = juzOf(page);
    const pct = Math.floor((kh.round.size / MUSHAF_PAGES) * 100);

    return (
        <section className="qt" aria-label={t('Бүгүнкү окуу')}>
            {/* Where the reading goes on, and the way there. */}
            <button type="button" className="qt-main" onClick={open}>
                <span className="eyebrow">{started ? t('Улантуу') : t('Баштоо')}</span>
                {surah && <span dir="rtl" lang="ar" className="quran-text qt-ar">{surah.ar}</span>}
                <span className="font-display qt-name">{surah?.name ?? ''}</span>
                <span className="qt-where tabular">
                    {byMark || !last ? t('{0}-бет · {1}-пара', page, here) : t('{0}:{1} · {2}-бет · {3}-пара', last.surah, last.ayah, page, here)}
                </span>
                <span className="qt-go">{started ? t('Окууну улантуу') : t('Окуп баштоо')}<ArrowRight className="w-4 h-4" /></span>
            </button>

            {/* Today, page by page. */}
            <div className="qt-today">
                <div className="qt-row-h">
                    <span className="eyebrow">{t('Бүгүн')}</span>
                    <span className="qt-count tabular" data-done={doneToday || undefined}>
                        {target !== null
                            ? (doneToday ? <><Check className="w-3.5 h-3.5" /> {t('бүгүнкү үлүш окулду')}</> : t('{0} / {1} бет', today.length, target))
                            : t('{0} бет окулду', today.length)}
                    </span>
                </div>
                <div className="qt-pages">
                    {chips.map(p => (
                        <button key={p} type="button" className="qt-page tabular" data-read={today.includes(p) || undefined} onClick={() => go(`#/quran/p/${p}`)} aria-label={today.includes(p) ? t('{0}-бет, окулду', p) : t('{0}-бет', p)}>{p}</button>
                    ))}
                    <button type="button" className="qt-mark" onClick={() => setMarking(true)} aria-haspopup="dialog"><Plus className="w-4 h-4" />{t('Окудум')}</button>
                </div>
            </div>

            {/* The khatm, juz by juz, and the plan. */}
            <div className="qt-khatm">
                <div className="qt-juz" aria-label={t('Хатм: {0} / {1} бет', kh.round.size, MUSHAF_PAGES)}>
                    {juzFill.map((f, i) => (
                        <button key={i} type="button" data-here={i + 1 === here || undefined} data-full={f >= 1 || undefined} onClick={() => go(`#/quran/p/${juzPages(i + 1)[0]}`)} title={t('{0}-пара', i + 1)} aria-label={t('{0}-пара', i + 1)}>
                            <i style={{ height: `${Math.round(f * 100)}%` }} />
                        </button>
                    ))}
                </div>
                <div className="qt-khatm-l">
                    <span className="tabular"><b>{t('Хатм {0}%', pct)}</b> · {kh.round.size} / {MUSHAF_PAGES}{kh.khatms.length > 0 ? ` · ${t('{0} хатм бүттү', kh.khatms.length)}` : ''}</span>
                    <button type="button" className="qt-plan" onClick={() => setPlanOpen(true)}>{plan ? t('План') : t('Хатм планы')}</button>
                </div>
                {ps && !ps.done && (
                    <p className="qt-say">
                        {t('{0} бет күнүнө', ps.perDay)} · {ps.gap >= 0
                            ? <span className="is-ok">{ps.gap > 0 ? t('Пландан {0} бет алдыдасыз', ps.gap) : t('Так план боюнча')}</span>
                            : <span className="is-behind">{t('Пландан {0} бет артта', -ps.gap)}</span>}
                        {ps.endsAt && <> · {t('ушул ылдамдык менен {0} бүтөт', shortDate(ps.endsAt))}</>}
                    </p>
                )}
            </div>

            {marking && createPortal(<ReadSheet page={resume.page || page} onClose={() => setMarking(false)} />, document.body)}
            {planOpen && createPortal(
                <Sheet title={t('Хатм планы')} onClose={() => { setPlanOpen(false); bump(n => n + 1); }} width="34rem">
                    <div className="px-5 sm:px-7 py-5"><KhatmPlan /></div>
                </Sheet>,
                document.body
            )}
        </section>
    );
};
