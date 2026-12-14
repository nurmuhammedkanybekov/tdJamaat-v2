// Куран. The contents (surahs or juz, a search that understands «бакара»,
// «baqara» or «2:255», where you stopped, saved ayahs) and the reader:
// ayah by ayah with the meaning under each, or the mushaf's continuous text.
// The Arabic is the King Fahd Complex's text in its own typeface; the meaning
// is a published translation (quranData.ts). Nothing is typed in by hand.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Bookmark, BookmarkCheck, Check, FileText, Repeat, ScrollText, ChevronLeft, ChevronRight, Copy, Languages, MoreHorizontal, Play, Search, X } from 'lucide-react';
import { recite, reciteRepeat, useRecitation } from './recitation';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame, Problem, Waiting } from './AppFrame';
import { go } from './route';
import { useWakeLock } from './useWakeLock';
import type { Ayah, Rendering, Surah } from './quranData';
import { QuranGoTo } from './QuranGoTo';
import { basmalaOf, cachedIndex, cachedSurah, cachedTajweed, cachedTranslit, loadIndex, loadJuz, loadSurah, loadTajweed, loadTranslation, loadTranslit, plainMeaning, sourceNote, translationLang, withoutNumber, type TajweedRanges } from './quranData';
import { TajweedVerse } from './QuranTajweed';
import { PageMark, ReaderDock, ReaderSettings, ReaderTop } from './QuranChrome';
import { useImmersive, usePaperTone, useQuranView, useReadPages } from './quranView';
import { useTajweed } from './useTajweed';
import { useTranslit } from './useTranslit';
import type { PageFlow, ReadMode } from './quranStore';
import { isMarked, loadFlow, loadLastRead, loadMarkedAt, loadMarks, loadMode, loadSize, saveFlow, parseRef, saveLastRead, saveMode, saveSize, searchKey, toggleMark } from './quranStore';
import { SURAH_PAGES, juzOf, juzPages, surahAt } from './quranPages';
import { loadPractice, pagesOn } from './practice';
import { ReadSheet } from './ReadSheet';
import { createPortal } from 'react-dom';
import { KhatmPlan, TajweedSheet } from './QuranHelp';
import { QuranMap } from './QuranMap';
import { resumeOf } from '../utils/quranResume';
import { MUSHAF_PAGES, khatmOf } from '../utils/quranKhatm';

const useIndex = () => {
    const [index, setIndex] = useState<Surah[] | null>(cachedIndex());
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => { if (!index) loadIndex().then(setIndex).catch(() => setFailed(true)); }, [index, attempt]);
    return { index, failed, retry: () => { setFailed(false); setAttempt(n => n + 1); } };
};

const placeName = (s: Surah) => (s.place === 'makkah' ? t('Мекке') : t('Мадина'));

/** A number in the eight-pointed star of the mushaf (۞, two squares). */
const Diamond: React.FC<{ n: number | string; size?: number }> = ({ n, size = 36 }) => (
    <span className="q-star tabular" style={{ width: size, height: size, fontSize: size > 30 ? '0.84rem' : '0.72rem' }}>
        <svg viewBox="0 0 40 40" aria-hidden="true"><rect x="8.5" y="8.5" width="23" height="23" /><rect x="8.5" y="8.5" width="23" height="23" transform="rotate(45 20 20)" /></svg>
        <span>{n}</span>
    </span>
);

