import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, FileText, Loader2, Minus, Pause, Play, Plus, ScrollText, X } from 'lucide-react';
import { t } from '../i18n';
import { Sheet } from '../components/ui';
import type { Theme } from '../theme';
import { go } from './route';
import { RECITERS, loadReciter, recite, saveReciter, stopRecitation, useRecitation } from './recitation';
import type { PageFlow, ReadMode } from './quranStore';
import { useTajweed } from './useTajweed';
import { useTranslit } from './useTranslit';
import { useQuranView, useReadPages, useTodayShare } from './quranView';
import { TajweedLegend } from './QuranTajweed';
import { TajweedSheet } from './QuranHelp';
import { ReadSheet } from './ReadSheet';
import { loadPractice, pageTimesOn, readPages, readTranslation, savePractice, trCount, trTimesOn, unreadPage, unreadTranslation } from './practice';
import { saveMarkedAt } from './quranStore';
import { dayKey } from '../utils/zikr';

export const ReaderTop: React.FC<{
    left: React.ReactNode; ar?: string; title: React.ReactNode; sub?: React.ReactNode; onTitle: () => void; onSettings: () => void; hidden?: boolean;
    count?: React.ReactNode;
    line?: number;
}> = ({ left, ar, title, sub, onTitle, onSettings, hidden, count, line }) => {
    const pct = line === undefined ? null : Math.min(100, Math.max(0, line * 100));
    return (
        <header className="qr-top" data-hidden={hidden || undefined}>
            <div className="qr-top-in">
                <span className="qr-top-l">
                    <button type="button" onClick={() => go('#/quran')} aria-label={t('Мазмуну')} className="qr-ic"><ArrowLeft className="w-5 h-5" strokeWidth={1.5} /></button>
                    <span className="qr-top-juz tabular">{left}{count ? <small>{count}</small> : null}</span>
                </span>
                <button type="button" className="qr-top-title" onClick={onTitle} aria-label={t('Өтүү')}>
                    {ar ? <span dir="rtl" lang="ar" className="quran-text qr-top-ar">{ar}</span> : <span className="font-display">{title}</span>}
                    <small className="tabular">{ar ? <>{title}{sub ? ' · ' : ''}</> : null}{sub}<ChevronDown className="w-3 h-3" /></small>
                </button>
                <span className="qr-top-r">
                    <button type="button" onClick={onSettings} aria-label={t('Окуу жөндөөлөрү')} className="qr-ic qr-aa"><span className="font-display">Aa</span></button>
                </span>
            </div>
            {pct !== null && <span className="qr-juzline" aria-hidden="true"><i style={{ width: `${pct}%` }} /><b style={{ left: `clamp(6px, ${pct}%, calc(100% - 6px))` }} /></span>}
        </header>
    );
};

export const PageMark: React.FC<{ page: number; translation?: boolean }> = ({ page, translation }) => {
    const [open, setOpen] = useState(false);
    const { today } = useReadPages();
    const share = useTodayShare();
    const trToday = trCount(loadPractice(), dayKey(new Date()));
    const done = translation ? trTimesOn(loadPractice(), page, dayKey(new Date())) > 0 : today.has(page);
    return (
        <>
            <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={`qr-gem ${done ? 'is-done' : ''}`}
                aria-label={`${done ? t('Окулду') : t('Окудум')} · ${t('Бүгүн окулган беттер: {0}', share.read)}`}>
                <span className="qr-gem-d" aria-hidden="true">{done && <Check className="w-3.5 h-3.5" strokeWidth={2.6} />}</span>
                <span className="qr-gem-t">
                    <b>{done ? t('Окулду') : t('Окудум')}</b>
                    <small className="tabular">{translation ? t('котормо · бүгүн {0}', trToday) : share.target ? t('бүгүн {0}/{1}', share.read, share.target) : t('бүгүн {0}', share.read)}</small>
                </span>
            </button>
            {open && createPortal(<ReadSheet page={page} translation={translation} onClose={() => setOpen(false)} />, document.body)}
        </>
    );
};

