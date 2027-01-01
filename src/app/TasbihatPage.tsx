import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookText, Check, ChevronDown, ChevronRight, Minus, Plus, RotateCcw, Type } from 'lucide-react';
import type { Theme } from '../theme';
import { useStatsShown } from '../utils/statsPref';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock, prayerTimes, untilText } from '../utils/prayer';
import { getLang, isEnglish, t } from '../i18n';
import { local, toLatin } from './tasbihat/lang';
import MEANINGS from './tasbihat/meanings.json';
import { AppFrame, Problem, Section, Waiting } from './AppFrame';
import { go, goBack } from './route';
import { useWakeLock } from './useWakeLock';
import type { Block, Line, Part, Tasbihat, TasbihatId } from './tasbihat';
import { NAARIA, TASBIHAT_ORDER, currentPrayer, isTasbihat, linesOf, loadTasbihat, tasbihatDay, zikrIdOf } from './tasbihat';
import type { Ayah } from './quranData';
import { loadSurah, loadTranslation, plainMeaning, translationLang } from './quranData';
import { loadPractice, markTasbihat, savePractice, tasbihatDone } from './practice';
import { addCount, dayKey, loadZikr, saveZikr } from '../utils/zikr';
import { localChanged } from '../utils/localEvent';

// the source writes its headings in capitals; a translated one already has the right letters
const titleCase = (v: string) => (v !== v.toLocaleUpperCase('ky') ? v : v.toLocaleLowerCase('ky')).replace(/(^|«|")(\p{L})/u, (_m, a: string, b: string) => a + b.toLocaleUpperCase('ky'));

const KEY = 'tdjamaat-tasbihat-v1';
interface Store { size?: number; naaria?: number; meanings?: boolean; script?: Script; lh?: 'snug' | 'calm' | 'airy'; paper?: 'page' | 'sepia' | 'dusk'; width?: 'narrow' | 'wide' }
type Script = 'cyr' | 'lat';
const ScriptCtx = createContext<Script>('cyr');
const read = (): Store => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store; } catch { return {}; } };
const write = (patch: Store) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch })); } catch {} localChanged(); };
const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch {} };

const PASSAGES: Record<string, { surah: number; from: number; to: number }> = {
    '«ХАШР» СҮРӨСҮ': { surah: 59, from: 20, to: 24 },
    '«ФАТХ» СҮРӨСҮ': { surah: 48, from: 27, to: 29 },
    '«НАБАА» СҮРӨСҮ': { surah: 78, from: 31, to: 40 },
    '«БАКАРА» СҮРӨСҮ': { surah: 2, from: 285, to: 286 }
};

const WeekGrid: React.FC<{ now: Date }> = ({ now }) => {
    const practice = loadPractice();
    const back = (now.getDay() - 4 + 7) % 7;
    const days = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back + i));
    const DAY = [t('Жк'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];
    const total = days.reduce((sum, d) => sum + (practice.tasbihat[dayKey(d)] ?? []).filter(x => (TASBIHAT_ORDER as string[]).includes(x)).length, 0);
    return (
        <div className="pt-4">
            <div className="tw-week">
                <span className="tw-names" aria-hidden="true"><i />{TASBIHAT_ORDER.map(id => <small key={id}>{PRAYER_NAMES[id]}</small>)}<i /></span>
                {days.map(d => {
                    const have = practice.tasbihat[dayKey(d)] ?? [];
                    const n = TASBIHAT_ORDER.filter(id => have.includes(id)).length;
                    const future = d.getTime() > now.getTime() && d.toDateString() !== now.toDateString();
                    return (
                        <span key={d.toISOString()} className="tw-day" data-today={d.toDateString() === now.toDateString() || undefined} data-full={n === 5 || undefined} data-future={future || undefined}>
                            <b>{DAY[d.getDay()]}</b>
                            {TASBIHAT_ORDER.map(id => <i key={id} data-on={have.includes(id) || undefined} title={`${PRAYER_NAMES[id]}`} />)}
                            <em className="tabular">{future ? '' : n}</em>
                        </span>
                    );
                })}
            </div>
            <div className="tw-total"><span className="tw-total-bar"><i style={{ width: `${(total / 35) * 100}%` }} /></span><span className="tabular">{t('Ушул апта: {0} / 35 · аптанын эсебине кошулат (ТСП)', total)}</span></div>
        </div>
    );
};

