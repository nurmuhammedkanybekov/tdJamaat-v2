// Жевшен, to read: one section at a time, each line in Arabic, its reading
// in Turkish letters and (when asked for) its Turkish meaning. The text is
// Hayırhah's (public/cevsen/README.md), shown exactly as stored. Marking a
// section read here is the same mark as on the Zikr page's tracker.
import React, { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { t } from '../i18n';
import type { CevsenStore } from '../utils/cevsen';
import { CEVSEN_PARTS, nextPart } from '../utils/cevsen';
import { go } from './route';

export interface CevsenSection { n: number; ar: string[]; tr: string[]; meal: string[] }
let cache: CevsenSection[] | null = null;
const loadCevsen = async (): Promise<CevsenSection[]> => {
    if (cache) return cache;
    const res = await fetch('/cevsen/cevsen.json');
    if (!res.ok) throw new Error(String(res.status));
    return (cache = await res.json() as CevsenSection[]);
};

const SHOW_KEY = 'tdjamaat-cevsen-show';
type Show = { tr: boolean; meal: boolean };
const loadShow = (): Show => { try { return { tr: true, meal: false, ...JSON.parse(localStorage.getItem(SHOW_KEY) ?? '{}') as Partial<Show> }; } catch { return { tr: true, meal: false }; } };

export const CevsenReader: React.FC<{ part: number | null; store: CevsenStore; onToggle: (n: number) => void }> = ({ part, store, onToggle }) => {
    const [all, setAll] = useState<CevsenSection[] | null>(cache);
    const [failed, setFailed] = useState(false);
    const [show, setShow] = useState<Show>(loadShow);
    useEffect(() => { if (all) return; loadCevsen().then(setAll).catch(() => setFailed(true)); }, [all]);
    useEffect(() => { try { localStorage.setItem(SHOW_KEY, JSON.stringify(show)); } catch { /* not critical */ } }, [show]);
    const n = part && part >= 1 && part <= CEVSEN_PARTS + 1 ? part : nextPart(store);
    useEffect(() => { window.scrollTo(0, 0); }, [n]);
    const open = (k: number) => go(`#/zikr/cevsen/${k}`);

    if (failed) return <p className="text-center py-16" style={{ color: 'var(--text-secondary)' }}>{t('Жүктөлгөн жок. Интернетти текшериңиз.')}</p>;
    if (!all) return <div className="py-20 flex justify-center" aria-busy="true"><div className="skeleton h-1 w-24" /></div>;
    const s = all[n - 1];
    const closing = n > CEVSEN_PARTS;
    const read = store.parts.includes(n);

    return (
        <article className="cvr">
            <header className="cvr-head">
                <button type="button" className="cvr-step" onClick={() => open(n - 1)} disabled={n <= 1} aria-label={t('Мурунку бөлүм')}><ChevronLeft className="w-5 h-5" /></button>
                <div className="cvr-title">
                    {closing ? <b className="font-display">{t('Бүтүрүү дубасы')}</b> : <><b className="font-display tabular">{n}</b><small>/ {CEVSEN_PARTS} {t('бөлүм')}</small></>}
                </div>
                <button type="button" className="cvr-step" onClick={() => open(n + 1)} disabled={n > CEVSEN_PARTS} aria-label={t('Кийинки бөлүм')}><ChevronRight className="w-5 h-5" /></button>
            </header>
            <div className="cvr-meter" aria-hidden="true"><i style={{ width: `${store.parts.length}%` }} /></div>
            <div className="cvr-show" role="group" aria-label={t('Көрсөтүү')}>
                <button type="button" aria-pressed={show.tr} data-on={show.tr || undefined} onClick={() => setShow(v => ({ ...v, tr: !v.tr }))}>{t('Окулушу')}</button>
                <button type="button" aria-pressed={show.meal} data-on={show.meal || undefined} onClick={() => setShow(v => ({ ...v, meal: !v.meal }))}>{t('Мааниси (түркчө)')}</button>
            </div>
            {/* The meaning is Turkish for now; the reader is told so in their language. */}
            {show.meal && <p className="cvr-note">{t('Жевшендин мааниси азырынча кыргызча жана орусча которула элек. Түркчөсү көрсөтүлдү.')}</p>}

            <ol className="cvr-lines">
                {s.ar.map((ar, i) => (
                    <li key={i}>
                        <p dir="rtl" lang="ar" className="quran-text cvr-ar">{ar}</p>
                        {show.tr && <p className="cvr-tr" lang="tr">{s.tr[i]}</p>}
                        {show.meal && <p className="cvr-meal" lang="tr">{s.meal[i]}</p>}
                    </li>
                ))}
            </ol>

            {!closing && (
                <div className="cvr-done">
                    {read
                        ? <button type="button" className="cvr-mark is-read" onClick={() => onToggle(n)}><Check className="w-4 h-4" strokeWidth={1.5} />{t('Окулду')}</button>
                        : <button type="button" className="bar-act" onClick={() => { const last = store.parts.length === CEVSEN_PARTS - 1; onToggle(n); open(last ? CEVSEN_PARTS + 1 : Math.min(CEVSEN_PARTS, n + 1)); }}><Check className="w-3.5 h-3.5" strokeWidth={1.5} />{t('Окудум, кийинкиси')}</button>}
                </div>
            )}
            <p className="cvr-src">{t('Текст: Hayırhah (hayirhah.com), өзгөртүүсүз.')}</p>
        </article>
    );
};