export const ReadDone: React.FC<{ pages: number[]; label: string; translation?: boolean }> = ({ pages, label, translation }) => {
    useReadPages();
    const share = useTodayShare();
    const store = loadPractice();
    const k = dayKey(new Date());
    const times = pages.length ? Math.min(...pages.map(p => (translation ? trTimesOn(store, p, k) : pageTimesOn(store, p, k)))) : 0;
    const read = () => { savePractice(translation ? readTranslation(loadPractice(), pages) : readPages(loadPractice(), pages)); saveMarkedAt(Math.max(...pages)); };
    const undo = () => { let s = loadPractice(); for (const p of pages) s = translation ? unreadTranslation(s, p) : unreadPage(s, p); savePractice(s); };
    const n = pages.length;
    return (
        <div className="cvs-fin read-done">
            {times > 0 ? (
                <>
                    <button type="button" className="cvs-read" aria-pressed="true" data-on onClick={undo} title={t('Кайтаруу')} aria-label={`${label}: ${t('Окулду')}. ${t('Кайтаруу')}`}>
                        <i aria-hidden="true"><Check className="w-3.5 h-3.5" strokeWidth={2} /></i><span>{t('Окулду')}</span>{times > 1 && <b className="tabular">×{times}</b>}
                    </button>
                    <button type="button" className="cvs-again" onClick={read}><Plus className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />{t('Дагы окудум')}</button>
                </>
            ) : (
                <button type="button" className="cvs-read" aria-pressed="false" onClick={read} aria-label={`${label}: ${t('Окудум')}`}>
                    <i aria-hidden="true" /><span>{n > 1 ? t('Окудум · {0} бет', n) : t('Окудум')}</span>
                </button>
            )}
            {translation
                ? <small className="read-done-n tabular">{t('Котормо катары эсептелет')}{trCount(store, k) ? ` · ${t('бүгүн {0}', trCount(store, k))}` : ''}</small>
                : share.read > 0 && <small className="read-done-n tabular">{share.target ? t('бүгүн {0}/{1}', share.read, share.target) : t('Бүгүн окулган беттер: {0}', share.read)}</small>}
        </div>
    );
};

const useShareDone = () => {
    const share = useTodayShare();
    const was = useRef(share.target !== null && share.read >= share.target);
    const [say, setSay] = useState(false);
    useEffect(() => {
        const now = share.target !== null && share.read >= share.target;
        if (now && !was.current) { setSay(true); const id = window.setTimeout(() => setSay(false), 4200); was.current = now; return () => window.clearTimeout(id); }
        was.current = now;
    }, [share.read, share.target]);
    return say;
};

export const ReaderDock: React.FC<{
    page: number; label: React.ReactNode; onLabel: () => void;
    prev?: () => void; next?: () => void; prevLabel: string; nextLabel: string;
    listenFrom: () => { surah: number; ayah: number }; hidden?: boolean; tajweedKey?: boolean; translation?: boolean;
}> = ({ page, label, onLabel, prev, next, prevLabel, nextLabel, listenFrom, hidden, tajweedKey, translation }) => {
    const rec = useRecitation();
    const shareDone = useShareDone();
    return (
        <div className="qr-dock" data-hidden={hidden || undefined}>
            {shareDone && <p className="qr-seal" role="status"><i aria-hidden="true" />{t('Бүгүнкү үлүш окулду. Машаллах!')}</p>}
            {(rec.playing || rec.failed) && rec.surah && (
                <p className="qr-voice tabular" aria-live="polite" data-failed={rec.failed || undefined}>
                    {rec.failed ? t('Үн ачылган жок. Интернетти текшериңиз.') : `${loadReciter().name} · ${rec.surah}:${rec.ayah}${rec.times ? ` · ${rec.round}/${rec.times}` : ''}`}
                </p>
            )}
            <div className="qr-dock-in">
                {page > 0 ? <PageMark page={page} translation={translation} /> : <span />}
                <div className="qr-turn" role="group" aria-label={t('Барактар')}>
                    <button type="button" className="qr-ic" disabled={!next} onClick={next} aria-label={nextLabel}><ChevronLeft className="w-4 h-4" /></button>
                    <button type="button" className="qr-turn-n tabular" onClick={onLabel} aria-label={t('Өтүү')}>{label}</button>
                    <button type="button" className="qr-ic" disabled={!prev} onClick={prev} aria-label={prevLabel}><ChevronRight className="w-4 h-4" /></button>
                </div>
                <span className="qr-dock-r">
                    {tajweedKey && <TajweedKey />}
                    <button type="button" onClick={() => { if (rec.playing) stopRecitation(); else { const at = listenFrom(); recite(at.surah, at.ayah); } }}
                        aria-label={rec.playing ? t('Токтотуу') : t('Угуу')} className="qr-play" data-failed={rec.failed || undefined} data-on={rec.playing || undefined}>
                        <span>{rec.loading ? <Loader2 className="w-5 h-5 animate-spin" /> : rec.playing ? <Pause className="w-[1.1rem] h-[1.1rem]" fill="currentColor" /> : <Play className="w-[1.1rem] h-[1.1rem] ml-0.5" fill="currentColor" />}</span>
                    </button>
                </span>
            </div>
        </div>
    );
};

