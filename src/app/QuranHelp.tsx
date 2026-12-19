// Two helpers on the Quran home: a short guide to the rules of tajweed (in
// words only — no verse is written here), and a khatm plan: how many pages a
// day finish the mushaf by a chosen time, with today's share.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { dateLocale, t } from '../i18n';
import { Sheet } from '../components/ui';
import { loadPractice } from './practice';
import { dayKey } from '../utils/zikr';
import { loadPref, savePref } from '../utils/prefs';
import { MUSHAF_PAGES, khatmOf, localDay, planState } from '../utils/quranKhatm';
import { ChevronRight } from 'lucide-react';
import { go } from './route';
import { loadLastRead, loadMarkedAt } from './quranStore';
import { toRanges } from './quranPages';
import { resumeOf } from '../utils/quranResume';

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
        // The colour "Жоон тамга" in the reader (src/utils/tafkhim.ts).
        group: () => t('Жоон жана ичке тамгалар'),
        rules: [
            { name: 'خ ص ض غ ط ق ظ', when: () => t('Бул жети тамга дайыма жоон (тафхим)'), how: () => t('Тилдин түбү көтөрүлүп, ооз толо айтылат: фатха менен «а» эмес, «о»го жакын угулат («до», «хо», «ко», «то»).') },
            { name: 'ر', when: () => t('Фатха же дамма менен; сукун болуп, алдындагы тамгада фатха же дамма болсо'), how: () => t('Жоон: «ро», «ру». Кясра менен же алдында кясра болсо ичке: «ри».') },
            { name: 'ل', when: () => t('Аллах сөзүндөгү лам, алдында фатха же дамма болсо'), how: () => t('Жоон, «Оллох» болуп угулат. Алдында кясра болсо ичке: «бисмиллях».') },
            { name: 'ب ت ث…', when: () => t('Калган тамгалар'), how: () => t('Ичке (таркик): «а» ачык, жеңил айтылат.') }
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
// Reading the whole mushaf by a chosen day. Set by days, by pages a day or
// by a date (a preview says what each means before it is kept); then the
// thirty juz as a row of diamonds, where the plan says one should be today
// and where one is, today's share, and when the khatm ends at the pace kept
// so far. Kept with the person's choices, on every device.
const PLAN_KEY = 'tdjamaat-khatm-plan';
type Plan = { days: number; from: string; start: number };
const legacy = (): Plan | null => { try { return JSON.parse(localStorage.getItem(PLAN_KEY) ?? 'null') as Plan | null; } catch { return null; } };
const loadPlan = (): Plan | null => loadPref<Plan>('khatm') ?? legacy();
const DAY = 864e5;
// Days are counted in the person's own time ("2026-12-06" is not read as UTC).
const dayOf = (d: Date) => localDay(dayKey(d)).getTime();
const addDays = (from: string, n: number) => { const d = localDay(from); d.setDate(d.getDate() + n); return d; };
/** "19 December", with the year when it is not this year's. */
const shortDate = (d: Date) => { const other = d.getFullYear() !== new Date().getFullYear(); return dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long', ...(other ? { year: 'numeric' } : {}) }) : `${other ? `${d.getFullYear()}-ж. ` : ''}${d.getDate()}-${KY_MONTHS[d.getMonth()]}`; };
const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
type Mode = 'days' | 'pages' | 'date';

export const KhatmPlan: React.FC = () => {
    const [plan, setPlan] = useState<Plan | null>(loadPlan);
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState<Mode>('days');
    const [days, setDays] = useState(30);
    const [perDayPick, setPerDayPick] = useState(20);
    const [until, setUntil] = useState(() => dayKey(new Date(Date.now() + 60 * DAY)));
    // Pages marked anywhere (the mushaf, "Окудум", another device) show at once.
    const [, bump] = useState(0);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        ['tdjamaat-practice', 'tdjamaat-cloud', 'focus'].forEach(e => window.addEventListener(e, on));
        return () => ['tdjamaat-practice', 'tdjamaat-cloud', 'focus'].forEach(e => window.removeEventListener(e, on));
    }, []);
    const pages = loadPractice().pages;
    // Where the khatm stands as today begins: the plan is counted from there.
    const st = khatmOf(pages);
    const from = st.beforeToday;
    const left0 = Math.max(1, MUSHAF_PAGES - from);
    const chosenDays = mode === 'days' ? days : mode === 'pages' ? Math.ceil(left0 / perDayPick) : Math.max(1, Math.round((localDay(until).getTime() - dayOf(new Date())) / DAY));
    const keep = (p: Plan | null) => { savePref('khatm', p); try { localStorage.removeItem(PLAN_KEY); } catch { /* not critical */ } setPlan(p); setOpen(false); };

    if (!plan || open) return (
        <section className="kp2">
            {!open ? (
                <button type="button" className="kp2-start" onClick={() => setOpen(true)}>
                    <span className="kp2-gem" aria-hidden="true" />
                    <span className="min-w-0 text-left"><b className="font-display">{t('Хатм планы')}</b><small>{t('Куранды качан бүтүрөсүз? Күнүнө канча бет керек экенин көрөсүз.')}</small></span>
                </button>
            ) : (
                <div className="kp2-set">
                    <div className="kp2-tabs" role="tablist">
                        {([['days', t('Күн менен')], ['pages', t('Бет менен')], ['date', t('Күнү менен')]] as Array<[Mode, string]>).map(([k, l]) => (
                            <button key={k} type="button" role="tab" aria-selected={mode === k} data-on={mode === k || undefined} onClick={() => setMode(k)}>{l}</button>
                        ))}
                    </div>
                    {mode === 'days' && <div className="kp2-choices">{[7, 15, 30, 40, 60, 90, 180, 365].map(d => <button key={d} type="button" data-on={days === d || undefined} onClick={() => setDays(d)}><b className="tabular">{d}</b><small>{d === 30 ? t('күнүнө бир пара') : t('күн')}</small></button>)}</div>}
                    {mode === 'pages' && <div className="kp2-choices">{[2, 4, 5, 10, 20, 40].map(n => <button key={n} type="button" data-on={perDayPick === n || undefined} onClick={() => setPerDayPick(n)}><b className="tabular">{n}</b><small>{n === 20 ? t('бет · бир пара') : t('бет күнүнө')}</small></button>)}</div>}
                    {mode === 'date' && <label className="kp2-date"><span>{t('Бүтүрө турган күн')}</span><input type="date" value={until} min={dayKey(new Date(Date.now() + DAY))} onChange={e => setUntil(e.target.value)} /></label>}
                    <p className="kp2-preview">
                        {from > 0 && <span>{t('Бул хатмда {0} бет окулуп калган', from)} · </span>}
                        <b className="tabular">{Math.ceil(left0 / chosenDays)}</b> {t('бет күнүнө')} · <b className="tabular">{chosenDays}</b> {t('күн')} · {t('{0} чейин', shortDate(addDays(dayKey(new Date()), chosenDays)))}
                    </p>
                    <div className="kp2-acts">
                        <button type="button" className="btn btn-primary" onClick={() => keep({ days: chosenDays, from: dayKey(new Date()), start: from })}>{plan ? t('Планды жаңылоо') : t('Планды баштоо')}</button>
                        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>{t('Жокко чыгаруу')}</button>
                    </div>
                </div>
            )}
        </section>
    );

    const ps = planState(plan, pages);
    // Nothing marked since the plan began: say how the plan counts.
    const silent = !ps.done && ps.read <= ps.base && dayOf(new Date()) > localDay(plan.from).getTime();
    const todayDone = Math.max(0, ps.perDay - ps.todayLeft);
    // Today's share as pages: the unread ones from where the reading goes on.
    const todayPages = (() => {
        if (ps.todayLeft <= 0) return null;
        const at = resumeOf({ opened: loadLastRead(), marked: loadMarkedAt(), read: st.round }).page;
        const list: number[] = [];
        for (let k = 0, p = at; k < MUSHAF_PAGES && list.length < ps.todayLeft; k++, p = (p % MUSHAF_PAGES) + 1) if (!st.round.has(p)) list.push(p);
        return list.length ? { first: list[0], runs: toRanges(list).map(([x, y]) => (x === y ? `${x}` : `${x}–${y}`)).join(', ') } : null;
    })();
    return (
        <section className="kp2 is-on kp3">
            <div className="kp3-h">
                <h3 className="font-display">{t('Хатм планы')}</h3>
                <button type="button" className="kp2-edit" onClick={() => setOpen(true)}>{t('Өзгөртүү')}</button>
            </div>
            {ps.done ? (
                <div className="kp2-fin">
                    <p className="kp2-done font-display">{t('Хатм бүттү. Машаллах! Аллах кабыл кылсын.')}</p>
                    <p className="kp2-fin-d">{shortDate(localDay(ps.done))} · {t('{0}-хатм', st.khatms.length)}</p>
                    <button type="button" className="bar-act" onClick={() => setOpen(true)}>{t('Жаңы хатм планы')}</button>
                </div>
            ) : (<>
                {/* Two figures, as on the Challenges page: today's share and the whole khatm. */}
                <div className="chg kp3-grid">
                    <div className="chg-cell">
                        <span className="chg-name">{t('Бүгүн')}</span>
                        <span className="chg-fig font-display tabular">{todayDone}<small>/{ps.perDay}</small></span>
                        <span className="chg-bar" aria-hidden="true"><i style={{ width: `${ps.perDay ? Math.min(1, todayDone / ps.perDay) * 100 : 0}%` }} /></span>
                        <small className="chg-line">{ps.todayLeft === 0 ? t('бүгүнкү үлүш аткарылды') : t('{0} бет калды', ps.todayLeft)}</small>
                    </div>
                    <div className="chg-cell">
                        <span className="chg-name">{t('Хатм')}</span>
                        <span className="chg-fig font-display tabular">{ps.read}<small>/{MUSHAF_PAGES}</small></span>
                        <span className="chg-bar kp3-bar" aria-hidden="true">
                            <i style={{ width: `${(ps.read / MUSHAF_PAGES) * 100}%` }} />
                            <u style={{ left: `${(ps.should / MUSHAF_PAGES) * 100}%` }} title={t('План боюнча ушул күнгө {0} бет', ps.should)} />
                        </span>
                        <small className="chg-line" data-tone={ps.gap < 0 ? 'behind' : 'ok'}>{ps.gap > 0 ? t('Пландан {0} бет алдыдасыз', ps.gap) : ps.gap === 0 ? t('Так план боюнча') : t('Пландан {0} бет артта', -ps.gap)}</small>
                    </div>
                </div>
                <p className="kp3-pace">
                    <span className="tabular">{t('{0} бет күнүнө', ps.perDay)}</span>
                    <span className="tabular">{t('{0} күн калды', ps.daysLeft)}</span>
                    <span>{t('{0} чейин', shortDate(addDays(plan.from, plan.days)))}</span>
                </p>
                {ps.gap < 0 && ps.endsAt && <p className="kp3-note">{t('ушул ылдамдык менен {0} бүтөт', shortDate(ps.endsAt))}</p>}
                {todayPages && (
                    <button type="button" className="kp3-read" onClick={() => go(`#/quran/p/${todayPages.first}`)}>
                        <span className="kp3-read-k">{t('Бүгүн окуу')}</span>
                        <span className="kp3-read-p font-display tabular">{t('{0}-беттер', todayPages.runs)}</span>
                        <ChevronRight className="w-4 h-4" />
                    </button>
                )}
                {silent && <p className="kp2-hint">{t('Окуганыңызды «Окудум» менен белгилеп туруңуз, план ошол беттерди санайт.')}</p>}
            </>)}
            <button type="button" className="kp-x" onClick={() => { if (window.confirm(t('Хатм планын алып саласызбы?'))) keep(null); }}>{t('Планды алып салуу')}</button>
        </section>
    );
};