/** The string after the prayer, hung from both sides. Its five large beads are the five prayers, and what is read shines. */
const KNOTS = [0.1, 0.3, 0.5, 0.7, 0.9];
const hang = (x: number) => 8 + 208 * x * (1 - x);
const String: React.FC<{ read: boolean[] }> = ({ read }) => (
    <svg viewBox="0 0 500 72" className="tb-string" aria-hidden="true">
        <path d="M0 8Q250 112 500 8" />
        {Array.from({ length: 61 }, (_, i) => i / 60).filter(x => KNOTS.every(k => Math.abs(k - x) > 0.030)).map(x => <circle key={x} cx={(x * 500).toFixed(1)} cy={hang(x).toFixed(1)} r="2.500" data-on={read[Math.min(4, Math.floor(x * 5))] || undefined} />)}
    </svg>
);
const AT = 'tdjamaat-tasbihat-at';
const startAt = (k: number) => { try { sessionStorage.setItem(AT, `${k}`); } catch {} };

const List: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const stats = useStatsShown('tasbihat');
    const now = useNow();
    const city = loadCity();
    const times = prayerTimes(city, now);
    const current = currentPrayer(city, now);
    const practice = loadPractice();
    const day = tasbihatDay(city, now), before = day !== now;
    const doneNow = tasbihatDone(practice, current, day);
    const [parts, setParts] = useState<string[]>([]);
    useEffect(() => { let on = true; loadTasbihat(current).then(d => { if (on) setParts(d.blocks.flatMap(b => (b.t === 'h' && b.v ? [b.v] : []))); }).catch(() => undefined); return () => { on = false; }; }, [current]);
    const readToday = TASBIHAT_ORDER.filter(id => tasbihatDone(practice, id, day)).length;
    let full = 0;
    for (let i = readToday === TASBIHAT_ORDER.length ? 0 : 1; i < 400; i++) {
        const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() - i);
        if (TASBIHAT_ORDER.every(id => (practice.tasbihat[dayKey(d)] ?? []).includes(id))) full++; else break;
    }
    const [, bump] = useState(0);
    const fullDays = Object.entries(practice.tasbihat).filter(([, v]) => TASBIHAT_ORDER.every(id => v.includes(id))).map(([k]) => k).sort();
    let best = 0, run = 0, prevDay = '';
    for (const k of fullDays) { const d = new Date(`${k}T12:00:00`); const p = new Date(d); p.setDate(p.getDate() - 1); run = prevDay === dayKey(p) ? run + 1 : 1; best = Math.max(best, run); prevDay = k; }
    return (
        <AppFrame page="tasbihat" title={t('Тасбихат')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[46rem] mx-auto">
                <section className="tb" aria-label={t('Беш убак')}>
                    <String read={TASBIHAT_ORDER.map(id => tasbihatDone(practice, id, day))} />
                    <ol>
                        {TASBIHAT_ORDER.map((id, i) => {
                            const done = tasbihatDone(practice, id, day), past = before || times[id].getTime() < now.getTime();
                            const state = done ? 'done' : id === current ? 'now' : past ? 'missed' : 'ahead';
                            return (
                                <li key={id} data-state={state} data-now={id === current || undefined} style={{ ['--y' as string]: hang(KNOTS[i]).toFixed(1) }}>
                                    <button type="button" className="tb-bead" onClick={() => { savePractice(markTasbihat(loadPractice(), id, !done, day)); bump(n => n + 1); }} aria-pressed={done} aria-label={`${PRAYER_NAMES[id]}: ${done ? t('Белгини алуу') : t('Окулду деп белгилөө')}`}>{done && <Check strokeWidth={2.6} />}</button>
                                    <button type="button" className="tb-open" onClick={() => go(`#/tasbihat/${id}`)} aria-current={id === current ? 'true' : undefined}
                                        aria-label={`${PRAYER_NAMES[id]}, ${clock(times[id], city.tz)}: ${state === 'done' ? t('окулду') : state === 'now' ? t('азыр окуу убактысы') : state === 'missed' ? t('окула элек') : untilText(times[id].getTime() - now.getTime())}`}>
                                        <b>{PRAYER_NAMES[id]}</b><span className="font-display tabular">{clock(times[id], city.tz)}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                </section>
                <section className="tb-leaf">
                    <div className="tb-now">
                        <p>{t('{0} намазынан кийин', PRAYER_NAMES[current])}</p>
                        <h2 className="font-display">{doneNow ? t('Окулду') : t('Тасбихат')}</h2>
                        <p>{readToday === 5 ? t('Бүгүн баары окулду') : t('Бүгүн {0} / 5', readToday)}{full > 1 ? ` · ${t('катары менен {0} күн толук', full)}` : ''}</p>
                        <button type="button" className="t-now-go" onClick={() => go(`#/tasbihat/${current}`)}>{doneNow ? t('Кайра окуу') : t('Окуп баштоо')}<ChevronRight className="w-4 h-4" /></button>
                    </div>
                    {parts.length > 0 && <ol className="tb-parts" aria-label={t('Бөлүмдөр')}>
                        {parts.map((v, k) => <li key={k}><button type="button" onClick={() => { startAt(k); go(`#/tasbihat/${current}`); }}><i className="font-display tabular">{k + 1}</i><span>{titleCase(local(v))}</span></button></li>)}
                    </ol>}
                </section>
                <button type="button" onClick={() => go(`#/tasbihat/${NAARIA}`)} className="t-naaria tb-naaria">
                    <span className="t-naaria-mark" aria-hidden="true" />
                    <span className="flex-1 min-w-0"><b className="font-display">{t('Ан-Наария салаваты')}</b><small>{t('Пайгамбарыбызга ﷺ салават, каалаган убакта')}</small></span>
                    <ChevronRight className="w-4 h-4" style={{ color: 'var(--gold)' }} />
                </button>
                {stats && (
                    <Section eyebrow={t('Бул апта')}>
                        <WeekGrid now={day} />
                        <dl className="t-facts">
                            <div><dt>{t('толук күн катары менен')}</dt><dd className="font-display tabular">{full}</dd></div>
                            <div><dt>{t('эң узун катар')}</dt><dd className="font-display tabular">{best}</dd></div>
                        </dl>
                    </Section>
                )}
                <p className="text-[0.78rem] italic mt-8" style={{ color: 'var(--text-muted)' }}>{t('Булагы: «Санарип таспихат» (addua.vercel.app). Куран аяттары: Мадина мусхафы.')}{getLang() !== 'ky' ? ` ${t('Дубалардын мааниси булактын кыргызча маанисинен которулду. Куран аяттарынын мааниси сайттагы Куран котормосунан алынды.')}` : ''}</p>
            </div>
        </AppFrame>
    );
};

const Words: React.FC<{ parts: Part[] }> = ({ parts }) => {
    const script = useContext(ScriptCtx);
    const said = (text: string) => (script === 'lat' ? toLatin(text) : text);
    return (
        <>
            {parts.map(([kind, text], i) => (
                kind === 1 ? <span key={i} className="tasbihat-note">{local(text)}</span>
                    : kind === 3 ? <span key={i} style={{ color: 'var(--gold)' }}>{said(text)}</span>
                        : kind === 2 ? <strong key={i} className="font-semibold">{local(text)}</strong>
                            : <React.Fragment key={i}>{said(text)}</React.Fragment>
            ))}
        </>
    );
};

const Repeated: React.FC<{ line: Line; centred: boolean }> = ({ line, centred }) => {
    const target = line.repeat!;
    const [count, setCount] = useState(0);
    const done = count >= target;
    const zid = zikrIdOf(line);
    const tap = () => {
        if (done) return;
        const next = count + 1;
        setCount(next);
        if (zid) saveZikr(addCount(loadZikr(), zid, 1, new Date(), `tasbihat:${zid}`));
        buzz(next >= target ? [40, 60, 120] : 10);
    };
    return (
        <span className={`tasbihat-repeat ${done ? 'is-done' : ''} ${centred ? 'justify-center' : ''}`}>
            <button type="button" onClick={tap} className="tasbihat-repeat-tap" aria-label={t('Саноо: {0} / {1}', count, target)}>
                <span className="flex-1 min-w-0"><Words parts={line.parts} /></span>
                <span className="tasbihat-ring tabular" aria-hidden="true" style={{ ['--p' as string]: `${Math.min(1, count / target) * 360}deg` }}>
                    <span className="tasbihat-ring-in">{done ? <Check className="w-4 h-4" /> : <><span className="font-display text-[1.15em] leading-none">{count}</span><span className="text-[0.62em] opacity-70">/{target}</span></>}</span>
                </span>
            </button>
            {count > 0 && <button type="button" onClick={() => setCount(0)} className="tasbihat-reset" aria-label={t('Кайра баштоо')}><RotateCcw className="w-3.5 h-3.5" /></button>}
        </span>
    );
};

type MeaningTr = { en?: string; ru?: string; q?: [number, number, number] };
const TR_MEANING = MEANINGS as unknown as Record<string, MeaningTr>;
const QuranMeaning: React.FC<{ q: [number, number, number] }> = ({ q: [surah, from, to] }) => {
    const [text, setText] = useState<string | null>(null);
    useEffect(() => { loadTranslation(surah).then(r => setText(r.slice(from - 1, to).map(x => plainMeaning(x[0])).join(' '))).catch(() => undefined); }, [surah, from, to]);
    return <p lang={translationLang()}>{text ?? '…'} <span className="tasbihat-meaning-src">({surah}:{from}{to > from ? `–${to}` : ''})</span></p>;
};

const MeaningText: React.FC<{ m: string }> = ({ m }) => {
    const lang = getLang();
    if (lang === 'ky') return <p>{m}</p>;
    const tr = TR_MEANING[m];
    if (tr?.q) return <QuranMeaning q={tr.q} />;
    const v = tr?.[lang];
    if (v === '') return null;
    return <p lang={v ? lang : 'ky'}>{v ?? m}</p>;
};

const Meaning: React.FC<{ block: Block; all: boolean }> = ({ block, all }) => {
    const [open, setOpen] = useState(all);
    useEffect(() => setOpen(all), [all]);
    const shown = (block.m ?? []).filter(m => getLang() === 'ky' || TR_MEANING[m]?.[getLang() as 'en' | 'ru'] !== '');
    if (!shown.length && !block.ar?.length) return null;
    return (
        <div className="mt-2">
            <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} className="inline-flex items-center gap-1.5 py-2.5 text-[0.88rem] transition-colors hover:text-[var(--gold)]" style={{ color: open ? 'var(--gold)' : 'var(--text-muted)' }}>
                {t('Мааниси')}<ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="tasbihat-meaning animate-fade-up">
                    {block.ar?.map((a, i) => <p key={`a${i}`} dir="rtl" lang="ar" className="quran-text text-[1.5rem] leading-[2.1] mb-3" style={{ color: 'var(--text-primary)' }}>{a}</p>)}
                    {shown.map((m, i) => <div key={i} className={i > 0 ? 'mt-2' : ''}><MeaningText m={m} /></div>)}
                </div>
            )}
        </div>
    );
};

const Passage: React.FC<{ surah: number; from: number; to: number }> = ({ surah, from, to }) => {
    const [open, setOpen] = useState(false);
    const [rows, setRows] = useState<Ayah[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [meaning, setMeaning] = useState<string[] | null>(null);
    useEffect(() => { if (open && !rows) loadSurah(surah).then(setRows).catch(() => setFailed(true)); }, [open, rows, surah]);
    useEffect(() => { if (open && !meaning) loadTranslation(surah).then(r => setMeaning(r.slice(from - 1, to).map(x => plainMeaning(x[0])))).catch(() => undefined); }, [open, meaning, surah, from, to]);
    return (
        <div className="mt-3 text-center">
            <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} className="inline-flex items-center gap-1.5 py-2.5 text-[0.88rem] transition-colors hover:text-[var(--gold)]" style={{ color: open ? 'var(--gold)' : 'var(--text-muted)' }}>
                {t('Арабча (мусхафтан)')}<ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="mt-2 py-4 animate-fade-up" style={{ borderTop: '1px solid var(--gold-dim)', borderBottom: '1px solid var(--gold-dim)' }}>
                    {failed && <p className="text-[0.85rem]" style={{ color: 'var(--text-muted)' }}>{t('Жүктөлгөн жок. Интернетти текшериңиз.')}</p>}
                    {rows && <p dir="rtl" lang="ar" className="quran-text quran-body text-[1.6rem]" style={{ color: 'var(--text-primary)' }}>{rows.slice(from - 1, to).map(r => r[0]).join(' ')}</p>}
                    {meaning && <p lang={translationLang()} className="mt-4 text-left text-[0.92em] leading-relaxed max-w-[38rem] mx-auto" style={{ color: 'var(--text-secondary)' }}>{meaning.map(m => m.replace(/\[\d+\]/g, '')).join(' ')}</p>}
                    <button type="button" onClick={() => go(`#/quran/${surah}:${from}`)} className="hit mt-3 text-[0.94rem] transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }}>{t('Куранда ачуу')} · {surah}:{from}–{to}</button>
                </div>
            )}
        </div>
    );
};

