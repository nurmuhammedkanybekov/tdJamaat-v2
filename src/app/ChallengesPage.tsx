import React, { useEffect, useMemo, useState } from 'react';
import { useToday } from '../hooks/useNow';
import { KhatmPlan } from './QuranHelp';
import { loadPractice } from './practice';
import { MUSHAF_PAGES, khatmOf } from '../utils/quranKhatm';
import { CevsenPlanBox } from './CevsenReader';
import type { CevsenStore } from '../utils/cevsen';
import { cevsenOf, setPlan } from '../utils/cevsen';
import { dayKey, loadZikr, saveZikr } from '../utils/zikr';
import { BookOpen, CalendarCheck, Check, ChevronRight, Flame, MoonStar, Shield } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MonthChallenge } from '../components/MonthChallenge';
import { Together } from '../components/Together';
import { CHALLENGE_EVENT, PERSONAL, localChallenge } from '../services/challengeService';
import { useMyMemberId } from './myPerson';
import { LEVEL_NAME, MONTH_NAME, currentChallenge, linesOf, overall } from '../utils/challenges';
import type { Theme } from '../theme';
import { dateLocale, getLang, t } from '../i18n';
import { AppFrame } from './AppFrame';
import { go } from './route';
import { loadCalendar } from './fasting';
import { useTahajjud, tonightKey } from './tahajjudStore';
import { GOAL, currentRound, ruleOf, joinRound, joinStart, leaveRound, roundState, toggleNight } from '../utils/tahajjud';
import type { RoundState } from '../utils/tahajjud';
import { hijriOf } from '../utils/islamicCalendar';
import { HIJRI_MONTHS } from '../utils/hijri';
import { ChallengeToday } from '../components/ChallengeToday';
import { Medallion } from '../components/Ornament';
import { CampCard, PastCamps } from './CampCard';

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const toDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const civil = (k: string) => { const d = toDate(k); return dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`; };
const hijriName = (k: string, offset: number) => { const h = hijriOf(toDate(k), offset); return h ? `${h.day} ${HIJRI_MONTHS[h.month - 1]}` : ''; };

const NightGrid: React.FC<{ st: RoundState; onToggle: (key: string) => void; tonight: string }> = ({ st, onToggle, tonight }) => (
    <ol className="th-grid" aria-label={t('{0} түн, {1} күндүн ичинде', st.count, st.span)}>
        {st.grid.map((g, i) => {
            const can = g.key <= tonight;
            return (
                <li key={g.key}>
                    <button type="button" disabled={!can} onClick={() => onToggle(g.key)} data-done={g.done || undefined} data-past={(g.past && !g.done) || undefined} data-today={g.today || undefined}
                        aria-pressed={can ? g.done : undefined} aria-label={`${i + 1}: ${civil(g.key)}${g.done ? ` · ${t('окулду')}` : ''}`} title={civil(g.key)}>
                        {g.done && <Check className="w-2.5 h-2.5" strokeWidth={3.2} />}
                    </button>
                </li>
            );
        })}
    </ol>
);

const TahajjudChallenge: React.FC = () => {
    const [s, update] = useTahajjud();
    const offset = useMemo(() => loadCalendar().offset, []);
    const tonight = tonightKey();
    const st = currentRound(s, tonight, offset);
    const next = joinStart(new Date(), offset);
    const rule = ruleOf(next, offset);
    const today = dayKey(new Date());
    const toggle = (key: string) => update(x => toggleNight(x, key));

    if (!st || st.status === 'over' || (st.status === 'won' && st.end < tonight)) {
        return (
            <section className="th th-invite">
                <span className="th-orn" aria-hidden="true"><Medallion size={320} className="spin-slow" /></span>
                <MoonStar className="th-moon" strokeWidth={1.2} aria-hidden="true" />
                <div className="th-fig"><b className="font-display tabular">{rule.goal}</b><small>{t('түн')}</small></div>
                <p className="th-lead">{rule.goal === GOAL ? t('Ражаб, Шаабан жана Рамазан: {0} күндүн ичинде', rule.span) : t('{0} күндүн ичинде', rule.span)}</p>
                <p className="th-when">{next === today ? t('Бүгүн башталат: {0}', hijriName(next, offset)) : next < today ? t('Башталды: {0} · {1}', hijriName(next, offset), civil(next)) : t('Башталат: {0} · {1}', hijriName(next, offset), civil(next))}</p>
                {next < tonight && <p className="th-when">{t('{0} түн калды', rule.span - Math.round((toDate(tonight).getTime() - toDate(next).getTime()) / 864e5))}</p>}
                {s.rounds.length > 0 && (
                    <ol className="th-history" aria-label={t('Мурунку айлампалар')}>
                        {s.rounds.slice(-4).map(r => { const rs = roundState(s, r.start, tonight, offset); return (
                            <li key={r.start} data-won={rs.count >= rs.goal || undefined}><span>{civil(rs.start)} – {civil(rs.end)}</span><b className="font-display tabular">{rs.count}<small>/{rs.goal}</small></b></li>
                        ); })}
                    </ol>
                )}
                <button type="button" className="btn btn-primary th-join" onClick={() => update(x => joinRound(x, next))}>{t('Кошулуу')}</button>
            </section>
        );
    }

    const GOAL_ = st.goal;
    const should = Math.min(GOAL_, Math.round((GOAL_ * st.day) / st.span));
    const tonightDone = st.grid.some(g => g.today && g.done);
    return (
        <section className="th" data-status={st.status}>
            <div className="th-head">
                <span className="th-k eyebrow">{t('Тахажжуд · {0} түн', GOAL_)}</span>
                <span className="th-dates tabular">{civil(st.start)} – {civil(st.end)}</span>
            </div>

            {st.status === 'soon' ? (
                <div className="th-soon">
                    {st.start === dayKey(new Date())
                        ? <p className="th-lead">{t('Бүгүн кечинде башталат')}</p>
                        : <div className="th-fig"><b className="font-display tabular">{st.until}</b><small>{t('күндөн кийин башталат')}</small></div>}
                    <p className="th-when">{hijriName(st.start, offset)} · {civil(st.start)}</p>
                </div>
            ) : (
                <>
                    <div className="th-row">
                        <div className="th-fig"><b className="font-display tabular">{st.count}</b><small>/ {GOAL_} {t('түн')}</small></div>
                        <dl className="th-facts">
                            <div><dd className="font-display tabular">{st.day}<small>/{st.span}</small></dd><dt>{t('күн')}</dt></div>
                            {st.streak > 1 && <div><dd className="font-display tabular">{st.streak}</dd><dt>{t('катары менен')}</dt></div>}
                        </dl>
                    </div>
                    <div className="th-meter" role="img" aria-label={t('{0} / {1} түн · бүгүнкү күнгө {2}', st.count, GOAL_, should)}>
                        <i style={{ width: `${(st.count / GOAL_) * 100}%` }} /><u style={{ left: `${(should / GOAL_) * 100}%` }} />
                    </div>
                    <p className="th-say">
                        {st.status === 'won' ? <span className="is-ok">{t('{0} түн толду. Аллах кабыл кылсын.', GOAL_)}</span>
                            : !st.possible ? <span className="is-behind">{t('Бул айлампада {0} түн толбой калат, бирок ар бир түн эсептелет.', GOAL_)}</span>
                                : <span>{t('Дагы {0} түн керек · {1} түн калды', st.need, st.nightsLeft)}</span>}
                    </p>
                    {st.status === 'on' && (
                        <button type="button" className="th-tonight" data-done={tonightDone || undefined} aria-pressed={tonightDone} onClick={() => toggle(tonight)}>
                            <i aria-hidden="true">{tonightDone && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</i>
                            <span>{tonightDone ? t('Бул түн белгиленди') : t('Тахажжуд окудум')}</span>
                            <small>{tonight === tonightKey(new Date(new Date().setHours(23, 59))) ? t('бүгүнкү түн') : t('өткөн түн')}</small>
                        </button>
                    )}
                </>
            )}

            <NightGrid st={st} onToggle={toggle} tonight={tonight} />
            {st.status !== 'won' && <button type="button" className="th-leave" onClick={() => { if (window.confirm(t('Бул айлампадан чыгасызбы? Белгиленген түндөр сакталат.'))) update(x => leaveRound(x, st.start)); }}>{t('Айлампадан чыгуу')}</button>}
        </section>
    );
};

const Part: React.FC<{ id: string; k: string; title: string; bare?: boolean; children: React.ReactNode }> = ({ id, k, title, bare, children }) => (
    <section id={id} className="chp-part">
        {!bare && <div className="chp-part-h"><span className="eyebrow">{k}</span><h2 className="font-display">{title}</h2></div>}
        {children}
    </section>
);

export const ChallengesPage: React.FC<{ arg?: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg = null, theme, onToggleTheme }) => {
    const who = useMyMemberId();
    const offset = useMemo(() => loadCalendar().offset, []);
    const now = useToday();
    const cur = useMemo(() => currentChallenge(now, offset), [now, offset]);
    const [full, setFull] = useState(arg === 'month');
    useEffect(() => { if (arg === 'month') setFull(true); }, [arg]);
    const [cevsen, setCevsenState] = useState(() => cevsenOf(loadZikr()));
    const setCevsen = (c: CevsenStore) => { const z = loadZikr(); saveZikr({ ...z, cevsen: c }); setCevsenState(c); window.dispatchEvent(new Event('tdjamaat-zikr')); };
    const [th] = useTahajjud();
    const tonight = tonightKey();
    const round = currentRound(th, tonight, offset);
    const thGoal = round && round.status !== 'over' ? round.goal : GOAL;
    const [, bump] = useState(0);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        window.addEventListener(CHALLENGE_EVENT, on); window.addEventListener('tdjamaat-zikr', on);
        return () => { window.removeEventListener(CHALLENGE_EVENT, on); window.removeEventListener('tdjamaat-zikr', on); };
    }, []);
    const month = cur ? localChallenge(who, cur.span.key) : null;
    const monthPct = cur && month && cur.state === 'now' ? overall(linesOf(month, cur.span, cur.day)) : null;
    const quran = khatmOf(loadPractice().pages);
    const h = hijriOf(now, offset);
    const roundsWon = th.rounds.filter(r => { const rs = roundState(th, r.start, tonight, offset); return rs.count >= rs.goal; }).length;
    const fullDays = month?.progress.full?.length ?? 0;
    const daysLeft = round && round.status === 'on' ? Math.max(0, round.nightsLeft) : 0;
    const frame = (title: string, k: string, body: React.ReactNode) => (
        <AppFrame page="challenges" title={title} kicker={k} back="#/challenges" theme={theme} onToggleTheme={onToggleTheme}>
            <div className="chl chp chp-one">{body}</div>
        </AppFrame>
    );

    if (arg === 'month' && cur) return frame(MONTH_NAME[cur.span.month](), t('Ай чакырыгы'), <>
        {who === PERSONAL && <p className="chp-own">{t('Жыйынтыгыңызды сиз гана көрөсүз.')}</p>}
        {month && cur.state === 'now' && !full
            ? <><ChallengeToday memberId={who} /><button type="button" className="chl-more" onClick={() => setFull(true)}>{t('Толук план')}<ChevronRight className="w-3.5 h-3.5" /></button></>
            : <MonthChallenge memberId={who} />}
        {cur.state === 'now' && <Together month={cur.span.key} />}
    </>);
    if (arg === 'tahajjud') return frame(t('Тахажжуд · {0} түн', thGoal), t('Түнкү намаз'), <TahajjudChallenge />);
    if (arg === 'khatm') return frame(t('Хатмдар'), t('Окуу'), (
        <div className="chl-khatm">
            <span className="chl-sub">{t('Куран')}</span>
            <KhatmPlan />
            <span className="chl-sub">{t('Жевшен')}</span>
            <CevsenPlanBox store={cevsen} onPlan={days => setCevsen(setPlan(cevsen, days))} />
        </div>
    ));

    const monthLine = !cur ? t('Ражаб, Шаабан жана Рамазанда') : cur.state === 'soon' ? t('{0} күндөн кийин башталат', cur.daysLeft)
        : month ? t('{0} · {1}-күн', LEVEL_NAME[month.level](), cur.day) : t('Деңгээл тандоо');
    const thLine = round?.status === 'on' ? t('{0} түн калды', daysLeft) : round?.status === 'soon' ? t('{0} күндөн кийин башталат', round.until) : round?.status === 'won' ? t('Толду') : t('Ражаб, Шаабан жана Рамазан');
    const monthName = cur ? t('{0} чакырыгы', MONTH_NAME[cur.span.month]()) : '';
    const quranName = getLang() === 'ky' ? 'Куран хатмы' : t('Куранды хатм кылуу'), cevsenName = getLang() === 'ky' ? 'Жевшен хатмы' : t('Жевшенди хатм кылуу');
    const active = [
        cur && cur.state === 'now' && month && <Cell key="m" icon={CalendarCheck} kind="month" to="#/challenges/month" name={monthName} line={monthLine} f={(monthPct ?? 0) / 100} fig={<>{monthPct ?? 0}<small>%</small></>} />,
        round && round.status !== 'over' && <Cell key="t" icon={MoonStar} kind="tahajjud" to="#/challenges/tahajjud" name={t('Тахажжуд')} line={thLine} f={round.count / round.goal} fig={<>{round.count}<small>/{round.goal}</small></>} />,
        quran.round.size > 0 && <Cell key="q" icon={BookOpen} kind="quran" to="#/challenges/khatm" name={quranName} line={t('{0} бет калды', MUSHAF_PAGES - quran.round.size)} f={quran.round.size / MUSHAF_PAGES} fig={<>{quran.round.size}<small>/{MUSHAF_PAGES}</small></>} />,
        cevsen.parts.length > 0 && <Cell key="c" icon={Shield} kind="cevsen" to="#/challenges/khatm" name={cevsenName} line={t('{0} бөлүм калды', 100 - cevsen.parts.length)} f={cevsen.parts.length / 100} fig={<>{cevsen.parts.length}<small>/100</small></>} />
    ].filter(Boolean);
    const open = [
        cur && !(cur.state === 'now' && month) && <OpenRow key="m" icon={CalendarCheck} to="#/challenges/month" name={monthName} say={t('Деңгээлди өзүңүз тандап, ай бою күн сайын аткарасыз.')} side={cur.state === 'soon' ? t('{0} күндөн кийин башталат', cur.daysLeft) : t('{0} күн калды', cur.span.days - cur.day + 1)} />,
        !(round && round.status !== 'over') && <OpenRow key="t" icon={MoonStar} to="#/challenges/tahajjud" name={t('Тахажжуд')} say={t('Түнкү намазга туруп, окулган түндөрдү белгилейсиз.')} side={t('{0} түн', GOAL)} />,
        !quran.round.size && <OpenRow key="q" icon={BookOpen} to="#/challenges/khatm" name={quranName} say={t('Куранды өз ылдамдыгыңызда башынан аягына чейин окуйсуз.')} side={t('{0} бет', MUSHAF_PAGES)} />,
        !cevsen.parts.length && <OpenRow key="c" icon={Shield} to="#/challenges/khatm" name={cevsenName} say={t('Жевшендин бөлүмдөрүн кезеги менен окуп бүтүрөсүз.')} side={t('{0} бөлүм', 100)} />
    ].filter(Boolean);
    return (
        <AppFrame page="challenges" title={t('Чакырыктар')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="chl chp">
                <p className="chg-date eyebrow">{h ? `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year}` : ''}</p>
                <CampCard />

                {active.length > 0 && <>
                    <h2 className="chg-h font-display">{t('Менин чакырыктарым')}</h2>
                    <nav className="chg chp-mine" data-n={active.length} aria-label={t('Менин чакырыктарым')}>{active}</nav>
                </>}
                {open.length > 0 && <>
                    <h2 className="chg-h font-display">{active.length ? t('Дагы баштасаңыз болот') : t('Баштасаңыз болот')}</h2>
                    <nav className="chp-open" aria-label={t('Баштасаңыз болот')}>{open}</nav>
                </>}

                <PastCamps />

                {(roundsWon + quran.khatms.length + cevsen.khatms.length + fullDays) > 0 && (
                <Part id="chp-won" k={t('Жетишкендиктер')} title={t('Жеңиштер')}>
                        <ol className="chp-medals">
                            <li data-on={roundsWon > 0 || undefined}><i aria-hidden="true"><MoonStar className="w-5 h-5" strokeWidth={1.3} /></i><b className="font-display tabular">{roundsWon}</b><span>{t('Тахажжуд айлампасы')}</span></li>
                            <li data-on={quran.khatms.length > 0 || undefined}><i aria-hidden="true"><BookOpen className="w-5 h-5" strokeWidth={1.3} /></i><b className="font-display tabular">{quran.khatms.length}</b><span>{t('Куран хатмы')}</span></li>
                            <li data-on={cevsen.khatms.length > 0 || undefined}><i aria-hidden="true"><Shield className="w-5 h-5" strokeWidth={1.3} /></i><b className="font-display tabular">{cevsen.khatms.length}</b><span>{t('Жевшен хатмы')}</span></li>
                            <li data-on={fullDays > 0 || undefined}><i aria-hidden="true"><Flame className="w-5 h-5" strokeWidth={1.3} /></i><b className="font-display tabular">{fullDays}</b><span>{t('толук күн')}</span></li>
                        </ol>
                    </Part>
                )}
            </div>
        </AppFrame>
    );
};

const Cell: React.FC<{ to: string; name: string; line: string; fig: React.ReactNode; f: number; icon: LucideIcon; kind: string }> = ({ to, name, line, fig, f, icon: Icon, kind }) => (
    <button type="button" className="chg-cell chp-cell" data-ch={kind} data-on onClick={() => go(to)}>
        <span className="chg-name chp-name"><i className="chp-ic" aria-hidden="true"><Icon className="w-3.5 h-3.5" strokeWidth={1.5} /></i>{name}</span>
        <span className="chg-fig font-display tabular">{fig}</span>
        <span className="chg-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(1, f)) * 100}%` }} /></span>
        <small className="chg-line">{line}</small>
    </button>
);

const OpenRow: React.FC<{ to: string; name: string; say: string; side: string; icon: LucideIcon }> = ({ to, name, say, side, icon: Icon }) => (
    <button type="button" className="chp-row" onClick={() => go(to)}>
        <i className="chp-ic" aria-hidden="true"><Icon className="w-4 h-4" strokeWidth={1.4} /></i>
        <span className="chp-row-t"><b className="font-display">{name}</b><small>{say}</small></span>
        <span className="chp-row-s tabular">{side}</span>
        <ChevronRight className="w-4 h-4" aria-hidden="true" />
    </button>
);
