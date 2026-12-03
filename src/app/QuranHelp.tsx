// Two helpers on the Quran home: a short guide to the rules of tajweed (in
// words only — no verse is written here), and a khatm plan: how many pages a
// day finish the mushaf by a chosen time, with today's share.
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n';
import { Sheet } from '../components/ui';
import { loadPractice } from './practice';
import { dayKey } from '../utils/zikr';

type Rule = { name: string; when: () => string; how: () => string };
const RULES: Array<{ group: () => string; rules: Rule[] }> = [
    {
        group: () => t('Нун сукун жана танвин'),
        rules: [
            { name: 'Изхар', when: () => t('Нун сукун же танвинден кийин бугаз тамгалары келсе: ء ه ع ح غ خ'), how: () => t('Нун ачык, ганнасыз окулат.') },
            { name: 'Идгам', when: () => t('Андан кийин ي ر م ل و ن келсе'), how: () => t('Нун кийинки тамгага кошулат; ي ن م و менен ганна (мурун үнү) сакталат, ل ر менен ганнасыз.') },
            { name: 'Иклаб', when: () => t('Андан кийин ب келсе'), how: () => t('Нун м болуп, эки харакат ганна менен окулат.') },
            { name: 'Ихфа', when: () => t('Калган 15 тамганын бири келсе'), how: () => t('Нун жашырылат: изхар менен идгамдын ортосунда, ганна менен.') }
        ]
    },
    {
        group: () => t('Мим сукун'),
        rules: [
            { name: 'Ихфа шафави', when: () => t('Мим сукундан кийин ب келсе'), how: () => t('Эрин жабылып, ганна менен жашырылат.') },
            { name: 'Идгам шафави', when: () => t('Мим сукундан кийин م келсе'), how: () => t('Эки мим бириге, ганна менен окулат.') },
            { name: 'Изхар шафави', when: () => t('Калган тамгалардын алдында'), how: () => t('Мим ачык окулат, айрыкча و жана ف алдында.') }
        ]
    },
    {
        group: () => t('Ганна, калкала, мадд'),
        rules: [
            { name: 'Ганна', when: () => t('Шаддалуу ن жана م'), how: () => t('Мурун аркылуу эки харакатка созулат.') },
            { name: 'Калкала', when: () => t('Сукундагы ق ط ب ج د тамгалары'), how: () => t('Тамга бир аз «секирип», жаңырып айтылат; аяттын аягында күчтүүрөөк.') },
            { name: 'Мадд табиъи', when: () => t('Созуу тамгалары ا و ي'), how: () => t('Эки харакатка созулат.') },
            { name: 'Мадд муттасил', when: () => t('Созуу тамгасынан кийин бир сөздүн ичинде хамза'), how: () => t('Төрт-беш харакат созулат (вожиб).') },
            { name: 'Мадд мунфасил', when: () => t('Созуу тамгасы сөздүн аягында, хамза кийинки сөздүн башында'), how: () => t('Төрт-беш харакат созулат (жаиз).') },
            { name: 'Мадд лазим', when: () => t('Созуу тамгасынан кийин шадда же туруктуу сукун'), how: () => t('Алты харакат созулат.') }
        ]
    },
    {
        group: () => t('Токтоо белгилери'),
        rules: [
            { name: 'م', when: () => t('Сөзсүз токтоо'), how: () => t('Бул жерде токтобосо, маани бузулушу мүмкүн.') },
            { name: 'لا', when: () => t('Токтобоо'), how: () => t('Улантып окулат.') },
            { name: 'ج', when: () => t('Токтосо да, улантса да болот'), how: () => t('Окуучунун тандоосу.') },
            { name: 'صلى', when: () => t('Улантуу жакшыраак'), how: () => t('Токтосо да болот.') },
            { name: 'قلى', when: () => t('Токтоо жакшыраак'), how: () => t('Улантса да болот.') },
            { name: '۩', when: () => t('Тиловат саждасы'), how: () => t('Бул аятты окуган же уккан адамга бир сажда вожиб (ханафий мазхабы). Куранда 14 жерде.') }
        ]
    }
];

export const TajweedSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => createPortal(
    <Sheet title={t('Тажвид эрежелери')} onClose={onClose} width="34rem">
        <div className="tj px-5 sm:px-7 py-5">
            <p className="tj-lead">{t('Куранды туура окуу үчүн негизги эрежелер, кыскача. Устаз менен окуу эң жакшы жол; бул жерде эске салуу үчүн гана.')}</p>
            {RULES.map(g => (
                <section key={g.group()} className="tj-group">
                    <h3 className="eyebrow">{g.group()}</h3>
                    <dl>
                        {g.rules.map(r => (
                            <div key={r.name} className="tj-rule">
                                <dt className="font-display" dir="auto">{r.name}</dt>
                                <dd><b>{r.when()}</b><span>{r.how()}</span></dd>
                            </div>
                        ))}
                    </dl>
                </section>
            ))}
        </div>
    </Sheet>,
    document.body
);

/* ── The khatm plan ─────────────────────────────────────────────────────── */
const PLAN_KEY = 'tdjamaat-khatm-plan';
type Plan = { days: number; from: string; start: number };
const loadPlan = (): Plan | null => { try { return JSON.parse(localStorage.getItem(PLAN_KEY) ?? 'null') as Plan | null; } catch { return null; } };
const CHOICES = [30, 60, 90, 120, 180, 365];

/** One line on the Quran home: how many pages a day to finish by the chosen day, and today's share. */
export const KhatmPlan: React.FC<{ page: number }> = ({ page }) => {
    const [plan, setPlan] = useState<Plan | null>(loadPlan);
    const [open, setOpen] = useState(false);
    const save = (p: Plan | null) => { try { if (p) localStorage.setItem(PLAN_KEY, JSON.stringify(p)); else localStorage.removeItem(PLAN_KEY); } catch { /* not critical */ } setPlan(p); setOpen(false); };
    const todayRead = (loadPractice().pages[dayKey(new Date())] ?? []).length;
    if (!plan) return (
        <div className="kp">
            {!open ? <button type="button" className="kp-start" onClick={() => setOpen(true)}>{t('Хатм планын коюу')}</button> : (
                <div className="kp-pick">
                    <span>{t('Канча күндө?')}</span>
                    {CHOICES.map(d => <button key={d} type="button" onClick={() => save({ days: d, from: dayKey(new Date()), start: page || 0 })}>{d}</button>)}
                </div>
            )}
        </div>
    );
    const passed = Math.max(0, Math.round((new Date(dayKey(new Date())).getTime() - new Date(plan.from).getTime()) / 864e5));
    const daysLeft = Math.max(1, plan.days - passed);
    const pagesLeft = Math.max(0, 604 - (page || plan.start));
    const perDay = Math.ceil(pagesLeft / daysLeft);
    const ahead = perDay - todayRead;
    return (
        <div className="kp">
            <span className="kp-line">
                <b className="font-display tabular">{perDay}</b> {t('бет күнүнө')}
                <em>· {pagesLeft ? t('{0} күн калды', daysLeft) : t('хатм бүттү. Машаллах!')}</em>
                {pagesLeft > 0 && <em className={ahead <= 0 ? 'is-ok' : ''}>· {ahead <= 0 ? t('бүгүнкү үлүш аткарылды') : t('бүгүн дагы {0} бет', ahead)}</em>}
            </span>
            <button type="button" className="kp-x" onClick={() => save(null)}>{t('Алып салуу')}</button>
        </div>
    );
};