const Paragraph: React.FC<{ block: Block; all: boolean }> = ({ block, all }) => {
    const lines = useMemo(() => linesOf(block.parts ?? []), [block.parts]);
    const centred = !!block.c;
    if (block.b) return (
        <div className={`tasbihat-p is-lead ${centred ? 'text-center' : ''}`}>
            <span className="block">{local((block.parts ?? []).map(p => p[1]).join(''))}</span>
            {(block.m?.length || block.ar?.length) ? <Meaning block={block} all={all} /> : null}
        </div>
    );
    return (
        <div className={`tasbihat-p ${centred ? 'text-center' : ''} ${block.b ? 'is-lead' : ''}`}>
            {lines.map((line, i) => (
                line.repeat ? <Repeated key={i} line={line} centred={centred} /> : <span key={i} className="block"><Words parts={line.parts} /></span>
            ))}
            {(block.m?.length || block.ar?.length) ? <Meaning block={block} all={all} /> : null}
        </div>
    );
};

const OpenCounter: React.FC = () => {
    const [count, setCount] = useState(() => read().naaria ?? 0);
    const set = (n: number) => {
        const d = n - count;
        if (d !== 0 && n !== 0) saveZikr(addCount(loadZikr(), 'salawat', d, new Date(), 'tasbihat:naaria'));
        setCount(n); write({ naaria: n });
    };
    return (
        <div className="text-center mt-8 pt-8" style={{ borderTop: '1px solid var(--border)' }}>
            <button type="button" onClick={() => { set(count + 1); buzz(12); }} className="zikr-tap mx-auto w-44 h-44 rounded-full inline-flex flex-col items-center justify-center" style={{ border: '1px solid var(--gold)' }} aria-label={t('Саноо: {0}', count)}>
                <span key={count} className="zikr-number font-display text-[3.4rem] leading-none tabular" style={{ color: 'var(--text-primary)' }}>{count}</span>
                <span className="eyebrow mt-2">{t('Басыңыз')}</span>
            </button>
            <div className="ctools mt-5 max-w-[20rem] mx-auto">
                <button type="button" disabled={count === 0} onClick={() => set(Math.max(0, count - 1))} aria-label={t('Бирди кайтаруу')}><Minus className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.4} /><span>{t('Бирди кайтаруу')}</span></button>
                <span />
                <button type="button" disabled={count === 0} onClick={() => { if (window.confirm(t('Эсепти нөлдөн баштайбы?'))) set(0); }}><RotateCcw className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.4} /><span>{t('Кайра')}</span></button>
            </div>
        </div>
    );
};