// ---------------------------------------------------------------------------
// Contents
// ---------------------------------------------------------------------------
const Contents: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const { index, failed, retry } = useIndex();
    const [tab, setTab] = useState<'surah' | 'juz' | 'saved'>('surah');
    const [juz, setJuz] = useState<Array<[number, number]> | null>(null);
    const [q, setQ] = useState('');
    const last = loadLastRead();
    const marks = loadMarks();
    // Where the reading goes on: after the pages last marked read, or the
    // place last opened, whichever was later (src/utils/quranResume).
    const resume = resumeOf({ opened: last, marked: loadMarkedAt(), read: khatmOf(loadPractice().pages).round });
    const byMark = resume.from === 'marked';
    const resumeSurah = byMark ? surahAt(resume.page) : last?.surah ?? 1;
    useEffect(() => { if (tab === 'juz' && !juz) loadJuz().then(setJuz).catch(() => undefined); }, [tab, juz]);

    const ref = parseRef(q);
    const shown = useMemo(() => {
        const s = q.trim();
        if (!index || !s) return index ?? [];
        if (ref) return index.filter(x => x.n === ref.surah);
        const key = searchKey(s);
        return index.filter(x => (key.length > 0 && searchKey(x.name).includes(key)) || x.ar.includes(s));
    }, [index, q, ref]);
    const total = index?.length ?? 114;
    const [tajweed, setTajweed] = useState(false);
    const [mode, setMode] = useState<ReadMode>(loadMode);

    return (
        <AppFrame page="quran" title={t('Куран')} sub={t('{0} сүрө · 30 пара · {1} бет', total, 604)} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[46rem] mx-auto">
                {/* Where I stopped: a bookmark ribbon, the surah's own name in Arabic,
                    and how far through the 604 pages of the mushaf that is. */}
                <section className="q-mark">
                    <span className="q-ribbon" aria-hidden="true" />
                    <button onClick={() => go(byMark ? `#/quran/p/${resume.page}` : last ? (loadMode() !== 'surah' && last.page ? `#/quran/p/${last.page}` : `#/quran/${last.surah}:${last.ayah}`) : '#/quran/1')} className="q-mark-main">
                        <span className="eyebrow" style={{ color: 'var(--gold)' }}>{last || byMark ? t('Улантуу') : t('Баштоо')}</span>
                        {index && <span dir="rtl" lang="ar" className="quran-text q-mark-ar">{index[resumeSurah - 1]?.ar}</span>}
                        <span className="font-display q-mark-name">{byMark ? index?.[resumeSurah - 1]?.name ?? '' : last?.name ?? index?.[0]?.name ?? ''}</span>
                        <span className="text-[0.85rem]" style={{ color: 'var(--text-muted)' }}>
                            {byMark ? t('{0}-пара · {1}-бет: окула элек биринчи бет', juzOf(resume.page), resume.page)
                                : last ? t('{0}-сүрө, {1}-аят', last.surah, last.ayah) : index ? `${placeName(index[0])} · ${t('{0} аят', index[0].ayahs)}` : ''}
                        </span>
                    </button>
                    {byMark && last && (last.page ?? 0) !== resume.page && (
                        <button type="button" className="q-mark-alt" onClick={() => go(`#/quran/${last.surah}:${last.ayah}`)}>
                            {t('Акыркы ачылган: {0}, {1}-аят', last.name, last.ayah)}
                        </button>
                    )}
                    {(byMark || last?.page) && (() => {
                        const pg = byMark ? resume.page : last!.page!;
                        return (
                            <div className="q-progress" aria-label={t('{0}-бет, 604 беттен', pg)}>
                                <span className="q-progress-line"><i style={{ width: `${(pg / 604) * 100}%` }} /><b style={{ left: `${(pg / 604) * 100}%` }} /></span>
                                <span className="q-progress-l tabular"><span>1</span><span style={{ color: 'var(--gold)' }}>{t('{0}-бет', pg)}</span><span>604</span></span>
                            </div>
                        );
                    })()}
                    {/* Two ways on from here, as two leaves of one spread: the
                        mushaf's pages, and the record of what was read. */}
                    <KhatmRing page={byMark ? resume.page : last?.page ?? 0} />
                </section>
                <KhatmPlan />
                {/* How a surah opens: chosen here once, changed any time while reading (Aa). */}
                <div className="q-modes" role="radiogroup" aria-label={t('Окуу түрү')}>
                    {([['page', t('Бет'), FileText], ['surah', t('Сүрө'), ScrollText], ['mushaf', t('Мусхаф'), BookOpen]] as const).map(([m, l, Icon]) => (
                        <button key={m} type="button" role="radio" aria-checked={mode === m} data-on={mode === m || undefined} onClick={() => { saveMode(m); setMode(m); }}>
                            <Icon className="w-4 h-4" strokeWidth={1.6} />{l}
                        </button>
                    ))}
                </div>
                <div className="q-tools">
                    <button type="button" className="q-tool" onClick={() => setTajweed(true)}>{t('Тажвид эрежелери')}<ChevronRight className="w-3.5 h-3.5" /></button>
                </div>
                {tajweed && <TajweedSheet onClose={() => setTajweed(false)} />}

                <label className="relative block mt-6">
                    <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                    <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Сүрөнүн аты, номери же 2:255')} aria-label={t('Издөө')} inputMode="search" className="w-full pl-7 pr-8 py-3 text-[1.05rem] bg-transparent outline-none" style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--text-primary)' }} />
                    {q && <button onClick={() => setQ('')} aria-label={t('Тазалоо')} className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center" style={{ color: 'var(--text-muted)' }}><X className="w-4 h-4" /></button>}
                </label>
                {ref?.ayah && index && ref.ayah <= (index[ref.surah - 1]?.ayahs ?? 0) && (
                    <button onClick={() => go(`#/quran/${ref.surah}:${ref.ayah}`)} className="row-link w-full text-left py-3.5 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border)', color: 'var(--gold)' }}>
                        <span className="flex-1">{t('{0}, {1}-аятка өтүү', index[ref.surah - 1].name, ref.ayah)}</span><ChevronRight className="w-4 h-4" />
                    </button>
                )}

                {!q && (
                    <div className="jattoo-kinds mt-6" role="tablist">
                        {([['surah', t('Сүрөлөр')], ['juz', t('Паралар')], ['saved', t('Сакталгандар')]] as const).map(([k, label]) => (
                            <button key={k} role="tab" aria-selected={tab === k} data-on={tab === k || undefined} onClick={() => setTab(k)}>{label}{k === 'saved' && marks.length > 0 ? ` · ${marks.length}` : ''}</button>
                        ))}
                    </div>
                )}

                {failed && <Problem onRetry={retry} />}
                {!index && !failed && <Waiting />}

                {index && (q || tab === 'surah') && (
                    <ol className="mt-2 q-cols">
                        {shown.map(s => (
                            <li key={s.n} style={{ borderBottom: '1px solid var(--border)' }}>
                                <button onClick={() => go(`#/quran/${s.n}`)} className="row-link w-full text-left py-3.5 px-1 flex items-center gap-4">
                                    <Diamond n={s.n} />
                                    <span className="flex-1 min-w-0 pl-1">
                                        <span className="block font-display text-[1.25rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{s.name}</span>
                                        <span className="block text-[0.78rem] mt-0.5" style={{ color: 'var(--text-muted)' }}>{placeName(s)} · {t('{0} аят', s.ayahs)} · {t('{0}-бет', s.page)}</span>
                                    </span>
                                    <span dir="rtl" lang="ar" className="quran-text text-[1.55rem]" style={{ color: 'var(--text-primary)' }}>{s.ar}</span>
                                </button>
                            </li>
                        ))}
                        {shown.length === 0 && <li className="py-10 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Табылган жок')}</li>}
                    </ol>
                )}

                {index && !q && tab === 'juz' && <QuranMap index={index} juzStarts={juz} here={resume.page} />}

                {index && !q && tab === 'saved' && (
                    marks.length ? (
                        <ol className="mt-2">
                            {marks.map(m => (
                                <li key={`${m.surah}:${m.ayah}`} style={{ borderBottom: '1px solid var(--border)' }}>
                                    <button onClick={() => go(`#/quran/${m.surah}:${m.ayah}`)} className="row-link w-full text-left py-3.5 px-1 flex items-center gap-4">
                                        <BookmarkCheck className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--gold)' }} />
                                        <span className="flex-1 min-w-0 font-display text-[1.2rem]" style={{ color: 'var(--text-primary)' }}>{m.name} <span className="tabular" style={{ color: 'var(--text-muted)' }}>{m.surah}:{m.ayah}</span></span>
                                        <ChevronRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                                    </button>
                                </li>
                            ))}
                        </ol>
                    ) : <p className="py-10 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Аяттын номерин басып сактасаңыз, ушул жерге чогулат.')}</p>
                )}

                <p className="text-[0.78rem] italic mt-8 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {sourceNote()}
                </p>
            </div>
        </AppFrame>
    );
};

// ---------------------------------------------------------------------------
// Reader
// ---------------------------------------------------------------------------
const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };

/** What can be done with one ayah: listen from it, keep it, read its
 *  meaning, copy it — a card over the dock, each action named. */
const AyahActions: React.FC<{ surah: Surah; ayah: number; text: string; meaning?: string; onMeaning?: () => void; onClose: () => void }> = ({ surah, ayah, text, meaning, onMeaning, onClose }) => {
    const [marked, setMarked] = useState(() => isMarked(surah.n, ayah));
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        const close = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [onClose]);
    return (
        <div className="qx" role="dialog" aria-label={`${surah.name} ${surah.n}:${ayah}`}>
            <div className="qx-in">
                <div className="qx-h">
                    <span className="font-display qx-name">{surah.name}</span>
                    <span className="tabular qx-ref">{surah.n}:{ayah}</span>
                    <button type="button" className="qr-ic" onClick={onClose} aria-label={t('Жабуу')}><X className="w-4 h-4" /></button>
                </div>
                <div className="qx-acts">
                    <button type="button" onClick={() => { recite(surah.n, ayah); onClose(); }}><Play className="w-5 h-5" /><span>{t('Угуу')}</span></button>
                    <button type="button" onClick={() => { reciteRepeat(surah.n, ayah, 3); onClose(); }} title={t('Ушул аятты үч жолу угуу (жаттоо үчүн)')}><Repeat className="w-5 h-5" /><span>{t('3 жолу')}</span></button>
                    <button type="button" onClick={() => setMarked(toggleMark({ surah: surah.n, ayah, name: surah.name }))} aria-pressed={marked} data-on={marked || undefined}>
                        {marked ? <BookmarkCheck className="w-5 h-5" /> : <Bookmark className="w-5 h-5" />}<span>{marked ? t('Сакталды') : t('Сактоо')}</span>
                    </button>
                    {onMeaning && <button type="button" onClick={onMeaning}><Languages className="w-5 h-5" /><span>{t('Мааниси')}</span></button>}
                    <button type="button" data-on={copied || undefined} onClick={async () => { setCopied(await copy(`${withoutNumber(text)}\n\n${meaning ?? ''}\n— ${surah.name} ${surah.n}:${ayah}`.replace(/\n\n\n/, '\n\n'))); }}>
                        {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}<span>{copied ? t('Көчүрүлдү') : t('Көчүрүү')}</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

const Footnote: React.FC<{ text: string }> = ({ text }) => {
    const [open, setOpen] = useState(false);
    return (
        <div className="mt-1">
            <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} className="hit text-[0.66rem] tracking-[0.18em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: open ? 'var(--gold)' : 'var(--text-muted)' }}>{t('Түшүндүрмө')}</button>
            {open && <p className="mt-1.5 pl-3 text-[0.86em] leading-relaxed whitespace-pre-line" style={{ borderLeft: '2px solid var(--gold-dim)', color: 'var(--text-secondary)' }}>{text}</p>}
        </div>
    );
};


/** The ayah at the top of the screen (the reading position). */
const topAyah = (): HTMLElement | null => {
    const marks = [...document.querySelectorAll<HTMLElement>('[data-ayah]')];
    return marks.find(m => m.getBoundingClientRect().bottom > 110) ?? marks[marks.length - 1] ?? null;
};

