// "Алгачкы кадамдар" on My Day: a newcomer's five small steps, each ticked by
// what they have already done (nothing to fill in), until all five are done
// or they hide it.
import React, { useState } from 'react';
import { BookOpen, CalendarDays, Check, CircleDot, Download, MapPin, X } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { loadZikr } from '../utils/zikr';
import { loadLastRead } from './quranStore';
import { loadCalendar } from './fasting';

const HIDE = 'tdjamaat-first-steps-hidden';
const has = (k: string) => { try { return localStorage.getItem(k) !== null; } catch { return false; } };
const installed = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export const FirstSteps: React.FC<{ onCity: () => void }> = ({ onCity }) => {
    const [hidden, setHidden] = useState(() => has(HIDE));
    if (hidden) return null;
    const cal = loadCalendar();
    const steps = [
        { key: 'city', icon: MapPin, label: t('Шаарыңызды тандаңыз'), sub: t('намаз убактысы ага жараша эсептелет'), done: has('tdjamaat-city'), go: onCity },
        { key: 'zikr', icon: CircleDot, label: t('Зикир планын түзүңүз'), sub: t('апталык санды сайт күндөргө бөлүп берет'), done: Object.values(loadZikr().weekPlan ?? {}).some(n => n > 0), go: () => go('#/zikr') },
        { key: 'quran', icon: BookOpen, label: t('Куранды ачыңыз'), sub: t('кайсы жерде калганыңызды сайт эстеп калат'), done: !!loadLastRead(), go: () => go('#/quran') },
        { key: 'plan', icon: CalendarDays, label: t('Орозо же иш пландаңыз'), sub: t('календарга кошуңуз, «Менин күнүмдө» көрүнөт'), done: Object.keys(cal.tasks).length > 0 || Object.keys(cal.fasts).length > 0, go: () => go('#/calendar') },
        { key: 'install', icon: Download, label: t('Колдонмону орнотуңуз'), sub: t('телефондун башкы экранына'), done: installed(), go: () => go('#/install') }
    ];
    const done = steps.filter(s => s.done).length;
    if (done === steps.length) return null;
    const hide = () => { try { localStorage.setItem(HIDE, '1'); } catch { /* not critical */ } setHidden(true); };
    return (
        <section className="first-steps" aria-label={t('Алгачкы кадамдар')}>
            <header>
                <div>
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Кош келиңиз')}</div>
                    <h2 className="font-display">{t('Алгачкы кадамдар')}</h2>
                </div>
                <span className="first-steps-n tabular">{done} / {steps.length}</span>
                <button onClick={hide} aria-label={t('Жашыруу')} title={t('Жашыруу')} className="first-steps-x"><X className="w-4 h-4" /></button>
            </header>
            <div className="first-steps-line" aria-hidden="true"><i style={{ width: `${(done / steps.length) * 100}%` }} /></div>
            <ol>
                {steps.map(s => (
                    <li key={s.key} data-done={s.done || undefined}>
                        <button onClick={s.go}>
                            <span className="first-steps-gem" aria-hidden="true">{s.done ? <Check className="w-3.5 h-3.5" strokeWidth={2.6} /> : <s.icon className="w-3.5 h-3.5" strokeWidth={1.5} />}</span>
                            <span className="min-w-0"><span className="first-steps-l">{s.label}</span><span className="first-steps-s">{s.sub}</span></span>
                        </button>
                    </li>
                ))}
            </ol>
        </section>
    );
};