const TajweedKey: React.FC = () => {
    const [open, setOpen] = useState(false);
    const [full, setFull] = useState(false);
    useEffect(() => {
        if (!open) return;
        const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [open]);
    return (
        <>
            <button type="button" className="qr-tjkey" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-label={t('Тажвид түстөрү')}>
                <i className="tj-key tj-m6" /><i className="tj-key tj-m1" /><i className="tj-key tj-gh" /><i className="tj-key tj-qq" />
            </button>
            {open && (
                <>
                    <div className="qr-pop-veil" onClick={() => setOpen(false)} aria-hidden="true" />
                    <div className="qr-pop" role="dialog" aria-label={t('Тажвид түстөрү')}>
                        <div className="qr-pop-h"><span className="eyebrow">{t('Тажвид түстөрү')}</span><button type="button" className="qr-ic" onClick={() => setOpen(false)} aria-label={t('Жабуу')}><X className="w-4 h-4" /></button></div>
                        <TajweedLegend compact />
                        <button type="button" className="qr-pop-more" onClick={() => { setOpen(false); setFull(true); }}>{t('Эрежелер толук')}<ChevronRight className="w-3.5 h-3.5" /></button>
                    </div>
                </>
            )}
            {full && <TajweedSheet onClose={() => setFull(false)} />}
        </>
    );
};

const MODES: Array<{ m: ReadMode; label: () => string; note: () => string; Icon: typeof BookOpen }> = [
    { m: 'page', label: () => t('Бет'), note: () => t('Мусхафтын бир бети, ар бир аяттын мааниси менен. Бетти окуп, белгилеп, кийинкисине өтөсүз.'), Icon: FileText },
    { m: 'surah', label: () => t('Сүрө'), note: () => t('Сүрө башынан аягына чейин, аят-аяттан, мааниси менен.'), Icon: ScrollText },
    { m: 'mushaf', label: () => t('Мусхаф'), note: () => t('Басылган китептегидей таза бет, бир экранга бир бет.'), Icon: BookOpen }
];

const Chip: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }> = ({ on, onClick, children, disabled }) => (
    <button type="button" role="switch" aria-checked={on} className="qs-chip" data-on={on || undefined} onClick={onClick} disabled={disabled}>
        <span className="qs-check" aria-hidden="true">{on && <Check className="w-3 h-3" strokeWidth={3} />}</span>{children}
    </button>
);