/** The ayah being recited stays in sight and in gold. */
const useFollowVoice = () => {
    const rec = useRecitation();
    useEffect(() => {
        document.querySelectorAll('.is-reciting').forEach(el => el.classList.remove('is-reciting'));
        if (!rec.surah || !rec.ayah) return;
        const el = [...document.querySelectorAll<HTMLElement>(`[data-ayah="${rec.ayah}"]`)].find(e => Number(e.dataset.surah) === rec.surah);
        if (!el) return;
        el.classList.add('is-reciting');
        if (rec.playing) {
            const r = el.getBoundingClientRect();
            if (r.top < 120 || r.bottom > window.innerHeight - 110) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
    }, [rec.surah, rec.ayah, rec.playing]);
};

/** "Окудум": pages count only when the reader says so, not by scrolling past
 *  them. Shows whether the open page is marked and how many today; opens the
 *  sheet to mark this page, a range, a juz or a surah. */
// A verse to show and light up once the mushaf page that holds it is drawn
// (coming from the meaning view, a search, a dua's reference…).
const FLASH = 'tdjamaat-quran-flash';
const flashAt = (surah: number, ayah: number) => { try { sessionStorage.setItem(FLASH, `${surah}:${ayah}`); } catch { /* not critical */ } };
const useFlash = (ready: unknown) => {
    useEffect(() => {
        if (!ready) return;
        let at: string | null = null;
        try { at = sessionStorage.getItem(FLASH); } catch { /* not critical */ }
        if (!at) return;
        const [s0, a0] = at.split(':');
        const el = document.querySelector<HTMLElement>(`[data-surah="${s0}"][data-ayah="${a0}"]`);
        if (!el) return;
        try { sessionStorage.removeItem(FLASH); } catch { /* not critical */ }
        const run = () => { el.scrollIntoView({ block: 'center' }); el.classList.add('ayah-flash'); window.setTimeout(() => el.classList.remove('ayah-flash'), 2400); };
        (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(run), run);
    }, [ready]);
};


/** On the Quran's first page: today's pages, and the way to mark what was
 *  read (also from a paper mushaf). */
/** The khatm as a rosette: thirty arcs, one for each juz, filling gold as
 *  its pages are read; a diamond where the reader stopped; the page in the
 *  middle. Under it two words: open the mushaf, mark today's reading. */
const KhatmRing: React.FC<{ page: number }> = ({ page }) => {
    const [, bump] = useState(0);
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        window.addEventListener('tdjamaat-practice', on);
        return () => window.removeEventListener('tdjamaat-practice', on);
    }, []);
    const store = loadPractice();
    const today = pagesOn(store);
    // The khatm now being read: the pages marked since the last khatm closed.
    const kh = khatmOf(store.pages);
    const read = kh.round;
    const R = 84, gap = 2.2;
    const arc = (a0: number, a1: number, r: number) => {
        const p = (a: number) => { const rad = (a - 90) * Math.PI / 180; return `${(100 + r * Math.cos(rad)).toFixed(2)},${(100 + r * Math.sin(rad)).toFixed(2)}`; };
        return `M${p(a0)} A${r},${r} 0 0 1 ${p(a1)}`;
    };
    const here = page ? juzOf(page) : 0;
    const at = page ? ((page - 1) / 604) * 360 : 0;
    const pos = (() => { const rad = (at - 90) * Math.PI / 180; return [100 + R * Math.cos(rad), 100 + R * Math.sin(rad)]; })();
    return (
        <div className="kr">
            <button type="button" className="kr-ring" onClick={() => go(`#/quran/m/${page || 1}`)} aria-label={t('Мусхаф')}>
                <svg viewBox="0 0 200 200" aria-hidden="true">
                    <circle cx="100" cy="100" r="96" className="kr-out" />
                    <circle cx="100" cy="100" r="70" className="kr-in" />
                    {Array.from({ length: 30 }, (_, i) => {
                        const [a2, b2] = juzPages(i + 1);
                        let n = 0; for (let q = a2; q <= b2; q++) if (read.has(q)) n++;
                        const f = n / (b2 - a2 + 1);
                        const a0 = i * 12 + gap / 2, a1 = (i + 1) * 12 - gap / 2;
                        return (
                            <g key={i}>
                                <path d={arc(a0, a1, R)} className="kr-seg" />
                                {f > 0 && <path d={arc(a0, a0 + (a1 - a0) * f, R)} className={`kr-fill ${f >= 1 ? 'is-full' : ''}`} />}
                                {i + 1 === here && <path d={arc(a0, a1, R + 7)} className="kr-here" />}
                            </g>
                        );
                    })}
                    {[0, 90, 180, 270].map(a => <rect key={a} x="97.5" y="-1" width="5" height="5" transform={`rotate(${a} 100 100) rotate(45 100 1.5)`} className="kr-pin" />)}
                    {page > 0 && <rect x={pos[0] - 4.5} y={pos[1] - 4.5} width="9" height="9" transform={`rotate(45 ${pos[0]} ${pos[1]})`} className="kr-mark" />}
                </svg>
                <span className="kr-mid">
                    <b className="font-display tabular">{page || 1}</b>
                    <small>{t('{0}-пара', here || 1)}</small>
                </span>
            </button>
            <div className="kr-acts">
                <button type="button" onClick={() => go(`#/quran/m/${page || 1}`)}>{t('Мусхаф')}</button>
                <i aria-hidden="true" />
                <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog">{t('Окудум')}{today > 0 && <em className="tabular"> · {today}</em>}</button>
            </div>
            <div className="kr-khatm tabular">{t('хатм {0}%', Math.floor((read.size / MUSHAF_PAGES) * 100))}{kh.khatms.length > 0 && <span className="kr-count"> · {t('{0} хатм бүттү', kh.khatms.length)}</span>}</div>
            {open && createPortal(<ReadSheet page={page} onClose={() => setOpen(false)} />, document.body)}
        </div>
    );
};


// ---------------------------------------------------------------------------
// One verse, as Бет and Сүрө show it: its number, the Arabic, the
// transcription and the meaning, each shown or not by the reader's choice.
// ---------------------------------------------------------------------------
interface Extras { meaning: Record<string, Rendering[]>; tl: Record<number, string[]>; taj: Record<number, TajweedRanges[]> }

/** The meaning, transcription and tajweed of the surahs on screen, loaded only when shown. */
const useExtras = (surahs: number[], want: { tr: boolean; tl: boolean; taj: boolean }): Extras => {
    const key = [...new Set(surahs)].join(',');
    const lang = translationLang();
    const [meaning, setMeaning] = useState<Record<string, Rendering[]>>({});
    const [tl, setTl] = useState<Record<number, string[]>>(() => Object.fromEntries(surahs.map(n => [n, cachedTranslit(n)]).filter(([, r]) => r)));
    const [taj, setTaj] = useState<Record<number, TajweedRanges[]>>(() => Object.fromEntries(surahs.map(n => [n, cachedTajweed(n)]).filter(([, r]) => r)));
    useEffect(() => {
        let on = true;
        const list = key ? key.split(',').map(Number) : [];
        if (want.tr) list.forEach(n => loadTranslation(n, lang).then(r => { if (on) setMeaning(x => (x[`${lang}:${n}`] ? x : { ...x, [`${lang}:${n}`]: r })); }).catch(() => undefined));
        if (want.tl) list.forEach(n => loadTranslit(n).then(r => { if (on) setTl(x => (x[n] ? x : { ...x, [n]: r })); }).catch(() => undefined));
        if (want.taj) list.forEach(n => loadTajweed(n).then(r => { if (on) setTaj(x => (x[n] ? x : { ...x, [n]: r })); }).catch(() => undefined));
        return () => { on = false; };
    }, [key, lang, want.tr, want.tl, want.taj]);
    return { meaning, tl, taj };
};
const meaningOf = (ex: Extras, surah: number, ayah: number): Rendering | undefined => ex.meaning[`${translationLang()}:${surah}`]?.[ayah - 1];

