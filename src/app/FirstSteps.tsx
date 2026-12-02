// "Алгачкы кадамдар" on My Day: a newcomer's path. Six steps on a gold
// thread, one shown at a time with why it matters, "start" and "later".
// Each step ticks itself from what the person has already done (nothing to
// fill in); once all are done there is one word of thanks, then it is gone.
import React, { useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { loadZikr } from '../utils/zikr';
import { loadLastRead } from './quranStore';
import { loadCalendar } from './fasting';
import { INSTALLED, markInstallSeen } from './installSeen';
import { Mark } from '../components/Ornament';
import { roman } from '../utils/roman';

const HIDE = 'tdjamaat-first-steps-hidden';
// Steps once done stay done (a city cleared later, a plan finished).
const DONE = 'tdjamaat-first-steps-done';
const LATER = 'tdjamaat-first-steps-later';
const SMALL = 'tdjamaat-first-steps-small';
/** A phone or tablet: installing the app matters there; on a computer it is a choice. */
const handheld = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
const loadSet = (k: string): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(k) ?? '[]') as string[]); } catch { return new Set(); } };
const saveSet = (k: string, s: Set<string>) => { try { localStorage.setItem(k, JSON.stringify([...s])); } catch { /* not critical */ } };
const has = (k: string) => { try { return localStorage.getItem(k) !== null; } catch { return false; } };
const installed = () => has(INSTALLED) || (typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true));
/** The sign-in page, on its personal door. */
const toAccount = () => { try { localStorage.setItem('tdjamaat-login-mode', 'member'); } catch { /* not critical */ } go('#/overview'); };

export const FirstSteps: React.FC<{ onCity: () => void; hasAccount: boolean }> = ({ onCity, hasAccount }) => {
    const [hidden, setHidden] = useState(() => has(HIDE));
    const [small, setSmall] = useState(() => has(SMALL));
    const [later, setLater] = useState(() => loadSet(LATER));
    const [picked, setPicked] = useState<string | null>(null);
    if (hidden) return null;
    const cal = loadCalendar();
    const steps = [
        { key: 'account', label: t('Аккаунт ачыңыз'), why: t('Зикир, тасбихат, Куран жана пландарыңыз ар бир түзмөгүңүздө бирдей болот. Google же email менен, бир мүнөттө.'), cta: t('Аккаунт ачуу'), done: hasAccount, go: toAccount },
        { key: 'city', label: t('Шаарыңызды тандаңыз'), why: t('Намаз убактылары, кыбла жана ифтар ушул шаарга жараша эсептелет.'), cta: t('Шаарды тандоо'), done: has('tdjamaat-city'), go: onCity },
        { key: 'quran', label: t('Куранды ачыңыз'), why: t('Кайсы жерде калганыңызды сайт эстеп калат, окуганыңызды күн сайын белгилейсиз.'), cta: t('Куранга өтүү'), done: !!loadLastRead(), go: () => go('#/quran') },
        { key: 'zikr', label: t('Зикир планын түзүңүз'), why: t('Апталык санды коюңуз: сайт аны күндөргө бөлүп, бүгүн канча калганын айтып турат.'), cta: t('План түзүү'), done: Object.values(loadZikr().weekPlan ?? {}).some(n => n > 0), go: () => go('#/zikr') },
        { key: 'plan', label: t('Күнүңүздү пландаңыз'), why: t('Иштериңизди намаз убактылары боюнча жазыңыз, орозо күндөрүн белгилеңиз.'), cta: t('Календарды ачуу'), done: Object.keys(cal.tasks).length > 0 || Object.keys(cal.fasts).length > 0, go: () => go('#/calendar') },
        ...(handheld() || installed() ? [{ key: 'install', label: t('Колдонмону орнотуңуз'), why: t('Телефондун башкы экранында, бир басуу менен ачылат. Интернетсиз да иштейт.'), cta: t('Орнотуу'), done: installed(), go: () => { markInstallSeen(); go('#/install'); } }] : [])
    ];
    const kept = loadSet(DONE);
    for (const s of steps) { if (s.done) kept.add(s.key); else if (kept.has(s.key)) s.done = true; }
    saveSet(DONE, kept);
    const done = steps.filter(s => s.done).length;
    const hide = () => { try { localStorage.setItem(HIDE, '1'); } catch { /* not critical */ } setHidden(true); };
    // The cross folds the path into one quiet line (one tap opens it again);
    // it goes for good only when every step is done.
    const fold = (v: boolean) => { try { if (v) localStorage.setItem(SMALL, '1'); else localStorage.removeItem(SMALL); } catch { /* not critical */ } setSmall(v); };
    // The step shown: the one tapped, else the first not done and not put off (else the first not done).
    const open = steps.filter(s => !s.done);
    const current = steps.find(s => s.key === picked) ?? open.find(s => !later.has(s.key)) ?? open[0];

    if (!current) {
        return (
            <section className="fs is-done" aria-label={t('Алгачкы кадамдар')}>
                <Mark size={40} />
                <h2 className="font-display">{t('Машаллах, баары даяр')}</h2>
                <p>{t('Колдонмо сиз үчүн даяр. Бул бөлүм мындан ары көрүнбөйт.')}</p>
                <button type="button" onClick={hide}>{t('Жабуу')}</button>
            </section>
        );
    }
    const index = steps.indexOf(current);
    if (small) return (
        <button type="button" className="fs-small" onClick={() => fold(false)}>
            <span className="fs-small-path" aria-hidden="true">{steps.map(s2 => <i key={s2.key} data-done={s2.done || undefined} />)}</span>
            <span className="flex-1 min-w-0 text-left"><b>{t('Алгачкы кадамдар')}</b> · {current.label}</span>
            <span className="tabular">{done}/{steps.length}</span>
        </button>
    );
    return (
        <section className="fs" aria-label={t('Алгачкы кадамдар')}>
            <header className="fs-head">
                <span className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Кош келиңиз')}</span>
                <span className="fs-n tabular">{done} / {steps.length}</span>
                <button onClick={() => fold(true)} aria-label={t('Кичирейтүү')} title={t('Кичирейтүү')} className="fs-x"><X className="w-4 h-4" /></button>
            </header>
            {/* The path: a thread with a diamond for each step, gold up to where you are. */}
            <ol className="fs-path" style={{ ['--done' as string]: `${(done / (steps.length - 1)) * 100}%` }}>
                {steps.map((s, i) => (
                    <li key={s.key}>
                        <button type="button" onClick={() => setPicked(s.key)} data-done={s.done || undefined} data-on={s === current || undefined} aria-label={s.label} title={s.label}>
                            <i>{s.done ? <Check className="w-3 h-3" strokeWidth={3} /> : <b>{i + 1}</b>}</i>
                        </button>
                    </li>
                ))}
            </ol>
            <div className="fs-step" key={current.key}>
                <span className="fs-roman font-display">{roman(index + 1)}</span>
                <div className="min-w-0 flex-1">
                    <h2 className="font-display">{current.label}</h2>
                    <p>{current.why}</p>
                    <div className="fs-acts">
                        {current.done ? <span className="fs-ok"><Check className="w-4 h-4" />{t('Аткарылды')}</span> : <button type="button" className="fs-go" onClick={current.go}>{current.cta}<ArrowRight className="w-4 h-4" /></button>}
                        {!current.done && <button type="button" className="fs-later" onClick={() => { const n = new Set(later); n.add(current.key); saveSet(LATER, n); setLater(n); setPicked(null); }}>{t('Кийинчерээк')}</button>}
                    </div>
                </div>
            </div>
        </section>
    );
};