export const ReaderSettings: React.FC<{
    mode: ReadMode; onMode: (m: ReadMode) => void; size: number; onResize: (by: number) => void;
    flow?: PageFlow; onFlow?: (f: PageFlow) => void; theme: Theme; onToggleTheme: () => void; onClose: () => void;
}> = ({ mode, onMode, size, onResize, flow, onFlow, theme, onToggleTheme, onClose }) => {
    const [view, setView] = useQuranView();
    const [taj, setTaj] = useTajweed();
    const [tl, setTl] = useTranslit();
    const [reciter, setReciter] = useState(loadReciter().id);
    const [voices, setVoices] = useState(false);
    const fitted = mode === 'mushaf' && flow === 'page' && view.fit;
    const colour = view.tone === 'paper' ? 'paper' : theme;
    const setColour = (c: 'light' | 'paper' | 'dark') => {
        setView({ tone: c === 'paper' ? 'paper' : 'app' });
        if ((c === 'dark') !== (theme === 'dark')) onToggleTheme();
    };
    const note = MODES.find(x => x.m === mode)!.note();
    return createPortal(
        <Sheet title={t('Окуу жөндөөлөрү')} onClose={onClose} width="30rem">
            <div className="qs qset px-5 sm:px-6 pt-4 pb-6">
                <div className="eyebrow">{t('Окуу түрү')}</div>
                <div className="qs-modes" role="radiogroup" aria-label={t('Окуу түрү')}>
                    {MODES.map(({ m, label, Icon }) => (
                        <button key={m} type="button" role="radio" aria-checked={mode === m} data-on={mode === m || undefined} onClick={() => { if (m !== mode) { onMode(m); onClose(); } }}>
                            <Icon className="w-5 h-5" strokeWidth={1.6} /><span>{label()}</span>
                        </button>
                    ))}
                </div>
                <p className="qs-note">{note}</p>

                {mode === 'mushaf' && flow && onFlow && (
                    <>
                        <div className="eyebrow mt-6">{t('Барактар')}</div>
                        <div className="qs-seg" role="radiogroup" aria-label={t('Барактар')}>
                            {([['page', t('Барактап')], ['scroll', t('Үзгүлтүксүз')]] as const).map(([k, l]) => (
                                <button key={k} type="button" role="radio" aria-checked={flow === k} data-on={flow === k || undefined} onClick={() => onFlow(k)}>{l}</button>
                            ))}
                        </div>
                    </>
                )}

                <div className="eyebrow mt-6">{t('Көрүнүшү')}</div>
                <div className="qs-chips">
                    {mode !== 'mushaf' && <Chip on={view.ar} onClick={() => setView({ ar: !view.ar })}>{t('Арабча')}</Chip>}
                    {mode !== 'mushaf' && <Chip on={view.tr} onClick={() => setView({ tr: !view.tr })}>{t('Мааниси')}</Chip>}
                    {mode !== 'mushaf' && <Chip on={tl} onClick={() => setTl(!tl)}>{t('Транскрипция')}</Chip>}
                    <Chip on={taj} onClick={() => setTaj(!taj)} disabled={mode !== 'mushaf' && !view.ar}>{t('Тажвид түстөрү')}</Chip>
                    {mode !== 'mushaf' && <Chip on={view.memo} onClick={() => setView({ memo: !view.memo, ar: true })}>{t('Жаттоо')}</Chip>}
                    {mode === 'mushaf' && flow === 'page' && <Chip on={view.fit} onClick={() => setView({ fit: !view.fit })}>{t('Бетти экранга батыруу')}</Chip>}
                </div>
                {view.memo && mode !== 'mushaf' && <p className="qs-note">{t('Жаттоо: ар бир аяттын биринчи сөзү гана көрүнөт. Эсиңизден окуп, текшерүү үчүн аятты басыңыз. Аятты үч жолу угуу үчүн: аяттын номери → «3 жолу».')}</p>}
                {tl && mode !== 'mushaf' && <p className="qs-note">{t('Транскрипция латын тамгалары менен. Туура окуу үчүн мугалимден үйрөнүңүз.')}</p>}

                <div className="eyebrow mt-6">{t('Тамганын өлчөмү')}</div>
                {fitted ? (
                    <p className="qs-note">{t('Бет экранга батырылат, өлчөмү өзү тандалат. Чоңураак керек болсо, «Бетти экранга батыруу» дегенди өчүрүңүз.')}</p>
                ) : (
                    <div className="qs-size">
                        <button type="button" className="qr-ic" onClick={() => onResize(-0.2)} aria-label={t('Тамганы кичирейтүү')}><Minus className="w-4 h-4" /></button>
                        <span dir="rtl" lang="ar" className="quran-text" style={{ fontSize: `${Math.min(size, 2.6)}rem` }}>بِسۡمِ ٱللَّهِ</span>
                        <button type="button" className="qr-ic" onClick={() => onResize(0.2)} aria-label={t('Тамганы чоңойтуу')}><Plus className="w-4 h-4" /></button>
                    </div>
                )}

                <div className="eyebrow mt-6">{t('Беттин түсү')}</div>
                <div className="qs-tones" role="radiogroup" aria-label={t('Беттин түсү')}>
                    {([['light', t('Жарык')], ['paper', t('Кагаз')], ['dark', t('Караңгы')]] as const).map(([k, l]) => (
                        <button key={k} type="button" role="radio" aria-checked={colour === k} data-on={colour === k || undefined} onClick={() => setColour(k)}>
                            <span className={`qs-swatch is-${k}`} aria-hidden="true"><i>ب</i></span>{l}
                        </button>
                    ))}
                </div>

                <div className="eyebrow mt-6">{t('Кари')}</div>
                <button type="button" className="qs-pick" onClick={() => setVoices(v => !v)} aria-expanded={voices}>
                    <span className="flex-1 text-left">{RECITERS.find(r => r.id === reciter)?.name}</span>
                    <ChevronDown className="w-4 h-4" style={{ transform: voices ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />
                </button>
                {voices && (
                    <div className="qs-voices">
                        {RECITERS.map(r => (
                            <button key={r.id} type="button" onClick={() => { saveReciter(r.id); setReciter(r.id); setVoices(false); }} data-on={reciter === r.id || undefined}>
                                <span className="w-4">{reciter === r.id && <Check className="w-4 h-4" />}</span>{r.name}
                            </button>
                        ))}
                        <p className="qs-note">{t('Үн: everyayah.com (интернет керек).')}</p>
                    </div>
                )}
            </div>
        </Sheet>,
        document.body
    );
};