/** Learning by heart: the verse's first word, the rest veiled until a tap;
 *  the verse's number stays in sight. */
const MemoVerse: React.FC<{ text: string; size: number }> = ({ text, size }) => {
    const [open, setOpen] = useState(false);
    const num = /[\s\u00a0]*[\u0660-\u0669]+\s*$/.exec(text);
    const body = num ? text.slice(0, num.index) : text;
    const cut = body.indexOf(' ');
    const first = cut > 0 ? body.slice(0, cut) : body;
    const rest = cut > 0 ? body.slice(cut) : '';
    return (
        <p dir="rtl" lang="ar" className="quran-text qa-ar qa-memo" style={{ fontSize: `${size}rem` }}>
            <button type="button" className="qa-memo-b" onClick={() => setOpen(v => !v)} aria-pressed={open} aria-label={open ? t('Аятты жашыруу') : t('Аятты көрсөтүү')}>
                {first}<span className={open ? '' : 'qa-veil'}>{rest}</span>{num ? num[0] : ''}
            </button>
        </p>
    );
};

const AyahRow: React.FC<{
    surah: number; ayah: number; text: string; page: number; sajda: boolean; ex: Extras; size: number;
    show: { ar: boolean; tr: boolean; tl: boolean; taj: boolean; memo?: boolean }; onPick: () => void; divider?: React.ReactNode; anchor?: boolean; picked?: boolean;
}> = ({ surah, ayah, text, page, sajda, ex, size, show, onPick, divider, anchor, picked }) => {
    const memo = !!show.memo;
    const m = show.tr ? meaningOf(ex, surah, ayah) : undefined;
    const tl = show.tl ? ex.tl[surah]?.[ayah - 1] : undefined;
    const taj = show.taj ? ex.taj[surah]?.[ayah - 1] : undefined;
    const kept = isMarked(surah, ayah);
    return (
        <li id={anchor ? `a${ayah}` : undefined} data-ayah={ayah} data-surah={surah} data-page={page} className="ayah-row">
            {divider}
            <div className={`qa ${picked ? 'is-picked' : ''}`}>
                <button type="button" onClick={onPick} className="qa-ref" aria-expanded={!!picked} aria-label={t('{0}-аят: угуу, сактоо, көчүрүү', ayah)}>
                    <Diamond n={ayah} size={30} />
                    <span className="tabular qa-ref-t">{surah}:{ayah}</span>
                    {kept && <BookmarkCheck className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />}
                    <MoreHorizontal className="w-4 h-4 qa-more" />
                </button>
                {show.ar && (memo
                    ? <MemoVerse text={text} size={size} />
                    : <p dir="rtl" lang="ar" className="quran-text qa-ar" style={{ fontSize: `${size}rem` }}>{taj ? <TajweedVerse text={text} ranges={taj} /> : text}</p>)}
                {tl && <p className="q-translit" lang="ar-Latn" dir="ltr">{tl}</p>}
                {sajda ? <div className="sajda-line"><b>۩</b>{t('Тиловат саждасы: бул аятты окуган же уккан адамга бир сажда вожиб.')}</div> : null}
                {m && (
                    <div className={`qa-tr ${show.ar ? '' : 'is-alone'}`} style={{ fontSize: `${show.ar ? Math.max(0.95, Math.min(1.3, size * 0.55)) : Math.max(1.05, Math.min(1.5, size * 0.66))}rem` }} lang={translationLang()}>
                        <p>{m[0].split(/(\[\d+\])/).map((part, k) => (/^\[\d+\]$/.test(part) ? <sup key={k} className="q-fn-mark">{part.slice(1, -1)}</sup> : part))}</p>
                        {m[1] && <Footnote text={m[1]} />}
                    </div>
                )}
            </div>
        </li>
    );
};

/** A surah's head, as in a mushaf: its name in a frame, then the basmala. */
const SurahHead: React.FC<{ surah: Surah; basmala: string | null; size?: number; compact?: boolean }> = ({ surah, basmala, size, compact }) => (
    <>
        <header className={`surah-head text-center ${compact ? 'my-5' : 'mb-6'}`}>
            <div className="surah-head-frame">
                <div dir="rtl" lang="ar" className="quran-text text-[2rem] sm:text-[2.3rem] leading-tight" style={{ color: 'var(--gold)' }}>سُورَةُ {surah.ar}</div>
                <div className="text-[0.78rem] mt-1" style={{ color: 'var(--text-muted)' }}>{surah.n}. {surah.name} · {placeName(surah)} · {t('{0} аят', surah.ayahs)}</div>
            </div>
        </header>
        {basmala && <p dir="rtl" lang="ar" className="quran-text text-center mb-5" style={{ fontSize: size ? `${size}rem` : '1em', color: 'var(--text-primary)' }}>{basmala}</p>}
    </>
);

const resized = (s: number, by: number) => { const next = Math.min(3.2, Math.max(1.2, Math.round((s + by) * 10) / 10)); saveSize(next); return next; };

