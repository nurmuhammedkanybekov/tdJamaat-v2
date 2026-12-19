// The khatm as a map: thirty juz, each a row of its pages, gold where read
// in the khatm now being read. A juz opens into its pages: tap one to read
// it, or (marking) to mark it read today or take a mistaken mark back. The
// juz where the reading goes on opens by itself, so the place is never lost.
import React, { useEffect, useState } from 'react';
import { BookOpen, Check, ChevronDown, PenLine } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import type { Surah } from './quranData';
import { JUZ_START, juzOf, juzPages, surahAt } from './quranPages';
import { addPages, loadPractice, savePractice } from './practice';
import { khatmOf } from '../utils/quranKhatm';
import { gapsIn } from '../utils/quranResume';
import { saveMarkedAt } from './quranStore';

/** Takes a page back from the khatm now being read (from every day it was marked since the khatm began). */
const unmarkInRound = (page: number, since: string | null) => {
    const s = loadPractice();
    const pages = { ...s.pages };
    const off = { ...s.off };
    for (const [day, list] of Object.entries(pages)) {
        if (since && day < since) continue;
        if (!list.includes(page)) continue;
        pages[day] = list.filter(p => p !== page);
        off[`p|${day}|${page}`] = Date.now();
    }
    savePractice({ ...s, pages, off });
};

export const QuranMap: React.FC<{ index: Surah[]; juzStarts: Array<[number, number]> | null; here: number }> = ({ index, juzStarts, here }) => {
    const [, bump] = useState(0);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        window.addEventListener('tdjamaat-practice', on);
        return () => window.removeEventListener('tdjamaat-practice', on);
    }, []);
    const [open, setOpen] = useState<number | null>(here ? juzOf(here) : null);
    const [marking, setMarking] = useState(false);
    const kh = khatmOf(loadPractice().pages);
    const read = kh.round;

    const tap = (p: number) => {
        if (!marking) { go(`#/quran/p/${p}`); return; }
        if (read.has(p)) unmarkInRound(p, kh.since);
        else { savePractice(addPages(loadPractice(), [p], new Date())); saveMarkedAt(p); }
    };

    return (
        <ol className="qm mt-2">
            {Array.from({ length: 30 }, (_, i) => i + 1).map(j => {
                const [a, b] = juzPages(j);
                const total = b - a + 1;
                let n = 0; for (let p = a; p <= b; p++) if (read.has(p)) n++;
                const isOpen = open === j;
                const gaps = gapsIn(read, a, b);
                const firstGap = gaps[0]?.[0];
                const start = juzStarts?.[j - 1];
                return (
                    <li key={j} className="qm-juz" data-open={isOpen || undefined} data-full={n === total || undefined} data-here={here && juzOf(here) === j ? '' : undefined}>
                        <button type="button" className="qm-row" onClick={() => setOpen(isOpen ? null : j)} aria-expanded={isOpen}>
                            <span className="qm-n font-display tabular">{j}</span>
                            <span className="qm-mid">
                                <span className="qm-title">
                                    <b className="font-display">{t('{0}-пара', j)}</b>
                                    <small>{start ? t('{0}, {1}-аяттан', index[start[0] - 1]?.name ?? '', start[1]) : index[surahAt(JUZ_START[j - 1]) - 1]?.name}</small>
                                </span>
                                {/* One tick per page: the juz at a glance. */}
                                <span className="qm-ticks" aria-hidden="true">
                                    {Array.from({ length: total }, (_, k) => <i key={k} data-on={read.has(a + k) || undefined} data-here={here === a + k || undefined} />)}
                                </span>
                            </span>
                            <span className="qm-count tabular">{n === total ? <Check className="w-4 h-4" /> : <>{n}<small>/{total}</small></>}</span>
                            <ChevronDown className="qm-chev w-4 h-4" />
                        </button>
                        {isOpen && (
                            <div className="qm-open">
                                <div className="qm-acts">
                                    {firstGap && !marking && (
                                        <button type="button" className="qm-go" onClick={() => go(`#/quran/p/${firstGap}`)}>
                                            <BookOpen className="w-4 h-4" />{n ? t('Окулбаган бет: {0}', firstGap) : t('Баштоо: {0}-бет', firstGap)}
                                        </button>
                                    )}
                                    <button type="button" className="qm-mode" data-on={marking || undefined} aria-pressed={marking} onClick={() => setMarking(m => !m)}>
                                        <PenLine className="w-4 h-4" />{marking ? t('Даяр') : t('Белгилөө')}
                                    </button>
                                </div>
                                {marking && <p className="qm-hint">{t('Окуган бетиңизди басыңыз, бүгүнкү окууга кошулат. Кайра бассаңыз, белги алынат.')}</p>}
                                <div className="qm-pages">
                                    {Array.from({ length: total }, (_, k) => {
                                        const p = a + k;
                                        return (
                                            <button key={p} type="button" className="qm-page tabular" data-on={read.has(p) || undefined} data-here={here === p || undefined}
                                                onClick={() => tap(p)} aria-pressed={marking ? read.has(p) : undefined}
                                                aria-label={read.has(p) ? t('{0}-бет, окулду', p) : t('{0}-бет', p)}>{p}</button>
                                        );
                                    })}
                                </div>
                                {n > 0 && gaps.length > 0 && (
                                    <p className="qm-gaps">{t('Окула элек: {0}', gaps.map(([x, y]) => (x === y ? `${x}` : `${x}–${y}`)).join(', '))}</p>
                                )}
                            </div>
                        )}
                    </li>
                );
            })}
            <li className="qm-foot">{t('Бул хатмда окулганы: {0} бет.', read.size)}</li>
        </ol>
    );
};
