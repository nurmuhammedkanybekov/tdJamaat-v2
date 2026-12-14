// #/dua — duas: the Quran's own (read from our mushaf text and its
// translation, by verse), and Hisn al-Muslim's by what one is doing, as the
// book publishes them. Any of them can be kept under "Saved".
import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, ChevronDown, ChevronRight, Copy, Check, Search, X } from 'lucide-react';
import type { Theme as AppTheme } from '../theme';
import { getLang, t } from '../i18n';
import { AppFrame } from './AppFrame';
import { go } from './route';
import type { Ayah, Rendering, Surah } from './quranData';
import { loadIndex, loadSurah, loadTranslation, plainMeaning } from './quranData';
import type { Hisn, HisnDua, QuranDua } from './duaData';
import { QURAN_DUAS, THEMES, loadHisn, loadSaved, toggleSaved } from './duaData';

type Tab = 'quran' | 'saved' | string;

const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };

const SaveButton: React.FC<{ k: string; saved: string[]; onSaved: (s: string[]) => void }> = ({ k, saved, onSaved }) => {
    const on = saved.includes(k);
    return (
        <button type="button" className="dua-save" data-on={on || undefined} aria-pressed={on} aria-label={on ? t('Сакталгандардан алып салуу') : t('Сактоо')} onClick={() => onSaved(toggleSaved(k))}>
            {on ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
        </button>
    );
};

const CopyButton: React.FC<{ text: string }> = ({ text }) => {
    const [done, setDone] = useState(false);
    return (
        <button type="button" className="dua-save" aria-label={t('Көчүрүү')} onClick={() => copy(text).then(ok => { if (ok) { setDone(true); window.setTimeout(() => setDone(false), 1800); } })}>
            {done ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        </button>
    );
};

/** One dua of the Quran: its verses as the mushaf writes them, and their meaning. */
const QuranCard: React.FC<{ d: QuranDua; index: Surah[] | null; saved: string[]; onSaved: (s: string[]) => void }> = ({ d, index, saved, onSaved }) => {
    const [verses, setVerses] = useState<Ayah[] | null>(null);
    const [meaning, setMeaning] = useState<Rendering[] | null>(null);
    useEffect(() => {
        let alive = true;
        loadSurah(d.s).then(v => { if (alive) setVerses(v); }).catch(() => undefined);
        loadTranslation(d.s).then(v => { if (alive) setMeaning(v); }).catch(() => undefined);
        return () => { alive = false; };
    }, [d.s]);
    const range = Array.from({ length: d.b - d.a + 1 }, (_, i) => d.a + i);
    const ref = d.a === d.b ? `${d.s}:${d.a}` : `${d.s}:${d.a}–${d.b}`;
    const key = `q:${d.s}:${d.a}`;
    const arabic = verses ? range.map(a => verses[a - 1]?.[0] ?? '').join(' ') : '';
    return (
        <article className="dua">
            <header className="dua-head">
                <h3 className="font-display">{d.title()}</h3>
                <span className="dua-tools">
                    {arabic && <CopyButton text={arabic} />}
                    <SaveButton k={key} saved={saved} onSaved={onSaved} />
                </span>
            </header>
            {verses ? <p className="dua-ar quran-text" dir="rtl" lang="ar">{arabic}</p> : <div className="skeleton h-8 my-4" />}
            {meaning && <p className="dua-mean">{range.map(a => plainMeaning(meaning[a - 1]?.[0] ?? '')).join(' ')}</p>}
            <button type="button" className="dua-ref" onClick={() => go(`#/quran/${d.s}:${d.a}`)}>
                {index?.[d.s - 1]?.name ?? ''} · <span className="tabular">{ref}</span><ChevronRight className="w-3.5 h-3.5" />
            </button>
        </article>
    );
};

/** One dua of Hisn al-Muslim, as the book gives it. */
const HisnCard: React.FC<{ d: HisnDua; reading: boolean; saved: string[]; onSaved: (s: string[]) => void }> = ({ d, reading, saved, onSaved }) => (
    <article className="dua is-hisn">
        <header className="dua-head">
            {d.n > 1 ? <span className="dua-times tabular">{t('{0} жолу', d.n)}</span> : <span />}
            <span className="dua-tools">
                <CopyButton text={d.ar} />
                <SaveButton k={`h:${d.id}`} saved={saved} onSaved={onSaved} />
            </span>
        </header>
        <p className="dua-ar is-naskh" dir="rtl" lang="ar">{d.ar}</p>
        {reading && d.tr && <p className="dua-tr" lang="en">{d.tr}</p>}
        <p className="dua-mean" lang="en">{d.en}</p>
    </article>
);

export const DuaPage: React.FC<{ theme: AppTheme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const [tab, setTab] = useState<Tab>('quran');
    const [open, setOpen] = useState<number | null>(null);
    const [hisn, setHisn] = useState<Hisn | null>(null);
    const [failed, setFailed] = useState(false);
    const [index, setIndex] = useState<Surah[] | null>(null);
    const [saved, setSaved] = useState<string[]>(loadSaved);
    const [reading, setReading] = useState(false);
    const [q, setQ] = useState('');
    useEffect(() => { loadIndex().then(setIndex).catch(() => undefined); }, []);
    useEffect(() => { if (tab !== 'quran' && !hisn) loadHisn().then(setHisn).catch(() => setFailed(true)); }, [tab, hisn]);
    useEffect(() => { if (q.trim() && !hisn) loadHisn().then(setHisn).catch(() => setFailed(true)); }, [q, hisn]);

    const theme_ = THEMES.find(x => x.key === tab);
    const english = getLang() === 'en';
    const total = hisn ? Object.values(hisn).reduce((n, c) => n + c.items.length, 0) : 164;

    // Search: titles in any language, and the English meaning.
    const found = useMemo(() => {
        const s = q.trim().toLowerCase();
        if (!s) return null;
        const qd = QURAN_DUAS.filter(d => d.title().toLowerCase().includes(s) || `${d.s}:${d.a}`.startsWith(s));
        // A theme's name finds all its chapters ("сапар": every travel dua).
        const chapters = THEMES.flatMap(th => th.chapters.map(c => [c, th.title().toLowerCase().includes(s)] as const))
            .filter(([[id, title], byTheme]) => byTheme || title().toLowerCase().includes(s) || (hisn?.[id]?.en ?? '').toLowerCase().includes(s) || (hisn?.[id]?.items ?? []).some(x => x.en.toLowerCase().includes(s)))
            .map(([c]) => c);
        return { qd, chapters };
    }, [q, hisn]);

    const chapterRow = ([id, title]: [number, () => string]) => {
        const c = hisn?.[id];
        const isOpen = open === id;
        return (
            <li key={id} className="dua-ch" data-open={isOpen || undefined}>
                <button type="button" className="dua-ch-row" onClick={() => setOpen(isOpen ? null : id)} aria-expanded={isOpen}>
                    <span className="flex-1 min-w-0">
                        <b className="font-display">{title()}</b>
                        {c && <small lang="ar" dir="rtl" className="is-naskh">{c.ar}</small>}
                    </span>
                    {c && <span className="dua-ch-n tabular">{c.items.length}</span>}
                    <ChevronDown className="dua-chev w-4 h-4" />
                </button>
                {isOpen && c && <div className="dua-ch-open">{c.items.map(d => <HisnCard key={d.id} d={d} reading={reading} saved={saved} onSaved={setSaved} />)}</div>}
            </li>
        );
    };

    const hisnById = (id: number): HisnDua | null => {
        if (!hisn) return null;
        for (const c of Object.values(hisn)) { const d = c.items.find(x => x.id === id); if (d) return d; }
        return null;
    };

    return (
        <AppFrame page="dua" title={t('Дубалар')} sub={t('Курандан {0} дуба · «Хиснул-муслимден» {1}', QURAN_DUAS.length, total)} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[46rem] mx-auto">
                <label className="relative block">
                    <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                    <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Издөө: уктаар алдында, сапар, кайгы…')} aria-label={t('Издөө')} inputMode="search" className="w-full pl-7 pr-8 py-3 text-[1.05rem] bg-transparent outline-none" style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--text-primary)' }} />
                    {q && <button onClick={() => setQ('')} aria-label={t('Тазалоо')} className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center" style={{ color: 'var(--text-muted)' }}><X className="w-4 h-4" /></button>}
                </label>

                {!found && (
                    <div className="chip-row mt-5" role="tablist">
                        <button role="tab" aria-selected={tab === 'quran'} className={`chip ${tab === 'quran' ? 'is-active' : ''}`} onClick={() => setTab('quran')}>{t('Курандан')}</button>
                        {THEMES.map(th => <button key={th.key} role="tab" aria-selected={tab === th.key} className={`chip ${tab === th.key ? 'is-active' : ''}`} onClick={() => { setTab(th.key); setOpen(th.chapters.length === 1 ? th.chapters[0][0] : null); }}>{th.title()}</button>)}
                        <button role="tab" aria-selected={tab === 'saved'} className={`chip ${tab === 'saved' ? 'is-active' : ''}`} onClick={() => setTab('saved')}>{t('Сакталгандар')}{saved.length ? ` · ${saved.length}` : ''}</button>
                    </div>
                )}

                {tab !== 'quran' && !found && (
                    <div className="dua-opts">
                        <button type="button" role="switch" aria-checked={reading} data-on={reading || undefined} onClick={() => setReading(r => !r)} className="dua-switch">{t('Латынча окулушу')}<span className="tj-knob" aria-hidden="true"><i /></span></button>
                        {!english && <span className="dua-note">{t('Мааниси булактагыдай, англис тилинде')}</span>}
                    </div>
                )}

                {failed && tab !== 'quran' && <p className="py-10 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Жүктөлгөн жок. Интернетти текшериңиз.')}</p>}

                {found ? (
                    <div className="mt-4">
                        {found.qd.map(d => <QuranCard key={`${d.s}:${d.a}`} d={d} index={index} saved={saved} onSaved={setSaved} />)}
                        <ol className="dua-chs">{found.chapters.map(chapterRow)}</ol>
                        {!found.qd.length && !found.chapters.length && <p className="py-10 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Табылган жок')}</p>}
                    </div>
                ) : tab === 'quran' ? (
                    <div className="mt-4">{QURAN_DUAS.map(d => <QuranCard key={`${d.s}:${d.a}`} d={d} index={index} saved={saved} onSaved={setSaved} />)}</div>
                ) : tab === 'saved' ? (
                    saved.length ? (
                        <div className="mt-4">
                            {saved.map(k => {
                                const [kind, x, y] = k.split(':');
                                if (kind === 'q') { const d = QURAN_DUAS.find(z => z.s === Number(x) && z.a === Number(y)); return d ? <QuranCard key={k} d={d} index={index} saved={saved} onSaved={setSaved} /> : null; }
                                const d = hisnById(Number(x));
                                return d ? <HisnCard key={k} d={d} reading={reading} saved={saved} onSaved={setSaved} /> : null;
                            })}
                        </div>
                    ) : <p className="py-10 text-center italic" style={{ color: 'var(--text-muted)' }}>{t('Дубанын белгисин басып сактасаңыз, ушул жерге чогулат.')}</p>
                ) : theme_ && (
                    hisn ? <ol className="dua-chs">{theme_.chapters.map(chapterRow)}</ol> : !failed && <div className="py-10 flex justify-center"><div className="skeleton h-1 w-24" /></div>
                )}

                <p className="text-[0.78rem] italic mt-10 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {t('Курандагы дубалар Мадина мусхафынан, мааниси Куран барагындагы котормодон. Калгандары: «Хиснул-муслим» (Саъид ибн Вахф ал-Кахтаний), hisnmuslim.com; араб тексти, окулушу жана англисче мааниси булактагыдай берилди.')}
                </p>
            </div>
        </AppFrame>
    );
};