// ---------------------------------------------------------------------------
// Сүрө: a whole surah, verse by verse
// ---------------------------------------------------------------------------
const Reader: React.FC<{ n: number; at: number | null; theme: Theme; onToggleTheme: () => void }> = ({ n, at, theme, onToggleTheme }) => {
    const { index } = useIndex();
    const surah = index?.[n - 1];
    const [ayahs, setAyahs] = useState<Ayah[] | null>(cachedSurah(n));
    const [view] = useQuranView();
    const [taj] = useTajweed();
    const [tl] = useTranslit();
    const show = { ar: view.ar, tr: view.tr, tl, taj: taj && view.ar && !view.memo, memo: view.memo && view.ar };
    const ex = useExtras([n], { tr: show.tr, tl: show.tl, taj: show.taj });
    const [basmala, setBasmala] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [size, setSize] = useState(loadSize);
    const [picked, setPicked] = useState<number | null>(null);
    const [where, setWhere] = useState<{ ayah: number; page: number; juz: number }>({ ayah: 1, page: 0, juz: 0 });
    const [goto, setGoto] = useState(false);
    const [settings, setSettings] = useState(false);
    const startAt = useRef<number | null>(at ?? (loadLastRead()?.surah === n ? loadLastRead()!.ayah : null));
    const placed = useRef<number | null>(null);
    const chrome = useImmersive(true);
    usePaperTone(view.tone === 'paper');
    useWakeLock();
    useFollowVoice();

    useEffect(() => {
        let alive = true;
        setFailed(false);
        Promise.all([loadSurah(n), loadSurah(1)])
            .then(([rows, fatiha]) => { if (alive) { setAyahs(rows); setBasmala(basmalaOf(fatiha)); } })
            .catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; };
    }, [n, attempt]);

    // Return to the place asked for (or where the reader stopped); then
    // remember the ayah at the top.
    const ready = !!ayahs && !!surah;
    useEffect(() => {
        if (!ready) return;
        // The jump happens once per surah: a later run of this effect (the
        // surah's data arriving again) must not throw the reader back to the top.
        const first = placed.current !== n;
        placed.current = n;
        const resume = first ? startAt.current : null;
        if (first) startAt.current = null;
        if (first) window.scrollTo(0, 0);
        if (resume && resume > 1) {
            const jump = () => {
                const el = document.getElementById(`a${resume}`);
                el?.scrollIntoView({ block: 'start' });
                if (at) { el?.classList.add('ayah-flash'); window.setTimeout(() => el?.classList.remove('ayah-flash'), 2400); }
            };
            (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(jump), jump);
        }
        let timer = 0;
        const onScroll = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                const top = topAyah();
                if (!top) return;
                const ayah = Number(top.dataset.ayah), page = Number(top.dataset.page);
                setWhere({ ayah, page, juz: ayahs![ayah - 1]?.[2] ?? 0 });
                saveLastRead({ surah: n, ayah, name: surah!.name, page });
            }, 300);
        };
        if (first) {
            const a = ayahs![(resume ?? 1) - 1];
            setWhere({ ayah: resume ?? 1, page: a?.[1] ?? 0, juz: a?.[2] ?? 0 });
            saveLastRead({ surah: n, ayah: resume ?? 1, name: surah!.name, page: a?.[1] });
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => { window.removeEventListener('scroll', onScroll); window.clearTimeout(timer); };
    }, [ready, n, surah, at, ayahs]);

    const switchMode = (m: ReadMode) => {
        saveMode(m);
        if (m === 'surah') return;
        // The same verse, on its page.
        flashAt(n, where.ayah);
        go(`#/quran/p/${where.page || surah?.page || 1}`);
    };
    const pick = useCallback((i: number) => setPicked(p => (p === i ? null : i)), []);
    const progress = surah ? Math.round((where.ayah / surah.ayahs) * 100) : 0;

    return (
        <AppFrame page="quran" title={surah?.name ?? t('Куран')} back="#/quran" theme={theme} onToggleTheme={onToggleTheme} ownBar bare backdrop="none">
            <h1 className="sr-only">{surah ? `${surah.n}. ${surah.name}` : t('Куран')}</h1>
            {goto && index && <QuranGoTo index={index} pagesMode={false} page={where.page} onClose={() => setGoto(false)} />}
            {settings && <ReaderSettings mode="surah" onMode={switchMode} size={size} onResize={by => setSize(s => resized(s, by))} theme={theme} onToggleTheme={onToggleTheme} onClose={() => setSettings(false)} />}
            <ReaderTop hidden={chrome.hidden} left={where.juz ? t('{0}-пара', where.juz) : ''} ar={surah?.ar} title={surah?.name ?? ''}
                sub={surah ? <>{surah.n}:{where.ayah}</> : undefined} count={where.page ? t('{0}-бет', where.page) : undefined} line={progress / 100}
                onTitle={() => setGoto(true)} onSettings={() => setSettings(true)} />
            <div className="qr-stage">
                {failed && <Problem onRetry={() => setAttempt(a => a + 1)} />}
                {!ayahs && !failed && <Waiting />}
                {ayahs && surah && (
                    <article className="max-w-[46rem] mx-auto pb-10">
                        <div className="qa-pills tabular">
                            <span>{placeName(surah)}</span><span>{t('{0} аят', surah.ayahs)}</span><span>{t('{0}-бет', surah.page)}</span><span>{t('{0}-пара', ayahs[0][2])}</span>
                        </div>
                        <SurahHead surah={surah} basmala={surah.basmala ? basmala : null} size={size} />
                        <ol>
                            {ayahs.map(([text, page, juz, sajda], i) => {
                                const newPage = i > 0 && ayahs[i - 1][1] !== page;
                                const newJuz = i > 0 && ayahs[i - 1][2] !== juz;
                                return (
                                    <AyahRow key={i} anchor surah={n} ayah={i + 1} text={text} page={page} sajda={!!sajda} ex={ex} size={size} show={show} picked={picked === i} onPick={() => pick(i)}
                                        divider={newPage ? <div className="quran-page" dir="ltr">{newJuz ? t('{0}-пара', juz) + ' · ' : ''}{t('{0}-бет', page)}</div> : undefined} />
                                );
                            })}
                        </ol>

                        {/* The end of the surah: the next one, as a mushaf turns its page. */}
                        <div className="mt-10 pt-6 text-center" style={{ borderTop: '1px solid var(--gold-dim)' }}>
                            {n < 114 && index && (
                                <button onClick={() => go(`#/quran/${n + 1}`)} className="row-link inline-flex flex-col items-center px-6 py-3">
                                    <span className="eyebrow">{t('Кийинки сүрө')}</span>
                                    <span className="font-display text-[1.5rem] mt-1" style={{ color: 'var(--text-primary)' }}>{index[n].n}. {index[n].name}</span>
                                </button>
                            )}
                            <p className="text-[0.75rem] italic mt-6" style={{ color: 'var(--text-muted)' }}>{sourceNote()}</p>
                        </div>
                    </article>
                )}
            </div>

            {picked !== null && surah && ayahs ? (
                <AyahActions key={picked} surah={surah} ayah={picked + 1} text={ayahs[picked][0]} meaning={meaningOf(ex, n, picked + 1) ? plainMeaning(meaningOf(ex, n, picked + 1)![0]) : undefined} onClose={() => setPicked(null)} />
            ) : (
                <ReaderDock hidden={chrome.hidden} page={where.page} label={surah ? `${n}:${where.ayah}` : ''} onLabel={() => setGoto(true)} tajweedKey={show.taj}
                    next={n < 114 ? () => go(`#/quran/${n + 1}`) : undefined} nextLabel={t('Кийинки сүрө')}
                    prev={n > 1 ? () => go(`#/quran/${n - 1}`) : undefined} prevLabel={t('Мурунку сүрө')}
                    listenFrom={() => ({ surah: n, ayah: where.ayah || 1 })} />
            )}
        </AppFrame>
    );
};

// ---------------------------------------------------------------------------
// Бет and Мусхаф: the mushaf's 604 pages
// ---------------------------------------------------------------------------
let pagesCache: Array<[number, number]> | null = null;
const loadPages = async () => pagesCache ?? (pagesCache = await (await fetch('/quran/pages.json')).json() as Array<[number, number]>);

interface PageLine { surah: number; ayah: number; text: string; juz: number; sajda: boolean }
/** The ayahs on mushaf page `p` (1…604). */
const pageContent = async (p: number): Promise<PageLine[]> => {
    const pages = await loadPages();
    const [s0, a0] = pages[p - 1];
    const end = pages[p]; // first ayah of the next page
    const out: PageLine[] = [];
    let s = s0, a = a0;
    for (;;) {
        if (end && s === end[0] && a === end[1]) break;
        const rows = await loadSurah(s);
        if (a > rows.length) { if (s >= 114) break; s += 1; a = 1; continue; }
        out.push({ surah: s, ayah: a, text: rows[a - 1][0], juz: rows[a - 1][2], sajda: !!rows[a - 1][3] });
        if (!end && s === 114 && a === rows.length) break;
        a += 1;
    }
    return out;
};

/** On a touch screen the mushaf is read, not tapped: a tap shows or hides
 *  the frame, a long press opens the verse. With a mouse a click opens it. */
const COARSE = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

