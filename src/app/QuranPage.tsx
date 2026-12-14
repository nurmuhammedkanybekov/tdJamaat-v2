// Куран. The contents (surahs or juz, a search that understands «бакара»,
// «baqara» or «2:255», where you stopped, saved ayahs) and the reader:
// ayah by ayah with the meaning under each, or the mushaf's continuous text.
// The Arabic is the King Fahd Complex's text in its own typeface; the meaning
// is a published translation (quranData.ts). Nothing is typed in by hand.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ScrollText, Bookmark, GalleryVertical, BookmarkCheck, Check, ChevronLeft, ChevronDown, ChevronRight, Copy, Hash, Loader2, Minus, Pause, Play, Plus, Search, X } from 'lucide-react';
import { RECITERS, loadReciter, recite, saveReciter, stopRecitation, useRecitation } from './recitation';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame, Problem, Waiting } from './AppFrame';
import { go } from './route';
import { useWakeLock } from './useWakeLock';
import type { Ayah, Rendering, Surah } from './quranData';
import { QuranGoTo } from './QuranGoTo';
import { basmalaOf, cachedIndex, cachedSurah, cachedTajweed, cachedTranslit, loadIndex, loadJuz, loadSurah, loadTajweed, loadTranslation, loadTranslit, plainMeaning, sourceNote, translationLang, withoutNumber, type TajweedRanges } from './quranData';
import { TajweedSwitch, TajweedVerse } from './QuranTajweed';
import { useTajweed } from './useTajweed';
import { useTranslit } from './useTranslit';
import type { PageFlow, ReadMode } from './quranStore';
import { isMarked, loadFlow, loadLastRead, loadMarkedAt, loadMarks, loadMode, loadSize, saveFlow, parseRef, saveLastRead, saveMode, saveSize, searchKey, toggleMark } from './quranStore';
import { SURAH_PAGES, juzOf, juzPages, surahAt } from './quranPages';
import { loadPractice, pageReadToday, pagesOn } from './practice';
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

    return (
        <AppFrame page="quran" title={t('Куран')} sub={t('{0} сүрө · 30 пара · {1} бет', total, 604)} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[46rem] mx-auto">
                {/* Where I stopped: a bookmark ribbon, the surah's own name in Arabic,
                    and how far through the 604 pages of the mushaf that is. */}
                <section className="q-mark">
                    <span className="q-ribbon" aria-hidden="true" />
                    <button onClick={() => go(byMark ? `#/quran/p/${resume.page}` : last ? (loadMode() === 'pages' && last.page ? `#/quran/p/${last.page}` : `#/quran/${last.surah}:${last.ayah}`) : '#/quran/1')} className="q-mark-main">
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

/** What can be done with one ayah: listen from it, keep it, copy it. */
const AyahActions: React.FC<{ surah: Surah; ayah: number; text: string; meaning?: string; onClose: () => void }> = ({ surah, ayah, text, meaning, onClose }) => {
    const [marked, setMarked] = useState(() => isMarked(surah.n, ayah));
    const [copied, setCopied] = useState(false);
    return (
        <div className="fixed left-0 right-0 bottom-0 z-40 page-gutter animate-fade-up" role="dialog" aria-label={t('{0}:{1}', surah.n, ayah)} style={{ paddingBottom: 'max(0.8rem, env(safe-area-inset-bottom))', paddingTop: '0.8rem', backgroundColor: 'var(--surface)', borderTop: '1px solid var(--gold)', boxShadow: 'var(--shadow-lift)' }}>
            <div className="mx-auto max-w-[46rem] flex items-center gap-2">
                <span className="flex-1 min-w-0 font-display text-[1.15rem] truncate" style={{ color: 'var(--text-primary)' }}>{surah.name} <span className="tabular" style={{ color: 'var(--gold)' }}>{surah.n}:{ayah}</span></span>
                <button className="btn btn-ghost" onClick={() => { recite(surah.n, ayah); onClose(); }} aria-label={t('Ушул аяттан угуу')}>
                    <Play className="w-4 h-4" /><span className="hidden sm:inline">{t('Угуу')}</span>
                </button>
                <button className="btn btn-ghost" onClick={() => setMarked(toggleMark({ surah: surah.n, ayah, name: surah.name }))} aria-pressed={marked} aria-label={marked ? t('Сакталды') : t('Сактоо')}>
                    {marked ? <BookmarkCheck className="w-4 h-4" style={{ color: 'var(--gold)' }} /> : <Bookmark className="w-4 h-4" />}<span className="hidden sm:inline">{marked ? t('Сакталды') : t('Сактоо')}</span>
                </button>
                <button className="btn btn-ghost" aria-label={copied ? t('Көчүрүлдү') : t('Көчүрүү')} onClick={async () => { setCopied(await copy(`${withoutNumber(text)}\n\n${meaning ?? ''}\n— ${surah.name} ${surah.n}:${ayah}`.replace(/\n\n\n/, '\n\n'))); }}>
                    <Copy className="w-4 h-4" /><span className="hidden sm:inline">{copied ? t('Көчүрүлдү') : t('Көчүрүү')}</span>
                </button>
                <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label={t('Жабуу')}><X className="w-4 h-4" /></button>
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

/** The three ways of reading, at the top of every reading page. */
const ModeBar: React.FC<{ mode: ReadMode; onMode: (m: ReadMode) => void; label: React.ReactNode; onGoTo?: () => void; page?: number; flow?: PageFlow; onFlow?: (f: PageFlow) => void }> = ({ mode, onMode, label, onGoTo, page, flow, onFlow }) => (
    <div className="sticky top-0 z-30 quran-modebar">
        <div className="mx-auto max-w-[46rem] flex items-center gap-2 h-12">
            {onGoTo
                ? <button onClick={onGoTo} className="hit flex-1 min-w-0 text-left inline-flex items-center gap-1.5 text-[0.8rem] transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }} aria-label={t('Өтүү')}><span className="truncate">{label}</span><ChevronDown className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'var(--gold)' }} /></button>
                : <span className="flex-1 min-w-0 truncate text-[0.8rem]" style={{ color: 'var(--text-muted)' }}>{label}</span>}
            {page ? <PageMark page={page} /> : null}
            <div className="flex items-center" role="group" aria-label={t('Окуу түрү')}>
                {([['translation', t('Мааниси')], ['pages', t('Мусхаф')]] as const).map(([m, l]) => (
                    <button key={m} className={`chip ${mode === m || (m === 'pages' && mode === 'mushaf') ? 'is-active' : ''}`} aria-pressed={mode === m} onClick={() => onMode(m)} style={{ marginRight: m === 'pages' ? 0 : undefined }}>{l}</button>
                ))}
            </div>
        </div>
        {/* In the mushaf: a page at a time like a book, or one long scroll. */}
        {flow && onFlow && (
            <div className="mx-auto max-w-[46rem] q-flowbar" role="radiogroup" aria-label={t('Барактар')}>
                {([['page', t('Барактап'), BookOpen], ['scroll', t('Үзгүлтүксүз'), ScrollText]] as const).map(([k, l, Icon]) => (
                    <button key={k} type="button" role="radio" aria-checked={flow === k} data-on={flow === k || undefined} onClick={() => onFlow(k)}>
                        <Icon className="w-3.5 h-3.5" />{l}
                    </button>
                ))}
            </div>
        )}
    </div>
);

/** The transcription switch, drawn like the tajweed one. */
const TranslitSwitch: React.FC = () => {
    const [on, set] = useTranslit();
    return (
        <div className="tj-switch">
            <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="tj-toggle" data-on={on || undefined}>
                <span className="q-tl-ic" aria-hidden="true">Aa</span>
                <span className="flex-1 text-left">{t('Транскрипция')}</span>
                <span className="tj-knob" aria-hidden="true"><i /></span>
            </button>
            {on && <p className="q-tl-note">{t('Латын тамгалары менен, «Мааниси» көрүнүшүндө. Туура окуу үчүн мугалимден үйрөнүңүз.')}</p>}
        </div>
    );
};

/** Text size and the reciter, in a small panel over the bottom bar. */
const Settings: React.FC<{ size: number; onResize: (by: number) => void; onClose: () => void; flow?: PageFlow; onFlow?: (f: PageFlow) => void }> = ({ size, onResize, onClose, flow, onFlow }) => {
    const [reciter, setReciter] = useState(loadReciter().id);
    return (
        <div className="fixed left-0 right-0 bottom-[4.2rem] z-40 page-gutter animate-fade-up" role="dialog" aria-label={t('Окуу жөндөөлөрү')}>
            <div className="mx-auto max-w-[24rem] p-5" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border-strong)', boxShadow: 'var(--shadow-lift)' }}>
                <div className="flex items-center justify-between">
                    <span className="eyebrow">{t('Тамганын өлчөмү')}</span>
                    <button onClick={onClose} aria-label={t('Жабуу')} style={{ color: 'var(--text-muted)' }}><X className="w-4 h-4" /></button>
                </div>
                <div className="flex items-center justify-between mt-3">
                    <button className="btn btn-ghost btn-icon" onClick={() => onResize(-0.2)} aria-label={t('Тамганы кичирейтүү')}><Minus className="w-4 h-4" /></button>
                    <span dir="rtl" lang="ar" className="quran-text" style={{ fontSize: `${Math.min(size, 2.6)}rem`, color: 'var(--text-primary)' }}>بِسۡمِ ٱللَّهِ</span>
                    <button className="btn btn-ghost btn-icon" onClick={() => onResize(0.2)} aria-label={t('Тамганы чоңойтуу')}><Plus className="w-4 h-4" /></button>
                </div>
                {flow && onFlow && (
                    <>
                        <div className="eyebrow mt-5">{t('Барактар')}</div>
                        <div className="q-flow mt-2" role="radiogroup" aria-label={t('Барактар')}>
                            {([['scroll', t('Үзгүлтүксүз'), t('ылдый жылдырып окуйсуз')], ['page', t('Барактап'), t('китептей, бир барактан')]] as const).map(([k, l, note]) => (
                                <button key={k} role="radio" aria-checked={flow === k} data-on={flow === k || undefined} onClick={() => onFlow(k)}>
                                    <span className="q-flow-pic" data-kind={k} aria-hidden="true"><i /><i /></span>
                                    <span className="q-flow-l">{l}</span>
                                    <span className="q-flow-n">{note}</span>
                                </button>
                            ))}
                        </div>
                    </>
                )}
                <TajweedSwitch />
                <TranslitSwitch />
                <div className="eyebrow mt-5">{t('Кари')}</div>
                <div className="mt-2">
                    {RECITERS.map(r => (
                        <button key={r.id} onClick={() => { saveReciter(r.id); setReciter(r.id); }} className="w-full text-left py-2.5 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border)', color: reciter === r.id ? 'var(--gold)' : 'var(--text-secondary)' }}>
                            <span className="w-4">{reciter === r.id && <Check className="w-4 h-4" />}</span>{r.name}
                        </button>
                    ))}
                </div>
                <p className="text-[0.72rem] mt-3" style={{ color: 'var(--text-muted)' }}>{t('Үн: everyayah.com (интернет керек).')}</p>
            </div>
        </div>
    );
};

/** The bottom bar of every reading page: back and forth, listen, settings. */
const ReaderBar: React.FC<{ prev?: () => void; next?: () => void; prevLabel: string; nextLabel: string; listenFrom: () => { surah: number; ayah: number }; size: number; onResize: (by: number) => void; onGoTo: () => void; flow?: PageFlow; onFlow?: (f: PageFlow) => void }> = ({ prev, next, prevLabel, nextLabel, listenFrom, size, onResize, onGoTo, flow, onFlow }) => {
    const rec = useRecitation();
    const [settings, setSettings] = useState(false);
    return (
        <>
            {settings && <Settings size={size} onResize={onResize} onClose={() => setSettings(false)} flow={flow} onFlow={onFlow} />}
            <div className="fixed left-0 right-0 bottom-0 z-30 page-gutter" style={{ paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))', paddingTop: '0.6rem', backgroundColor: 'color-mix(in oklab, var(--page-plane) 94%, transparent)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: '1px solid var(--border)' }}>
                <div className="q-bar mx-auto max-w-[46rem] flex items-center justify-between gap-2">
                    {/* In a mushaf the next page is to the left. */}
                    <button className="btn btn-ghost btn-icon disabled:opacity-25" disabled={!next} onClick={next} aria-label={nextLabel}><ChevronLeft className="w-4 h-4" /></button>
                    <button className="btn btn-ghost btn-icon" onClick={() => setSettings(v => !v)} aria-label={t('Окуу жөндөөлөрү')} aria-expanded={settings}><span className="font-display text-[1.05rem] normal-case tracking-normal">Aa</span></button>
                    {/* Page by page, or one long scroll: one tap, always in sight. */}
                    {flow && onFlow && (
                        <button className="btn btn-ghost btn-icon" onClick={() => onFlow(flow === 'page' ? 'scroll' : 'page')}
                            aria-label={flow === 'page' ? t('Үзгүлтүксүз окуу') : t('Барактап окуу')} title={flow === 'page' ? t('Үзгүлтүксүз окуу') : t('Барактап окуу')}>
                            {flow === 'page' ? <GalleryVertical className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                        </button>
                    )}
                    <button onClick={() => { if (rec.playing) stopRecitation(); else { const at = listenFrom(); recite(at.surah, at.ayah); } }} aria-label={rec.playing ? t('Токтотуу') : t('Угуу')} className="w-12 h-12 rounded-full inline-flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'var(--gold)', color: 'var(--page-plane)' }}>
                        {rec.loading ? <Loader2 className="w-5 h-5 animate-spin" /> : rec.playing ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5 ml-0.5" fill="currentColor" />}
                    </button>
                    <button className="btn btn-ghost btn-icon relative" onClick={onGoTo} aria-label={t('Өтүү')}>
                        {rec.failed || (rec.surah && rec.playing)
                            ? <span className="text-[0.72rem] tabular" style={{ color: rec.failed ? 'var(--danger)' : 'var(--gold)' }} aria-live="polite">{rec.failed ? '!' : `${rec.surah}:${rec.ayah}`}</span>
                            : <Hash className="w-4 h-4" />}
                    </button>
                    <button className="btn btn-ghost btn-icon disabled:opacity-25" disabled={!prev} onClick={prev} aria-label={prevLabel}><ChevronRight className="w-4 h-4" /></button>
                </div>
            </div>
        </>
    );
};

/** The ayah at the top of the screen (the reading position). */
const topAyah = (): HTMLElement | null => {
    const marks = [...document.querySelectorAll<HTMLElement>('[data-ayah]')];
    return marks.find(m => m.getBoundingClientRect().bottom > 110) ?? marks[marks.length - 1] ?? null;
};

/** The ayah being recited stays in sight and in gold. */
const useFollowVoice = (surahOf: (el: HTMLElement) => number) => {
    const rec = useRecitation();
    useEffect(() => {
        document.querySelectorAll('.is-reciting').forEach(el => el.classList.remove('is-reciting'));
        if (!rec.surah || !rec.ayah) return;
        const el = [...document.querySelectorAll<HTMLElement>(`[data-ayah="${rec.ayah}"]`)].find(e => surahOf(e) === rec.surah);
        if (!el) return;
        el.classList.add('is-reciting');
        if (rec.playing) {
            const r = el.getBoundingClientRect();
            if (r.top < 120 || r.bottom > window.innerHeight - 110) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
    }, [rec.surah, rec.ayah, rec.playing, surahOf]);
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

const PageMark: React.FC<{ page: number }> = ({ page }) => {
    const [, bump] = useState(0);
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        window.addEventListener('tdjamaat-practice', on);
        return () => window.removeEventListener('tdjamaat-practice', on);
    }, []);
    const done = pageReadToday(loadPractice(), page);
    const today = pagesOn(loadPractice());
    return (
        <>
            <button onClick={() => setOpen(true)} aria-haspopup="dialog" title={t('Бүгүн окулган беттер: {0}', today)} className={`page-mark ${done ? 'is-done' : ''}`}>
                <span className="page-mark-gem" aria-hidden="true">{done && <Check className="w-3 h-3" strokeWidth={2.4} />}</span>
                <span>{done ? t('Окулду') : t('Окудум')}</span>
                {today > 0 && <span className="page-mark-n tabular">{today}</span>}
            </button>
            {open && createPortal(<ReadSheet page={page} onClose={() => setOpen(false)} />, document.body)}
        </>
    );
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
            <button type="button" className="kr-ring" onClick={() => go(`#/quran/p/${page || 1}`)} aria-label={t('Мусхаф')}>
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
                <button type="button" onClick={() => go(`#/quran/p/${page || 1}`)}>{t('Мусхаф')}</button>
                <i aria-hidden="true" />
                <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog">{t('Окудум')}{today > 0 && <em className="tabular"> · {today}</em>}</button>
            </div>
            <div className="kr-khatm tabular">{t('хатм {0}%', Math.floor((read.size / MUSHAF_PAGES) * 100))}{kh.khatms.length > 0 && <span className="kr-count"> · {t('{0} хатм бүттү', kh.khatms.length)}</span>}</div>
            {open && createPortal(<ReadSheet page={page} onClose={() => setOpen(false)} />, document.body)}
        </div>
    );
};

const Reader: React.FC<{ n: number; at: number | null; theme: Theme; onToggleTheme: () => void }> = ({ n, at, theme, onToggleTheme }) => {
    const { index } = useIndex();
    const surah = index?.find(s => s.n === n);
    const [ayahs, setAyahs] = useState<Ayah[] | null>(cachedSurah(n));
    // Tajweed in colour: the marked verses, loaded only when asked for.
    const [taj] = useTajweed();
    const [tajRows, setTajRows] = useState(cachedTajweed(n));
    useEffect(() => { if (!taj) return; let on = true; loadTajweed(n).then(r => { if (on) setTajRows(r); }).catch(() => undefined); return () => { on = false; }; }, [taj, n]);
    const verse = (i: number, text: string) => (taj && tajRows?.[i] ? <TajweedVerse text={text} ranges={tajRows[i]} /> : text);
    // The transcription in Latin letters, loaded only when asked for.
    const [tl] = useTranslit();
    const [tlRows, setTlRows] = useState(cachedTranslit(n));
    useEffect(() => { if (!tl) return; let on = true; loadTranslit(n).then(r => { if (on) setTlRows(r); }).catch(() => undefined); return () => { on = false; }; }, [tl, n]);
    const [meaning, setMeaning] = useState<Rendering[] | null>(null);
    const [basmala, setBasmala] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [size, setSize] = useState(loadSize);
    // This view is the meaning, verse by verse; the mushaf is its pages (PagesReader).
    const mode: ReadMode = 'translation';
    const [picked, setPicked] = useState<number | null>(null);
    const [where, setWhere] = useState<{ ayah: number; page: number; juz: number }>({ ayah: 1, page: 0, juz: 0 });
    const [goto, setGoto] = useState(false);
    const startAt = useRef<number | null>(at ?? (loadLastRead()?.surah === n ? loadLastRead()!.ayah : null));
    const placed = useRef<number | null>(null);
    useWakeLock();
    useFollowVoice(useCallback(() => n, [n]));

    useEffect(() => {
        let alive = true;
        setFailed(false);
        Promise.all([loadSurah(n), loadSurah(1)])
            .then(([rows, fatiha]) => { if (alive) { setAyahs(rows); setBasmala(basmalaOf(fatiha)); } })
            .catch(() => { if (alive) setFailed(true); });
        // The meaning is welcome but not needed: the Arabic is read without it.
        loadTranslation(n).then(r => { if (alive) setMeaning(r); }).catch(() => undefined);
        return () => { alive = false; };
    }, [n, attempt]);

    // Return to the place asked for (or where the reader stopped); then
    // remember the ayah at the top and count the mushaf pages passed.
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
                saveLastRead({ surah: n, ayah, name: surah!.name });
            }, 300);
        };
        if (first) {
            const a = ayahs![(resume ?? 1) - 1];
            setWhere({ ayah: resume ?? 1, page: a?.[1] ?? 0, juz: a?.[2] ?? 0 });
            saveLastRead({ surah: n, ayah: resume ?? 1, name: surah!.name });
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => { window.removeEventListener('scroll', onScroll); window.clearTimeout(timer); };
    }, [ready, n, surah, at, ayahs]);

    const resize = (by: number) => setSize(s => { const next = Math.min(3.2, Math.max(1.2, Math.round((s + by) * 10) / 10)); saveSize(next); return next; });
    const switchMode = (m: ReadMode) => {
        if (m === 'translation') return;
        saveMode('pages');
        // The same verse, on its page of the mushaf.
        flashAt(n, where.ayah);
        go(`#/quran/p/${where.page || surah?.page || 1}`);
    };
    const pick = useCallback((i: number) => setPicked(p => (p === i ? null : i)), []);

    const title = surah ? `${surah.n}. ${surah.name}` : t('Куран');
    const progress = surah ? Math.round((where.ayah / surah.ayahs) * 100) : 0;

    return (
        <AppFrame page="quran" title={title} back="#/quran" theme={theme} onToggleTheme={onToggleTheme} ownBar>
            {goto && index && <QuranGoTo index={index} pagesMode={false} page={where.page} onClose={() => setGoto(false)} />}
            <ModeBar mode={mode} onMode={switchMode} onGoTo={() => setGoto(true)} page={where.page || undefined} label={surah ? <>{surah.name} · <span className="tabular">{surah.n}:{where.ayah}</span>{where.juz ? ` · ${t('{0}-пара', where.juz)}` : ''}{where.page ? ` · ${t('{0}-бет', where.page)}` : ''}</> : ''} />
            <div className="quran-progress" style={{ transform: `scaleX(${progress / 100})` }} aria-hidden="true" />
            {failed && <Problem onRetry={() => setAttempt(a => a + 1)} />}
            {!ayahs && !failed && <Waiting />}
            {ayahs && surah && (
                <article className="max-w-[46rem] mx-auto pt-4 pb-10">
                    <SurahHead surah={surah} basmala={surah.basmala ? basmala : null} size={size} />

                    <ol>
                            {ayahs.map(([text, page, juz, sajda], i) => {
                                const newPage = i > 0 && ayahs[i - 1][1] !== page;
                                const newJuz = i > 0 && ayahs[i - 1][2] !== juz;
                                const m = meaning?.[i];
                                return (
                                    <li key={i} id={`a${i + 1}`} data-ayah={i + 1} data-page={page} className="ayah-row">
                                        {newPage && <div className="quran-page" dir="ltr">{newJuz ? t('{0}-пара', juz) + ' · ' : ''}{t('{0}-бет', page)}</div>}
                                        <div className="py-5" style={{ borderBottom: '1px solid var(--border)' }}>
                                            <div className="flex items-start gap-3">
                                                <button onClick={() => pick(i)} aria-label={t('{0}-аят: угуу, сактоо, көчүрүү', i + 1)} aria-expanded={picked === i} className="mt-1"><Diamond n={i + 1} size={28} /></button>
                                                <p dir="rtl" lang="ar" className="quran-text flex-1 leading-[2.15]" style={{ fontSize: `${size}rem`, color: 'var(--text-primary)' }}>{verse(i, text)}</p>
                                            </div>
                                            {tl && tlRows?.[i] && <p className="q-translit" lang="ar-Latn" dir="ltr">{tlRows[i]}</p>}
                                            {sajda ? <div className="sajda-line"><b>۩</b>{t('Тиловат саждасы: бул аятты окуган же уккан адамга бир сажда вожиб.')}</div> : null}
                                            {m && (
                                                <div className="mt-3 pl-[2.6rem]" style={{ fontSize: `${Math.max(0.95, Math.min(1.35, size * 0.55))}rem` }} lang={translationLang()}>
                                                    <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{m[0].split(/(\[\d+\])/).map((part, k) => (/^\[\d+\]$/.test(part) ? <sup key={k} className="q-fn-mark">{part.slice(1, -1)}</sup> : part))}</p>
                                                    {m[1] && <Footnote text={m[1]} />}
                                                </div>
                                            )}
                                        </div>
                                    </li>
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

            {picked !== null && surah && ayahs ? (
                <AyahActions key={picked} surah={surah} ayah={picked + 1} text={ayahs[picked][0]} meaning={meaning?.[picked]?.[0] !== undefined ? plainMeaning(meaning[picked][0]) : undefined} onClose={() => setPicked(null)} />
            ) : (
                <ReaderBar
                    next={n < 114 ? () => go(`#/quran/${n + 1}`) : undefined} nextLabel={t('Кийинки сүрө')}
                    prev={n > 1 ? () => go(`#/quran/${n - 1}`) : undefined} prevLabel={t('Мурунку сүрө')}
                    listenFrom={() => ({ surah: n, ayah: where.ayah || 1 })}
                    size={size} onResize={resize} onGoTo={() => setGoto(true)}
                />
            )}
        </AppFrame>
    );
};

/** A surah's head, as in a mushaf: its name in a frame, then the basmala. */
const SurahHead: React.FC<{ surah: Surah; basmala: string | null; size: number; compact?: boolean }> = ({ surah, basmala, size, compact }) => (
    <>
        <header className={`surah-head text-center ${compact ? 'my-5' : 'mb-6'}`}>
            <div className="surah-head-frame">
                <div dir="rtl" lang="ar" className="quran-text text-[2rem] sm:text-[2.3rem] leading-tight" style={{ color: 'var(--gold)' }}>سُورَةُ {surah.ar}</div>
                <div className="text-[0.78rem] mt-1" style={{ color: 'var(--text-muted)' }}>{surah.n}. {surah.name} · {placeName(surah)} · {t('{0} аят', surah.ayahs)}</div>
            </div>
        </header>
        {basmala && <p dir="rtl" lang="ar" className="quran-text text-center mb-5" style={{ fontSize: `${size}rem`, color: 'var(--text-primary)' }}>{basmala}</p>}
    </>
);

// ---------------------------------------------------------------------------
// Pages: the whole Quran as the mushaf's 604 pages, one after another
// ---------------------------------------------------------------------------
let pagesCache: Array<[number, number]> | null = null;
const loadPages = async () => pagesCache ?? (pagesCache = await (await fetch('/quran/pages.json')).json() as Array<[number, number]>);

interface PageLine { surah: number; ayah: number; text: string; juz: number }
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
        out.push({ surah: s, ayah: a, text: rows[a - 1][0], juz: rows[a - 1][2] });
        if (!end && s === 114 && a === rows.length) break;
        a += 1;
    }
    return out;
};

const MushafPage: React.FC<{ p: number; lines: PageLine[]; index: Surah[]; basmala: string | null; size: number; onPick: (l: PageLine) => void; leaf?: 'next' | 'prev' | 'still' }> = ({ p, lines, index, basmala, size, onPick, leaf }) => {
    const first = lines[0];
    const [taj] = useTajweed();
    const surahs = [...new Set(lines.map(l => l.surah))].join(',');
    const [taRows, setTaRows] = useState<Record<number, TajweedRanges[]>>({});
    useEffect(() => {
        if (!taj) return;
        let on = true;
        surahs.split(',').map(Number).forEach(sn => loadTajweed(sn).then(r => { if (on) setTaRows(x => ({ ...x, [sn]: r })); }).catch(() => undefined));
        return () => { on = false; };
    }, [taj, surahs]);
    return (
        <section className={`mushaf-sheet ${leaf ? `is-leaf turn-${leaf}` : ''}`} data-sheet={p} aria-label={t('{0}-бет', p)}>
            <div className="flex items-center justify-between text-[0.72rem] pb-2 mb-3" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--gold-dim)' }}>
                <span>{first ? index[first.surah - 1].name : ''}</span>
                <span>{first ? t('{0}-пара', first.juz) : ''}</span>
            </div>
            <div dir="rtl" lang="ar" className="quran-text quran-body" style={{ fontSize: `${size}rem`, color: 'var(--text-primary)' }}>
                {lines.map(l => (
                    <React.Fragment key={`${l.surah}:${l.ayah}`}>
                        {l.ayah === 1 && <span className="block" dir="ltr"><SurahHead surah={index[l.surah - 1]} basmala={index[l.surah - 1].basmala ? basmala : null} size={size} compact /></span>}
                        <span data-ayah={l.ayah} data-surah={l.surah} data-page={p} onClick={() => onPick(l)} className="mushaf-ayah">{taj && taRows[l.surah]?.[l.ayah - 1] ? <TajweedVerse text={l.text} ranges={taRows[l.surah][l.ayah - 1]} /> : l.text} </span>
                    </React.Fragment>
                ))}
            </div>
            <div className="flex justify-center mt-4"><Diamond n={p} size={30} /></div>
        </section>
    );
};

/** Pages one at a time, like a book: a swipe, the arrows or the bar turn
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

const PagesReader: React.FC<{ start: number; theme: Theme; onToggleTheme: () => void }> = ({ start, theme, onToggleTheme }) => {
    const { index } = useIndex();
    const [flow, setFlowState] = useState<PageFlow>(loadFlow);
    const [sheets, setSheets] = useState<Array<{ p: number; lines: PageLine[] }>>([]);
    const [basmala, setBasmala] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [size, setSize] = useState(loadSize);
    const [picked, setPicked] = useState<PageLine | null>(null);
    const [where, setWhere] = useState({ p: start, surah: 1, ayah: 1 });
    const [goto, setGoto] = useState(false);
    const loading = useRef(false);
    const bottom = useRef<HTMLDivElement>(null);
    const leaf = useLeaf(start);
    const single = flow === 'page';
    // A wide screen shows two facing pages, as an open mushaf: the odd page on
    // the right, the even one on the left; a turn moves two pages.
    const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1100px)').matches);
    useEffect(() => {
        const mq = window.matchMedia('(min-width: 1100px)');
        const on = () => setWide(mq.matches);
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    const spread = single && wide;
    const right = spread ? (leaf.cur % 2 === 0 ? leaf.cur - 1 : leaf.cur) : leaf.cur;
    const step = spread ? 2 : 1;
    useWakeLock();
    useFollowVoice(useCallback((el: HTMLElement) => Number(el.dataset.surah), []));

    const add = useCallback(async (p: number, before = false) => {
        if (p < 1 || p > 604 || loading.current) return;
        loading.current = true;
        try {
            const lines = await pageContent(p);
            setSheets(cur => (cur.some(x => x.p === p) ? cur : before ? [{ p, lines }, ...cur] : [...cur, { p, lines }]));
        } catch { setFailed(true); }
        finally { loading.current = false; }
    }, []);

    useEffect(() => { saveMode('pages'); loadSurah(1).then(f => setBasmala(basmalaOf(f))).catch(() => undefined); }, []);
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

    const remember = useCallback((p: number, surah: number, ayah: number) => {
        if (!index) return;
        setWhere({ p, surah, ayah });
        saveLastRead({ surah, ayah, name: index[surah - 1].name, page: p });
        if (window.location.hash !== `#/quran/p/${p}`) window.history.replaceState(null, '', `#/quran/p/${p}`);
    }, [index]);

    // Where the reader is: remembered, counted, shown in the bar and the address.
    useEffect(() => {
        if (single) return;
        let timer = 0;
        const onScroll = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                const top = topAyah();
                if (!top) return;
                remember(Number(top.dataset.page), Number(top.dataset.surah), Number(top.dataset.ayah));
            }, 300);
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => { window.removeEventListener('scroll', onScroll); window.clearTimeout(timer); };
    }, [remember, single]);

    // One page at a time: the open page is the place.
    useEffect(() => {
        if (!single || !leaf.lines?.length) return;
        remember(leaf.cur, leaf.lines[0].surah, leaf.lines[0].ayah);
    }, [single, leaf.cur, leaf.lines, remember]);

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
        else { setSheets([]); go(`#/quran/p/${where.p}`); add(where.p); }
    };
    const resize = (by: number) => setSize(s => { const next = Math.min(3.2, Math.max(1.2, Math.round((s + by) * 10) / 10)); saveSize(next); return next; });
    const switchMode = (m: ReadMode) => { saveMode(m); if (m !== 'pages') go(`#/quran/${where.surah}:${where.ayah}`); };
    const firstSheet = sheets[0]?.p ?? start;
    const jump = (p: number) => (single ? leaf.turn(p) : go(`#/quran/p/${Math.min(604, Math.max(1, p))}`));
    const shownP = single ? right : where.p;
    useFlash(single ? leaf.lines : sheets.length);

    return (
        <AppFrame page="quran" title={t('{0}-бет', shownP)} back="#/quran" theme={theme} onToggleTheme={onToggleTheme} ownBar>
            {goto && index && <QuranGoTo index={index} pagesMode page={shownP} onClose={() => setGoto(false)} />}
            <ModeBar mode="pages" onMode={switchMode} flow={flow} onFlow={setFlow} onGoTo={() => setGoto(true)} page={shownP} label={index ? <>{index[where.surah - 1]?.name} · <span className="tabular">{t('{0}-бет', shownP)}</span> / 604</> : ''} />
            <div className="quran-progress" style={{ transform: `scaleX(${shownP / 604})` }} aria-hidden="true" />
            {single ? (
                <>
                    {leaf.failed && <Problem onRetry={leaf.retry} />}
                    {!leaf.lines && !leaf.failed && <Waiting />}
                    {index && leaf.lines && (
                        <div className={`${spread ? 'max-w-[84rem] leaf-spread' : 'max-w-[46rem]'} mx-auto pt-4 pb-10 leaf-stage`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                            {spread ? (
                                <div className="leaf-pair">
                                    {leaf.linesOf(right) && <MushafPage key={right} p={right} lines={leaf.linesOf(right)!} index={index} basmala={basmala} size={size} onPick={setPicked} leaf={leaf.dir} />}
                                    {right + 1 <= 604 && leaf.linesOf(right + 1) && <MushafPage key={right + 1} p={right + 1} lines={leaf.linesOf(right + 1)!} index={index} basmala={basmala} size={size} onPick={setPicked} leaf={leaf.dir} />}
                                </div>
                            ) : <MushafPage key={leaf.cur} p={leaf.cur} lines={leaf.lines} index={index} basmala={basmala} size={size} onPick={setPicked} leaf={leaf.dir} />}
                            <p className="leaf-hint">{t('Баракты оодаруу үчүн солдон оңго сүрүңүз же жебени басыңыз')}</p>
                        </div>
                    )}
                </>
            ) : (
                <>
                    {failed && <Problem onRetry={() => { setFailed(false); add(last + 1); }} />}
                    {!sheets.length && !failed && <Waiting />}
                    {index && sheets.length > 0 && (
                        <div className="max-w-[46rem] mx-auto pt-4 pb-10">
                            {firstSheet > 1 && (
                                <div className="text-center mb-4">
                                    <button className="text-[0.72rem] tracking-[0.18em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }} onClick={() => add(firstSheet - 1, true)}>{t('Мурунку барак')}</button>
                                </div>
                            )}
                            {sheets.map(s => <MushafPage key={s.p} p={s.p} lines={s.lines} index={index} basmala={basmala} size={size} onPick={setPicked} />)}
                            <div ref={bottom} className="h-px" />
                            {last >= 604 && <p className="text-center text-[0.8rem] italic mt-8" style={{ color: 'var(--text-muted)' }}>{t('Курандын акыры. Аллах кабыл кылсын.')}</p>}
                        </div>
                    )}
                </>
            )}
            {picked && index ? (
                <AyahActions key={`${picked.surah}:${picked.ayah}`} surah={index[picked.surah - 1]} ayah={picked.ayah} text={picked.text} onClose={() => setPicked(null)} />
            ) : (
                <ReaderBar
                    next={shownP + step <= 604 ? () => jump(shownP + step) : undefined} nextLabel={t('Кийинки барак')}
                    prev={shownP > 1 ? () => jump(shownP - step) : undefined} prevLabel={t('Мурунку барак')}
                    listenFrom={() => ({ surah: where.surah, ayah: where.ayah })}
                    size={size} onResize={resize} onGoTo={() => setGoto(true)}
                />
            )}
        </AppFrame>
    );
};

export const QuranPage: React.FC<{ arg: string | null; sub?: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg, sub, theme, onToggleTheme }) => {
    if (arg === 'p') {
        const p = Number(sub);
        return <PagesReader key={Number.isInteger(p) && p >= 1 && p <= 604 ? p : 1} start={Number.isInteger(p) && p >= 1 && p <= 604 ? p : 1} theme={theme} onToggleTheme={onToggleTheme} />;
    }
    // #/quran/2:255, and the same written #/quran/2/255.
    const ref = arg ? parseRef(`${arg.replace(':', ' ')}${sub && /^\d+$/.test(sub) && !arg.includes(':') ? ` ${sub}` : ''}`) : null;
    if (ref && loadMode() === 'pages') return <ToMushaf key={`${ref.surah}:${ref.ayah ?? ''}`} surah={ref.surah} ayah={ref.ayah} theme={theme} onToggleTheme={onToggleTheme} />;
    return ref
        ? <Reader key={`${ref.surah}:${ref.ayah ?? ''}`} n={ref.surah} at={ref.ayah} theme={theme} onToggleTheme={onToggleTheme} />
        : <Contents theme={theme} onToggleTheme={onToggleTheme} />;
};

/** A surah or a verse asked for while reading the mushaf: its page, the verse lit. */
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
    return page ? <PagesReader key={page} start={page} theme={theme} onToggleTheme={onToggleTheme} /> : <Waiting />;
};