const Reader: React.FC<{ id: string; theme: Theme; onToggleTheme: () => void }> = ({ id, theme, onToggleTheme }) => {
    const [data, setData] = useState<Tasbihat | null>(null);
    const [failed, setFailed] = useState(false);
    const [size, setSize] = useState(() => read().size ?? 1.2);
    const [all, setAll] = useState(() => !!read().meanings);
    const [script, setScript] = useState<Script>(() => { const v = read().script as string | undefined; return v === 'cyr' || v === 'lat' ? v : isEnglish() ? 'lat' : 'cyr'; });
    const [attempt, setAttempt] = useState(0);
    const [sizing, setSizing] = useState(false);
    const [lh, setLh] = useState(() => read().lh ?? 'calm');
    const [paper, setPaper] = useState(() => read().paper ?? 'page');
    const [width, setWidth] = useState(() => read().width ?? 'narrow');
    useEffect(() => {
        const el = document.documentElement;
        if (paper === 'page') el.removeAttribute('data-paper'); else el.setAttribute('data-paper', paper);
        return () => el.removeAttribute('data-paper');
    }, [paper]);
    const now = useNow(60_000);
    const [, redraw] = useState(0);
    const done = tasbihatDone(loadPractice(), id, tasbihatDay(loadCity(), now));
    useWakeLock();
    useEffect(() => {
        let alive = true;
        loadTasbihat(id).then(d => { if (alive) setData(d); }).catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; };
    }, [id, attempt]);
    useEffect(() => { window.scrollTo(0, 0); }, [id]);
    const resize = (by: number) => setSize(s => { const next = Math.min(1.9, Math.max(0.95, Math.round((s + by) * 100) / 100)); write({ size: next }); return next; });
    const toggleAll = () => setAll(v => { write({ meanings: !v }); return !v; });
    const finish = () => {
        const day = tasbihatDay(loadCity(), new Date());
        const next = !tasbihatDone(loadPractice(), id, day);
        savePractice(markTasbihat(loadPractice(), id, next, day));
        redraw(n => n + 1);
        if (next) buzz([30, 50, 90]);
    };

    const bar = useRef<HTMLDivElement>(null);
    const [part, setPart] = useState(0);
    useEffect(() => {
        const onScroll = () => {
            const max = document.documentElement.scrollHeight - window.innerHeight;
            if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
            const heads = [...document.querySelectorAll<HTMLElement>('[data-part]')];
            let cur = 0;
            for (const h of heads) if (h.getBoundingClientRect().top < 140) cur = Number(h.dataset.part);
            setPart(cur);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, [data]);

    // opened from the list of parts: go to that part once the words are there
    useEffect(() => {
        if (!data) return;
        let k: string | null = null;
        try { k = sessionStorage.getItem(AT); sessionStorage.removeItem(AT); } catch {}
        if (k === null) return;
        const id = window.setTimeout(() => document.querySelector(`.tasbihat-head[data-part="${Number(k) + 1}"]`)?.scrollIntoView({ block: 'start' }), 60);
        return () => window.clearTimeout(id);
    }, [data]);

    const order = TASBIHAT_ORDER as string[];
    const at = order.indexOf(id);
    const isPrayer = at >= 0;
    const next = isPrayer && at < order.length - 1 ? (order[at + 1] as TasbihatId) : null;
    const title = isPrayer ? t('{0} намазы', PRAYER_NAMES[id as TasbihatId]) : t('Ан-Наария салаваты');
    const heads = (data?.blocks ?? []).map((b, i) => ({ b, i })).filter(x => x.b.t === 'h');
    const chooseScript = (v: Script) => { setScript(v); write({ script: v }); };

    return (
        <ScriptCtx.Provider value={script}>
        <AppFrame page="tasbihat" title={title} back="#/tasbihat" theme={theme} onToggleTheme={onToggleTheme} ownBar>
            <div ref={bar} className="tasbihat-progress" aria-hidden="true" />
            <div>
            {failed && <Problem onRetry={() => { setFailed(false); setAttempt(n => n + 1); }} />}
            {!data && !failed && <Waiting />}
            {data && (
                <>
                    {heads.length > 0 && (
                        <div className="sticky top-0 z-30 quran-modebar">
                            <div className="mx-auto max-w-[46rem] t-parts" role="tablist" aria-label={t('Бөлүмдөр')} style={{ gridTemplateColumns: `repeat(${heads.length}, minmax(0, 1fr))` }}>
                                {heads.map(({ b, i }, k) => (
                                    <button key={i} data-chip={k + 1} role="tab" aria-selected={part === k + 1} data-on={part === k + 1 || undefined} data-past={part > k + 1 || undefined}
                                        onClick={() => document.getElementById(`s${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} title={titleCase(local(b.v ?? ''))} aria-label={`${k + 1}. ${titleCase(local(b.v ?? ''))}`}>
                                        <i aria-hidden="true"><span className="tabular">{k + 1}</span></i>
                                    </button>
                                ))}
                            </div>
                            <div className="t-parts-name" aria-hidden="true">{part > 0 ? titleCase(local(heads[part - 1]?.b.v ?? '')) : title}</div>
                        </div>
                    )}
                    <article className="tasbihat pt-6 pb-10 mx-auto w-full" data-lh={lh} data-width={width} style={{ fontSize: `${size}rem` }} lang="ky">
                        <header className="text-center pt-4 pb-2">
                            <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Тасбихат')}</div>
                            <h1 className="font-display text-[2.3rem] sm:text-[2.8rem] leading-tight mt-1" style={{ color: 'var(--text-primary)' }}>{title}</h1>
                            {heads.length > 0 && <div className="text-[0.8rem] mt-1" style={{ color: 'var(--text-muted)' }}>{t('{0} бөлүм', heads.length)}</div>}
                        </header>
                        {data.blocks.map((b, i) => {
                            if (b.t !== 'h') return <Paragraph key={i} block={b} all={all} />;
                            const k = heads.findIndex(x => x.i === i) + 1;
                            const passage = PASSAGES[b.v ?? ''];
                            return (
                                <React.Fragment key={i}>
                                    <h2 id={`s${i}`} data-part={k} className="tasbihat-head">
                                        <span className="tasbihat-head-num"><span>{k}</span></span>
                                        <span className="tasbihat-head-title">{titleCase(local(b.v ?? ''))}</span>
                                    </h2>
                                    {passage && <Passage {...passage} />}
                                </React.Fragment>
                            );
                        })}
                        {id === NAARIA && <OpenCounter />}
                        {isPrayer && (
                            <div className="mt-12 pt-10 text-center tasbihat-finish">
                                <button type="button" onClick={finish} aria-pressed={done} aria-label={t('Окудум')} className={`tasbihat-done ${done ? 'is-done' : ''}`}>
                                    <Check className="w-7 h-7" />
                                </button>
                                <div className="font-display text-[1.5rem] mt-4" style={{ color: done ? 'var(--gold)' : 'var(--text-primary)' }}>{done ? t('Бүгүн окулду') : t('Окудум')}</div>
                                <p className="text-[0.78rem] mt-1" style={{ color: 'var(--text-muted)' }}>{t('Аптанын эсебине кошулат (ТСП).')}</p>
                            </div>
                        )}
                        {next && (
                            <button onClick={() => go(`#/tasbihat/${next}`)} className="mt-8 w-full flex items-center justify-center gap-2 py-3 text-[0.94rem] transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)', borderTop: '1px solid var(--border)' }}>
                                {t('Кийинки: {0}', PRAYER_NAMES[next])}<ChevronRight className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </article>
                </>
            )}
            {sizing && (
                <div className="t-size t-comfort animate-fade-up" role="dialog" aria-label={t('Окуу ыңгайы')}>
                    <div className="t-c-row">
                        <span>{t('Тамга')}</span>
                        <span className="t-c-step">
                            <button onClick={() => resize(-0.1)} aria-label={t('Тамганы кичирейтүү')}><Minus className="w-4 h-4" /></button>
                            <b className="font-display tabular">{Math.round(size * 100 / 1.2)}%</b>
                            <button onClick={() => resize(0.1)} aria-label={t('Тамганы чоңойтуу')}><Plus className="w-4 h-4" /></button>
                        </span>
                    </div>
                    <div className="t-c-row">
                        <span>{t('Саптар')}</span>
                        <span className="t-c-opts">{([['snug', t('Тыгыз')], ['calm', t('Орто')], ['airy', t('Кенен')]] as const).map(([k, l]) => <button key={k} data-on={lh === k || undefined} onClick={() => { setLh(k); write({ lh: k }); }}>{l}</button>)}</span>
                    </div>
                    <div className="t-c-row">
                        <span>{t('Барак')}</span>
                        <span className="t-c-opts">{([['page', theme === 'dark' ? t('Караңгы') : t('Ак')], ['sepia', t('Сепия')], ['dusk', t('Кеч')]] as const).map(([k, l]) => <button key={k} data-paper-swatch={k} data-on={paper === k || undefined} onClick={() => { setPaper(k); write({ paper: k }); }}><i />{l}</button>)}</span>
                    </div>
                    <div className="t-c-row">
                        <span>{t('Тилке')}</span>
                        <span className="t-c-opts">{([['narrow', t('Тар')], ['wide', t('Кенен')]] as const).map(([k, l]) => <button key={k} data-on={width === k || undefined} onClick={() => { setWidth(k); write({ width: k }); }}>{l}</button>)}</span>
                    </div>
                </div>
            )}
            <nav className="t-bar" aria-label={t('Окуу')}>
                <div className="t-bar-row">
                <button onClick={() => goBack('#/tasbihat')}><ArrowLeft strokeWidth={1.5} /><span>{t('Артка')}</span></button>
                <button onClick={() => chooseScript(script === 'cyr' ? 'lat' : 'cyr')} aria-label={t('Жазуу')}><b className="t-bar-glyph">{script === 'cyr' ? 'Кк' : 'Aa'}</b><span>{script === 'cyr' ? t('Кирилл') : t('Латын')}</span></button>
                <button onClick={toggleAll} aria-pressed={all} data-on={all || undefined}><BookText strokeWidth={1.5} /><span>{t('Мааниси')}</span></button>
                <button onClick={() => setSizing(v => !v)} aria-expanded={sizing} data-on={sizing || undefined}><Type strokeWidth={1.5} /><span>{t('Тамга')}</span></button>
                </div>
            </nav>
            </div>
        </AppFrame>
        </ScriptCtx.Provider>
    );
};

export const TasbihatPage: React.FC<{ arg: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg, theme, onToggleTheme }) => (
    isTasbihat(arg) ? <Reader key={arg} id={arg} theme={theme} onToggleTheme={onToggleTheme} /> : <List theme={theme} onToggleTheme={onToggleTheme} />
);