const MushafPage: React.FC<{ p: number; lines: PageLine[]; index: Surah[]; basmala: string | null; size: number; onPick: (l: PageLine) => void; onTap?: () => void; leaf?: 'next' | 'prev' | 'still'; fit?: boolean; picked?: string; read?: 'today' | 'round' }> = ({ p, lines, index, basmala, size, onPick, onTap, leaf, fit, picked, read }) => {
    const first = lines[0];
    const [taj] = useTajweed();
    const surahs = [...new Set(lines.map(l => l.surah))];
    const ex = useExtras(surahs, { tr: false, tl: false, taj });
    const sheet = useRef<HTMLElement>(null);
    const lineOf = (el: Element | null) => {
        const a = el?.closest<HTMLElement>('[data-ayah]');
        return a ? lines.find(l => l.surah === Number(a.dataset.surah) && l.ayah === Number(a.dataset.ayah)) ?? null : null;
    };

    // The page made to fit the screen: the largest text with which the whole
    // page stands between the bar and the dock.
    const tajLoaded = surahs.every(n => !taj || ex.taj[n]);
    useLayoutEffect(() => {
        const el = sheet.current, body = el?.querySelector<HTMLElement>('.quran-body'), stage = el?.closest<HTMLElement>('.qr-stage');
        if (!el || !body) return;
        if (!fit || !stage) { body.style.fontSize = `${size}rem`; return; }
        const run = () => {
            const cs = getComputedStyle(stage);
            const room = window.innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
            let lo = 0.9, hi = 2.6;
            for (let i = 0; i < 10; i += 1) {
                const mid = (lo + hi) / 2;
                body.style.fontSize = `${mid}rem`;
                if (el.offsetHeight <= room) lo = mid; else hi = mid;
            }
            body.style.fontSize = `${Math.floor(lo * 100) / 100}rem`;
        };
        run();
        let alive = true;
        document.fonts?.ready.then(() => { if (alive) run(); });
        window.addEventListener('resize', run);
        return () => { alive = false; window.removeEventListener('resize', run); };
    }, [fit, size, lines, tajLoaded]);

    // A tap or a long press, told apart (touch screens).
    const press = useRef<{ x: number; y: number; timer: number; fired: boolean } | null>(null);
    const onPointerDown = (e: React.PointerEvent) => {
        if (!COARSE) return;
        const target = e.target as Element;
        const timer = window.setTimeout(() => {
            if (!press.current) return;
            const l = lineOf(target);
            if (l) { press.current.fired = true; try { navigator.vibrate?.(12); } catch { /* not critical */ } onPick(l); }
        }, 480);
        press.current = { x: e.clientX, y: e.clientY, timer, fired: false };
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const s = press.current;
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) { window.clearTimeout(s.timer); press.current = null; }
    };
    const onPointerUp = () => {
        const s = press.current; press.current = null;
        if (!s) return;
        window.clearTimeout(s.timer);
        if (!s.fired) onTap?.();
    };
    const onClick = (e: React.MouseEvent) => { if (COARSE) return; const l = lineOf(e.target as Element); if (l) onPick(l); };

    return (
        <section ref={sheet} className={`mushaf-sheet ${leaf ? `is-leaf turn-${leaf}` : ''} ${fit ? 'is-fit' : ''}`} data-sheet={p} data-read={read} aria-label={t('{0}-бет', p)}>
            {/* A page read: a gold ribbon today, a gold corner for this khatm. */}
            {read && <span className="mushaf-read" aria-label={read === 'today' ? t('Бүгүн окулду') : t('Бул хатмда окулган')} title={read === 'today' ? t('Бүгүн окулду') : t('Бул хатмда окулган')} />}
            <div className="mushaf-head">
                <span>{first ? index[first.surah - 1].name : ''}</span>
                <span>{first ? t('{0}-пара', first.juz) : ''}</span>
            </div>
            <div dir="rtl" lang="ar" className="quran-text quran-body" style={{ color: 'var(--text-primary)' }}
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { if (press.current) window.clearTimeout(press.current.timer); press.current = null; }}
                onClick={onClick} onContextMenu={e => { if (COARSE) e.preventDefault(); }}>
                {lines.map(l => (
                    <React.Fragment key={`${l.surah}:${l.ayah}`}>
                        {l.ayah === 1 && <span className="block" dir="ltr"><SurahHead surah={index[l.surah - 1]} basmala={index[l.surah - 1].basmala ? basmala : null} compact /></span>}
                        <span data-ayah={l.ayah} data-surah={l.surah} data-page={p} className={`mushaf-ayah ${picked === `${l.surah}:${l.ayah}` ? 'is-picked' : ''}`}>{taj && ex.taj[l.surah]?.[l.ayah - 1] ? <TajweedVerse text={l.text} ranges={ex.taj[l.surah][l.ayah - 1]} /> : l.text} </span>
                    </React.Fragment>
                ))}
            </div>
            <div className="mushaf-foot"><Diamond n={p} size={fit ? 26 : 30} /></div>
        </section>
    );
};

/** Pages one at a time, like a book: a swipe, the arrows or the dock turn
 *  them. As in a mushaf, the next page comes from the left. */
const useLeaf = (start: number) => {
    const [cur, setCur] = useState(start);
    const [dir, setDir] = useState<'next' | 'prev' | 'still'>('still');
    const [cache, setCache] = useState<Record<number, PageLine[]>>({});
    const [failed, setFailed] = useState(false);
    const fetchPage = useCallback((p: number) => {
        if (p < 1 || p > 604) return;
        pageContent(p).then(lines => setCache(c => (c[p] ? c : { ...c, [p]: lines }))).catch(() => setFailed(true));
    }, []);
    useEffect(() => { fetchPage(cur); fetchPage(cur + 1); fetchPage(cur - 1); fetchPage(cur + 2); fetchPage(cur - 2); }, [cur, fetchPage]);
    const turn = useCallback((p: number) => {
        const to = Math.min(604, Math.max(1, p));
        setCur(c => { if (to !== c) setDir(to > c ? 'next' : 'prev'); return to; });
        window.scrollTo({ top: 0 });
    }, []);
    return { cur, dir, lines: cache[cur] ?? null, linesOf: (p: number) => cache[p] ?? null, failed, retry: () => { setFailed(false); fetchPage(cur); }, turn };
};

/** A first look at the mushaf on a phone: how it is turned and opened. */
const HINT = 'tdjamaat-mushaf-hint';
const useFirstHint = (on: boolean) => {
    const [show, setShow] = useState(false);
    useEffect(() => {
        if (!on) return;
        let n = 0;
        try { n = Number(localStorage.getItem(HINT) ?? 0); localStorage.setItem(HINT, String(n + 1)); } catch { /* not critical */ }
        if (n >= 3) return;
        setShow(true);
        const id = window.setTimeout(() => setShow(false), 5200);
        return () => window.clearTimeout(id);
    }, [on]);
    return show;
};

