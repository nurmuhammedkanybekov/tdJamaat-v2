// "Алгачкы кадамдар" on My Day: a newcomer's path. Six steps on a gold
// thread, one shown at a time with why it matters, "start" and "later".
// Each step ticks itself from what the person has already done (nothing to
// fill in); once all are done there is one word of thanks, then it is gone.
import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { loadZikr } from '../utils/zikr';
import { loadLastRead } from './quranStore';
import { loadCalendar } from './fasting';
import { INSTALLED, markInstallSeen } from './installSeen';
import { Mark } from '../components/Ornament';
import { roman } from '../utils/roman';
import { loadSteps, saveSteps } from '../utils/prefs';
import { cloudStatus, onCloudStatus } from '../services/cloudStore';

// What was closed, folded, done or put off lives in src/utils/prefs.ts and
// follows an account to every device: closed once, it never comes back.
/** A phone or tablet: installing the app matters there; on a computer it is a choice. */
const handheld = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
const has = (k: string) => { try { return localStorage.getItem(k) !== null; } catch { return false; } };
const installed = () => has(INSTALLED) || (typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true));
/** The sign-in page, on its personal door. */
const toAccount = () => { try { localStorage.setItem('tdjamaat-login-mode', 'member'); } catch { /* not critical */ } go('#/overview'); };

export const FirstSteps: React.FC<{ onCity: () => void; hasAccount: boolean }> = ({ onCity, hasAccount }) => {
    const [st, setSt] = useState(loadSteps);
    const [picked, setPicked] = useState<string | null>(null);
    // With an account, wait for its saved copy before showing anything: a
    // step closed on another device must not flash here on a new sign-in.
    const [ready, setReady] = useState(() => !hasAccount || ['saved', 'off', 'offline'].includes(cloudStatus().state));
    useEffect(() => {
        const on = () => { setSt(loadSteps()); if (['saved', 'off', 'offline'].includes(cloudStatus().state)) setReady(true); };
        const off = onCloudStatus(on);
        window.addEventListener('tdjamaat-cloud', on);
        // Never wait forever (no network, no account table).
        const tm = window.setTimeout(() => setReady(true), 6000);
        return () => { off(); window.removeEventListener('tdjamaat-cloud', on); window.clearTimeout(tm); };
    }, []);
    // The thanks, once shown, is put away when the page is left (not while it is read).
    const thanked = useRef(false);
    useEffect(() => () => { if (thanked.current) saveSteps({ hidden: true }); }, []);
    const hidden = st.hidden, small = st.small, later = new Set(st.later);
    const put = (patch: Partial<typeof st>) => { saveSteps(patch); setSt(loadSteps()); };
    if (hidden || !ready) return null;
    const cal = loadCalendar();
    const steps = [
        { key: 'account', label: t('Аккаунт ачыңыз'), why: t('Зикир, тасбихат, Куран жана пландарыңыз ар бир түзмөгүңүздө бирдей болот. Google же email менен, бир мүнөттө.'), cta: t('Аккаунт ачуу'), done: hasAccount, go: toAccount },
        { key: 'city', label: t('Шаарыңызды тандаңыз'), why: t('Намаз убактылары, кыбла жана ифтар ушул шаарга жараша эсептелет.'), cta: t('Шаарды тандоо'), done: has('tdjamaat-city'), go: onCity },
        { key: 'quran', label: t('Куранды ачыңыз'), why: t('Кайсы жерде калганыңызды сайт эстеп калат, окуганыңызды күн сайын белгилейсиз.'), cta: t('Куранга өтүү'), done: !!loadLastRead(), go: () => go('#/quran') },
        { key: 'zikr', label: t('Зикир планын түзүңүз'), why: t('Апталык санды коюңуз: сайт аны күндөргө бөлүп, бүгүн канча калганын айтып турат.'), cta: t('План түзүү'), done: Object.values(loadZikr().weekPlan ?? {}).some(n => n > 0), go: () => go('#/zikr') },
        { key: 'plan', label: t('Күнүңүздү пландаңыз'), why: t('Иштериңизди намаз убактылары боюнча жазыңыз, орозо күндөрүн белгилеңиз.'), cta: t('Календарды ачуу'), done: Object.keys(cal.tasks).length > 0 || Object.keys(cal.fasts).length > 0, go: () => go('#/calendar') },
        ...(handheld() || installed() ? [{ key: 'install', label: t('Колдонмону орнотуңуз'), why: t('Телефондун башкы экранында, бир басуу менен ачылат. Интернетсиз да иштейт.'), cta: t('Орнотуу'), done: installed(), go: () => { markInstallSeen(); go('#/install'); } }] : [])
    ];
    const kept = new Set(st.done);
    for (const s of steps) { if (s.done) kept.add(s.key); else if (kept.has(s.key)) s.done = true; }
    if (kept.size !== st.done.length) saveSteps({ done: [...kept] });
    const done = steps.filter(s => s.done).length;
    const hide = () => put({ hidden: true });
    // The cross folds the path into one quiet line (one tap opens it again);
    // it goes for good only when every step is done.
    const fold = (v: boolean) => put({ small: v });
    // The step shown: the one tapped, else the first not done and not put off (else the first not done).
    const open = steps.filter(s => !s.done);
    const current = steps.find(s => s.key === picked) ?? open.find(s => !later.has(s.key)) ?? open[0];

    if (!current) {
        // The thanks is shown this once; the next visit the section is gone (on every device).
        thanked.current = true;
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
                        {!current.done && <button type="button" className="fs-later" onClick={() => { put({ later: [...new Set([...st.later, current.key])] }); setPicked(null); }}>{t('Кийинчерээк')}</button>}
                    </div>
                </div>
            </div>
        </section>
    );
};