const PagesReader: React.FC<{ start: number; initial: 'page' | 'mushaf'; theme: Theme; onToggleTheme: () => void }> = ({ start, initial, theme, onToggleTheme }) => {
    const { index } = useIndex();
    const [mode, setModeState] = useState<'page' | 'mushaf'>(initial);
    const [flow, setFlowState] = useState<PageFlow>(loadFlow);
    const [view] = useQuranView();
    const [taj] = useTajweed();
    const [tl] = useTranslit();
    const [sheets, setSheets] = useState<Array<{ p: number; lines: PageLine[] }>>([]);
    const [basmala, setBasmala] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [size, setSize] = useState(loadSize);
    const [picked, setPicked] = useState<PageLine | null>(null);
    const [where, setWhere] = useState({ p: start, surah: 1, ayah: 1, juz: 1 });
    const [goto, setGoto] = useState(false);
    const [settings, setSettings] = useState(false);
    const loading = useRef(false);
    const bottom = useRef<HTMLDivElement>(null);
    const leaf = useLeaf(start);
    const mushaf = mode === 'mushaf';
    // Бет is always a page at a time; the mushaf as a book or as one scroll.
    const single = !mushaf || flow === 'page';
    const fit = mushaf && single && view.fit;
    // A wide screen shows two facing pages, as an open mushaf: the odd page on
    // the right, the even one on the left; a turn moves two pages.
    const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1100px)').matches);
    useEffect(() => {
        const mq = window.matchMedia('(min-width: 1100px)');
        const on = () => setWide(mq.matches);
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    const spread = mushaf && single && wide;
    const right = spread ? (leaf.cur % 2 === 0 ? leaf.cur - 1 : leaf.cur) : leaf.cur;
    const step = spread ? 2 : 1;
    const rightLines = leaf.linesOf(right) ?? leaf.lines;
    const chrome = useImmersive(true);
    const hint = useFirstHint(mushaf && !!COARSE);
    usePaperTone(view.tone === 'paper');
    useWakeLock();
    useFollowVoice();

    const show = { ar: view.ar, tr: view.tr, tl, taj: taj && view.ar && !view.memo, memo: view.memo && view.ar };
    const pageSurahs = !mushaf && leaf.lines ? leaf.lines.map(l => l.surah) : [];
    const ex = useExtras(pageSurahs, { tr: show.tr, tl: show.tl, taj: show.taj });

    const add = useCallback(async (p: number, before = false) => {
        if (p < 1 || p > 604 || loading.current) return;
        loading.current = true;
        try {
            const lines = await pageContent(p);
            setSheets(cur => (cur.some(x => x.p === p) ? cur : before ? [{ p, lines }, ...cur] : [...cur, { p, lines }]));
        } catch { setFailed(true); }
        finally { loading.current = false; }
    }, []);

    useEffect(() => { loadSurah(1).then(f => setBasmala(basmalaOf(f))).catch(() => undefined); }, []);
    useEffect(() => { if (!single) add(start); }, [single, start, add]);

    // The next page arrives before the reader reaches the end of this one.
    const last = sheets[sheets.length - 1]?.p ?? start;
    useEffect(() => {
        const el = bottom.current;
        if (!el || single) return;
        const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) add(last + 1); }, { rootMargin: '1200px 0px' });
        io.observe(el);
        return () => io.disconnect();
        // A new observer after each page reports at once if the end is still near.
    }, [last, sheets.length, add, single]);

    const remember = useCallback((p: number, surah: number, ayah: number, juz: number) => {
        if (!index) return;
        setWhere({ p, surah, ayah, juz });
        saveLastRead({ surah, ayah, name: index[surah - 1].name, page: p });
        // Only a page's own address is kept up to date: once the reader has
        // gone elsewhere (a surah, the contents), the address is not taken back.
        const h = window.location.hash;
        if (/^#\/quran\/[pm]\/\d+$/.test(h) && h !== `#/quran/p/${p}`) window.history.replaceState(null, '', `#/quran/p/${p}`);
    }, [index]);

    // Where the reader is: remembered, shown in the bar and the address.
    useEffect(() => {
        if (single && mushaf) return;
        let timer = 0;
        const onScroll = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                const top = topAyah();
                if (!top) return;
                const p = Number(top.dataset.page), s = Number(top.dataset.surah), a = Number(top.dataset.ayah);
                const l = (single ? leaf.lines : sheets.find(x => x.p === p)?.lines)?.find(x => x.surah === s && x.ayah === a);
                remember(p, s, a, l?.juz ?? where.juz);
            }, 300);
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => { window.removeEventListener('scroll', onScroll); window.clearTimeout(timer); };
    }, [remember, single, mushaf, leaf.lines, sheets, where.juz]);

    // One long scroll: the place is the first page until the reader scrolls.
    const firstSheetLines = sheets.find(x => x.p === start)?.lines ?? null;
    useEffect(() => {
        if (single || !firstSheetLines?.length) return;
        remember(start, firstSheetLines[0].surah, firstSheetLines[0].ayah, firstSheetLines[0].juz);
    }, [single, firstSheetLines, start, remember]);

    // One page at a time: the open page is the place.
    useEffect(() => {
        if (!single || !rightLines?.length) return;
        remember(right, rightLines[0].surah, rightLines[0].ayah, rightLines[0].juz);
    }, [single, right, rightLines, remember]);

    // Listening turns the page: when the voice reaches the next page, it opens.
    const rec = useRecitation();
    useEffect(() => {
        if (!single || !rec.playing || !rec.surah || !rec.ayah) return;
        const on = (p: number) => leaf.linesOf(p)?.some(l => l.surah === rec.surah && l.ayah === rec.ayah);
        const shown = spread ? [right, right + 1] : [leaf.cur];
        if (shown.some(on)) return;
        if (on(right + step) || (spread && on(right + step + 1))) leaf.turn(right + step);
    }, [rec.surah, rec.ayah, rec.playing, single, spread, right, step, leaf]);

    // The arrow keys turn the page (the left one forward, as in a mushaf).
    useEffect(() => {
        if (!single) return;
        const on = (e: KeyboardEvent) => {
            if ((e.target as HTMLElement)?.closest('input, textarea, select')) return;
            if (e.key === 'ArrowLeft') leaf.turn(right + step);
            if (e.key === 'ArrowRight') leaf.turn(right - step);
        };
        window.addEventListener('keydown', on);
        return () => window.removeEventListener('keydown', on);
    }, [single, leaf, right, step]);

    // A swipe: from left to right brings the next page.
    const touch = useRef<{ x: number; y: number } | null>(null);
    const onTouchStart = (e: React.TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
    const onTouchEnd = (e: React.TouchEvent) => {
        const s0 = touch.current; touch.current = null;
        if (!s0) return;
        const dx = e.changedTouches[0].clientX - s0.x, dy = e.changedTouches[0].clientY - s0.y;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        leaf.turn(right + (dx > 0 ? step : -step));
    };

    const setFlow = (f: PageFlow) => {
        saveFlow(f); setFlowState(f);
        if (f === 'page') leaf.turn(where.p);
        else { setSheets([]); add(where.p); }
    };
    const switchMode = (m: ReadMode) => {
        saveMode(m);
        if (m === 'surah') { go(`#/quran/${where.surah}:${where.ayah}`); return; }
        setModeState(m);
        setPicked(null);
        if (m === 'page' && !single) leaf.turn(where.p);
        if (m === 'mushaf' && flow === 'scroll') { setSheets([]); add(where.p); }
        window.scrollTo({ top: 0 });
    };
    const firstSheet = sheets[0]?.p ?? start;
    const jump = (p: number) => (single ? leaf.turn(p) : (setSheets([]), go(`#/quran/p/${Math.min(604, Math.max(1, p))}`)));
    const shownP = single ? right : where.p;
    useFlash(single ? leaf.lines : sheets.length);

    const surahName = index?.[where.surah - 1]?.name ?? '';
    // The page's place in its juz, as the line under the bar shows it.
    const inJuz = (() => { const [a, b] = juzPages(juzOf(shownP)); return { at: shownP - a + 1, of: b - a + 1 }; })();
    const read = useReadPages();
    const readOf = (p: number): 'today' | 'round' | undefined => (read.today.has(p) ? 'today' : read.round.has(p) ? 'round' : undefined);
    const pageLabel = spread ? `${right}–${Math.min(604, right + 1)}` : String(shownP);
    const pick = (l: PageLine) => setPicked(p => (p && p.surah === l.surah && p.ayah === l.ayah ? null : l));
    const pickedKey = picked ? `${picked.surah}:${picked.ayah}` : undefined;

    return (
        <AppFrame page="quran" title={t('{0}-бет', shownP)} back="#/quran" theme={theme} onToggleTheme={onToggleTheme} ownBar bare backdrop="none">
            <h1 className="sr-only">{t('{0}-бет', shownP)}</h1>
            {goto && index && <QuranGoTo index={index} pagesMode page={shownP} onClose={() => setGoto(false)} />}
            {settings && <ReaderSettings mode={mode} onMode={switchMode} size={size} onResize={by => setSize(s => resized(s, by))} flow={mushaf ? flow : undefined} onFlow={setFlow} theme={theme} onToggleTheme={onToggleTheme} onClose={() => setSettings(false)} />}
            <ReaderTop hidden={chrome.hidden} left={t('{0}-пара', where.juz)} ar={index?.[where.surah - 1]?.ar} title={surahName} sub={t('{0}-бет', pageLabel)}
                count={`${inJuz.at}/${inJuz.of}`} line={inJuz.at / inJuz.of} onTitle={() => setGoto(true)} onSettings={() => setSettings(true)} />
            {single ? (
                <div className={`qr-stage ${fit ? 'is-fit' : ''} ${mushaf ? 'is-mushaf' : ''}`}>
                    {leaf.failed && <Problem onRetry={leaf.retry} />}
                    {!leaf.lines && !leaf.failed && <Waiting />}
                    {index && leaf.lines && (
                        <div className={`${spread ? 'max-w-[84rem] leaf-spread' : mushaf && fit ? 'max-w-[40rem]' : 'max-w-[46rem]'} mx-auto leaf-stage`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                            {!mushaf ? (
                                <div key={leaf.cur} className={`qp turn-${leaf.dir}`}>
                                    <ol>
                                        {leaf.lines.map((l, i) => (
                                            <React.Fragment key={`${l.surah}:${l.ayah}`}>
                                                {l.ayah === 1 && <li className="list-none"><SurahHead surah={index[l.surah - 1]} basmala={index[l.surah - 1].basmala && view.ar ? basmala : null} size={size} compact={i > 0} /></li>}
                                                <AyahRow surah={l.surah} ayah={l.ayah} text={l.text} page={leaf.cur} sajda={l.sajda} ex={ex} size={size} show={show} picked={pickedKey === `${l.surah}:${l.ayah}`} onPick={() => pick(l)} />
                                            </React.Fragment>
                                        ))}
                                    </ol>
                                    {/* The end of the page: mark it read, then the next. */}
                                    <div className="qp-end">
                                        <span className="qp-end-n"><Diamond n={leaf.cur} size={30} /></span>
                                        <PageMark page={leaf.cur} big />
                                        {readOf(leaf.cur) === 'round' && <p className="qp-end-note">{t('Бул бет ушул хатмда окулган. Кайра белгилесеңиз, бүгүнкү окууга кошулат.')}</p>}
                                        {leaf.cur < 604
                                            ? <button type="button" className="qp-next" onClick={() => leaf.turn(leaf.cur + 1)}><ChevronLeft className="w-4 h-4" />{t('Кийинки бет')} <span className="tabular">{leaf.cur + 1}</span></button>
                                            : <p className="text-center text-[0.85rem] italic" style={{ color: 'var(--text-muted)' }}>{t('Курандын акыры. Аллах кабыл кылсын.')}</p>}
                                    </div>
                                </div>
                            ) : spread ? (
                                <div className="leaf-pair">
                                    {leaf.linesOf(right) && <MushafPage key={right} p={right} read={readOf(right)} lines={leaf.linesOf(right)!} index={index} basmala={basmala} size={size} onPick={pick} onTap={chrome.toggle} picked={pickedKey} leaf={leaf.dir} fit={fit} />}
                                    {right + 1 <= 604 && leaf.linesOf(right + 1) && <MushafPage key={right + 1} p={right + 1} read={readOf(right + 1)} lines={leaf.linesOf(right + 1)!} index={index} basmala={basmala} size={size} onPick={pick} onTap={chrome.toggle} picked={pickedKey} leaf={leaf.dir} fit={fit} />}
                                </div>
                            ) : <MushafPage key={leaf.cur} p={leaf.cur} read={readOf(leaf.cur)} lines={leaf.lines} index={index} basmala={basmala} size={size} onPick={pick} onTap={chrome.toggle} picked={pickedKey} leaf={leaf.dir} fit={fit} />}
                        </div>
                    )}
                </div>
            ) : (
                <div className="qr-stage">
                    {failed && <Problem onRetry={() => { setFailed(false); add(last + 1); }} />}
                    {!sheets.length && !failed && <Waiting />}
                    {index && sheets.length > 0 && (
                        <div className="max-w-[46rem] mx-auto pb-10">
                            {firstSheet > 1 && (
                                <div className="text-center mb-4">
                                    <button className="text-[0.72rem] tracking-[0.18em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }} onClick={() => add(firstSheet - 1, true)}>{t('Мурунку барак')}</button>
                                </div>
                            )}
                            {sheets.map(s => <MushafPage key={s.p} p={s.p} read={readOf(s.p)} lines={s.lines} index={index} basmala={basmala} size={size} onPick={pick} onTap={chrome.toggle} picked={pickedKey} />)}
                            <div ref={bottom} className="h-px" />
                            {last >= 604 && <p className="text-center text-[0.8rem] italic mt-8" style={{ color: 'var(--text-muted)' }}>{t('Курандын акыры. Аллах кабыл кылсын.')}</p>}
                        </div>
                    )}
                </div>
            )}
            {hint && mushaf && <p className="qr-hint" role="status">{single ? t('Барактоо үчүн сүрүңүз. Аятты ачуу үчүн басып туруңуз.') : t('Аятты ачуу үчүн басып туруңуз.')}</p>}
            {picked && index ? (
                <AyahActions key={`${picked.surah}:${picked.ayah}`} surah={index[picked.surah - 1]} ayah={picked.ayah} text={picked.text}
                    meaning={!mushaf && meaningOf(ex, picked.surah, picked.ayah) ? plainMeaning(meaningOf(ex, picked.surah, picked.ayah)![0]) : undefined}
                    onMeaning={mushaf ? () => { flashAt(picked.surah, picked.ayah); switchMode('page'); } : undefined}
                    onClose={() => setPicked(null)} />
            ) : (
                <ReaderDock hidden={chrome.hidden} page={shownP} label={pageLabel} onLabel={() => setGoto(true)} tajweedKey={taj && (mushaf || view.ar)}
                    next={shownP + step <= 604 ? () => jump(right + step) : undefined} nextLabel={t('Кийинки бет')}
                    prev={shownP > 1 ? () => jump(right - step) : undefined} prevLabel={t('Мурунку бет')}
                    listenFrom={() => ({ surah: where.surah, ayah: where.ayah })} />
            )}
        </AppFrame>
    );
};

export const QuranPage: React.FC<{ arg: string | null; sub?: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg, sub, theme, onToggleTheme }) => {
    if (arg === 'p' || arg === 'm') {
        const p = Number(sub);
        const start = Number.isInteger(p) && p >= 1 && p <= 604 ? p : 1;
        // A page asked for opens as Бет when that is the way chosen, else as
        // the mushaf; #/quran/m/… is always the mushaf (the khatm rosette).
        return <PagesReader key={`${arg}${start}`} start={start} initial={arg === 'm' || loadMode() !== 'page' ? 'mushaf' : 'page'} theme={theme} onToggleTheme={onToggleTheme} />;
    }
    // #/quran/2:255, and the same written #/quran/2/255.
    const ref = arg ? parseRef(`${arg.replace(':', ' ')}${sub && /^\d+$/.test(sub) && !arg.includes(':') ? ` ${sub}` : ''}`) : null;
    if (ref && loadMode() !== 'surah') return <ToMushaf key={`${ref.surah}:${ref.ayah ?? ''}`} surah={ref.surah} ayah={ref.ayah} theme={theme} onToggleTheme={onToggleTheme} />;
    return ref
        ? <Reader key={`${ref.surah}:${ref.ayah ?? ''}`} n={ref.surah} at={ref.ayah} theme={theme} onToggleTheme={onToggleTheme} />
        : <Contents theme={theme} onToggleTheme={onToggleTheme} />;
};

/** A surah or a verse asked for while reading by pages: its page, the verse lit. */
const ToMushaf: React.FC<{ surah: number; ayah: number | null; theme: Theme; onToggleTheme: () => void }> = ({ surah, ayah, theme, onToggleTheme }) => {
    const [page, setPage] = useState<number | null>(null);
    useEffect(() => {
        let alive = true;
        loadSurah(surah).then(rows => {
            if (!alive) return;
            const a = Math.min(Math.max(1, ayah ?? 1), rows.length);
            if (ayah) flashAt(surah, a);
            const p = rows[a - 1][1];
            window.history.replaceState(null, '', `#/quran/p/${p}`);
            setPage(p);
        }).catch(() => { if (alive) setPage(SURAH_PAGES[surah - 1]?.[0] ?? 1); });
        return () => { alive = false; };
    }, [surah, ayah]);
    return page ? <PagesReader key={page} start={page} initial={loadMode() === 'page' ? 'page' : 'mushaf'} theme={theme} onToggleTheme={onToggleTheme} /> : <Waiting />;
};
