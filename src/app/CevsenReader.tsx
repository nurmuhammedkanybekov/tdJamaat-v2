// Жевшен, to read. The contents: the round so far, today's portion at the
// pace the reader chose, the hundred sections as one map, and a search of the
// names. A reading: a run of sections, each line the Arabic over its reading
// in Turkish letters (and its Turkish meaning when asked for), or the Arabic
// as one continuous text, at the size the reader chose. The text is
// Hayırhah's (public/cevsen/README.md), shown exactly as stored; a section
// read here is the same mark as on the Zikr page's tracker.
import '@fontsource/scheherazade-new/arabic-400.css';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight, Pencil, Search, X } from 'lucide-react';
import { dateLocale, t } from '../i18n';
import type { CevsenStore } from '../utils/cevsen';
import { CEVSEN_PARTS, CLOSING, nextPart, planState, readOn, readToday, searchKey, sectionsLabel, shareOf, shareState, timesRead } from '../utils/cevsen';
import type { Share } from '../utils/cevsen';
import { dayKey } from '../utils/zikr';
import type { CevsenView } from './cevsenView';
import { CEVSEN_SIZES as SIZES, useCevsenView } from './cevsenView';
import { go } from './route';

export interface CevsenSection { n: number; ar: string[]; tr: string[]; meal: string[] }
let cache: CevsenSection[] | null = null;
const loadCevsen = async (): Promise<CevsenSection[]> => {
    if (cache) return cache;
    const res = await fetch('/cevsen/cevsen.json');
    if (!res.ok) throw new Error(String(res.status));
    return (cache = await res.json() as CevsenSection[]);
};
const useCevsenText = () => {
    const [all, setAll] = useState<CevsenSection[] | null>(cache);
    const [failed, setFailed] = useState(false);
    useEffect(() => { if (!all) loadCevsen().then(setAll).catch(() => setFailed(true)); }, [all]);
    return { all, failed };
};

/** The source parts some lines with a star (٭ in the Arabic, * in the
 *  reading); it is drawn as the page's own small dot. The text itself is
 *  shown as stored. */
const Parted: React.FC<{ text: string }> = ({ text }) => {
    const parts = text.split(/\s*[٭*]\s*/).filter(Boolean);
    return <>{parts.map((x, i) => <React.Fragment key={i}>{i > 0 && <i className="cvs-sep" aria-hidden="true" />}{x}</React.Fragment>)}</>;
};

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
/** "19 December", with the year when it is not this year's. */
const shortDate = (d: Date) => { const other = d.getFullYear() !== new Date().getFullYear(); return dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long', ...(other ? { year: 'numeric' } : {}) }) : `${other ? `${d.getFullYear()}-ж. ` : ''}${d.getDate()}-${KY_MONTHS[d.getMonth()]}`; };
const PLAN_DAYS = [1, 3, 5, 7, 10, 15, 20, 30, 40];

/** The khatm plan, as on the Qur'an page: nothing is asked until the reader
 *  chooses to begin one; then today's portion, the days left, ahead or behind,
 *  and when the round ends at the pace so far. */
export const CevsenPlanBox: React.FC<{ store: CevsenStore; onPlan: (days: number) => void }> = ({ store: c, onPlan }) => {
    const ps = planState(c);
    const [open, setOpen] = useState(false);
    const [days, setDays] = useState(c.plan?.days ?? 10);
    const next = nextPart(c);
    const left = CEVSEN_PARTS - c.parts.length;
    const begin = () => { onPlan(days); setOpen(false); };

    if (!ps || open) return (
        <section className="kp2 cvp">
            {!open ? (
                <div className="cvp-free">
                    <button type="button" className="kp2-start" onClick={() => setOpen(true)}>
                        <span className="kp2-gem" aria-hidden="true" />
                        <span className="min-w-0 text-left"><b className="font-display">{t('Хатм планы')}</b><small>{t('Жевшенди канча күндө бүтүрөсүз? Күн сайын канча бөлүм окуу керек экенин көрөсүз.')}</small></span>
                    </button>
                    <button type="button" className="bar-act" onClick={() => setOpen(true)}>{t('План түзүү')}<ChevronRight className="w-3.5 h-3.5" /></button>
                </div>
            ) : (
                <div className="kp2-set">
                    <div className="kp2-choices">
                        {PLAN_DAYS.map(d => <button key={d} type="button" data-on={days === d || undefined} onClick={() => setDays(d)}><b className="tabular">{d}</b><small>{t('күн')}</small></button>)}
                    </div>
                    <p className="kp2-preview">
                        {c.parts.length > 0 && <span>{t('{0}-бөлүмдөн баштап', next)} · </span>}
                        <b className="tabular">{Math.ceil(left / days)}</b> {t('бөлүм күнүнө')} · <b className="tabular">{days}</b> {t('күн')} · {t('{0} чейин', shortDate(new Date(Date.now() + days * 86400000)))}
                    </p>
                    <div className="kp2-acts">
                        <button type="button" className="btn btn-primary" onClick={begin}>{ps ? t('Планды жаңылоо') : t('Планды баштоо')}</button>
                        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>{t('Жокко чыгаруу')}</button>
                    </div>
                </div>
            )}
        </section>
    );

    if (ps.done) return (
        <section className="kp2 is-on cvp">
            <p className="kp2-done font-display">{t('Хатм бүттү. Машаллах! Аллах кабыл кылсын.')}</p>
            <div className="kp2-acts">
                <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>{t('Жаңы хатм')}</button>
                <button type="button" className="btn btn-ghost" onClick={() => onPlan(0)}>{t('Пландан чыгуу')}</button>
            </div>
        </section>
    );

    const p = ps.portion;
    const size = p.to - p.from + 1;
    const doneToday = p.read >= size;
    const readAll = Math.max(0, 100 - left);
    const goTo = doneToday ? `#/zikr/cevsen/${next}` : `#/zikr/cevsen/${p.from}-${p.to}`;
    return (
        <section className="kp2 is-on cvp kp3">
            <div className="kp3-h">
                <h3 className="font-display">{t('Хатм планы')}</h3>
                <button type="button" className="kp2-edit" onClick={() => { setDays(c.plan?.days ?? 10); setOpen(true); }}>{t('Өзгөртүү')}</button>
            </div>
            <div className="chg kp3-grid">
                <button type="button" className="chg-cell" onClick={() => go(goTo)}>
                    <span className="chg-name">{t('Бүгүн')}</span>
                    <span className="chg-fig font-display tabular">{Math.min(p.read, size)}<small>/{size}</small></span>
                    <span className="chg-bar" aria-hidden="true"><i style={{ width: `${Math.min(1, p.read / size) * 100}%` }} /></span>
                    <small className="chg-line" data-cta="">{doneToday ? t('Дагы окуу') : rangeName(p.from, p.to)} <ChevronRight className="w-3.5 h-3.5" /></small>
                </button>
                <div className="chg-cell">
                    <span className="chg-name">{t('Хатм')}</span>
                    <span className="chg-fig font-display tabular">{readAll}<small>/100</small></span>
                    <span className="chg-bar" aria-hidden="true"><i style={{ width: `${readAll}%` }} /></span>
                    <small className="chg-line" data-tone={ps.gap < 0 ? 'behind' : 'ok'}>{ps.gap > 0 ? t('Пландан {0} бөлүм алдыдасыз', ps.gap) : ps.gap === 0 ? t('Так план боюнча') : t('Пландан {0} бөлүм артта', -ps.gap)}</small>
                </div>
            </div>
            <p className="kp3-pace">
                <span className="tabular">{ps.perDay} {t('бөлүм күнүнө')}</span>
                <span className="tabular">{ps.daysLeft} {t('күн калды')}</span>
                <span>{t('{0} чейин', shortDate(ps.until))}</span>
            </p>
            {ps.gap < 0 && ps.endsAt && <p className="kp3-note">{t('ушул ылдамдык менен {0} бүтөт', shortDate(ps.endsAt))}</p>}
            <button type="button" className="kp-x" onClick={() => { if (window.confirm(t('Хатм планын алып саласызбы?'))) onPlan(0); }}>{t('Планды алып салуу')}</button>
        </section>
    );
};

const rangeName = (from: number, to: number) => (from >= CLOSING ? t('Бүтүрүү дубасы') : from === to ? t('{0}-бөлүм', from) : t('{0}-бөлүмдөр', `${from}–${to}`));


/* ── My sections: a person's share, each section counted on its own ───────
   When friends divide the Jawshan, each reads the same few sections every
   day. Each gets a line: its number, its first name, the last fourteen days
   (a day missed is an open ring, and can be made up with a tap), how many
   times it has been read in all, and today's tick. */

/** Choosing one's sections: the hundred as a grid (and the closing prayer).
 *  A tap takes a section or gives it back; a finger drawn across the grid
 *  takes (or gives back) every section it passes, so 20–30 is one stroke. */
const SectionGrid: React.FC<{ sel: Set<number>; onSel: (s: Set<number>) => void }> = ({ sel, onSel }) => {
    const drag = useRef<{ on: boolean; last: number } | null>(null);
    const cur = useRef(sel);
    cur.current = sel;
    const apply = (n: number, on: boolean) => { const prev = cur.current; if (prev.has(n) === on) return; const next = new Set(prev); if (on) next.add(n); else next.delete(n); cur.current = next; onSel(next); };
    const at = (x: number, y: number) => { const el = document.elementFromPoint(x, y) as HTMLElement | null; const n = Number(el?.closest<HTMLElement>('[data-n]')?.dataset.n); return Number.isInteger(n) && n > 0 ? n : 0; };
    return (
        <div className="cvpk-grid" role="group" aria-label={t('Менин бөлүмдөрүм')}
            onPointerDown={e => { const n = at(e.clientX, e.clientY); if (!n) return; e.preventDefault(); const on = !sel.has(n); drag.current = { on, last: n }; apply(n, on); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
            onPointerMove={e => { const d = drag.current; if (!d) return; const n = at(e.clientX, e.clientY); if (n && n !== d.last) { d.last = n; apply(n, d.on); } }}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            onKeyDown={e => { if (e.key !== 'Enter' && e.key !== ' ') return; const n = Number((e.target as HTMLElement).dataset.n); if (n) { e.preventDefault(); apply(n, !sel.has(n)); } }}>
            {Array.from({ length: CEVSEN_PARTS }, (_, i) => i + 1).map(n => (
                <span key={n} data-n={n} role="checkbox" tabIndex={0} aria-checked={sel.has(n)} aria-label={t('{0}-бөлүм', n)} className="cvpk-c tabular">{n}</span>
            ))}
            <span data-n={CLOSING} role="checkbox" tabIndex={0} aria-checked={sel.has(CLOSING)} className="cvpk-c cvpk-close">{t('Бүтүрүү дубасы')}</span>
        </div>
    );
};

const SHARE_DAYS = [7, 21, 40, 100] as const;
const plusDays = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
const keyDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };

/** Setting one's share, or changing it: the sections, the day it began (today
 *  or earlier), for how many days, and, when it began earlier, whether those
 *  days were read. Readings are kept per day, so a change never loses any. */
const ShareSetup: React.FC<{ mine: number[]; share: Share | null; restart?: boolean; onDone: (list: number[], share: Share, fillTo: string | null) => void; onStop: () => void; onCancel: () => void }> = ({ mine, share, restart, onDone, onStop, onCancel }) => {
    const today = dayKey(new Date());
    const [sel, setSel] = useState<Set<number>>(() => new Set(mine));
    const [from, setFrom] = useState(() => (restart || !share ? today : share.from));
    const [days, setDays] = useState<number | null>(() => share?.days ?? 40);
    const [own, setOwn] = useState(() => (share?.days && !(SHARE_DAYS as readonly number[]).includes(share.days) ? String(share.days) : ''));
    const [fill, setFill] = useState(true);
    const list = [...sel].sort((a, b) => a - b);
    const isNew = !mine.length || restart;
    // Days to fill in: from the new start up to yesterday when the share is new;
    // when it is changed, only the days the start was moved back over (the
    // days already there keep whatever was marked on them).
    const oldFrom = !isNew && share ? share.from : null;
    const fillTo = oldFrom && oldFrom <= today ? plusDays(oldFrom, -1) : plusDays(today, -1);
    const before = from <= fillTo ? Math.round((keyDate(fillTo).getTime() - keyDate(from).getTime()) / 86400000) + 1 : 0;
    const yesterday = plusDays(today, -1);
    return (
        <div className="cvpk">
            <h3 className="cvpk-q">{t('Кайсы бөлүмдөр?')}</h3>
            <p className="cvpk-hint">{t('Басып тандаңыз. Бир нечесин катары менен алуу үчүн манжаңызды сүйрөп өтүңүз.')}</p>
            <SectionGrid sel={sel} onSel={setSel} />
            <p className="cvpk-sum" aria-live="polite">
                {list.length ? <><b className="font-display tabular">{list.length}</b><span className="tabular">{sectionsLabel(list)}</span></> : <span>{t('Азырынча эч нерсе тандалган жок')}</span>}
                {list.length > 0 && <button type="button" onClick={() => setSel(new Set())}>{t('Тазалоо')}</button>}
            </p>

            <h3 className="cvpk-q">{t('Качан баштадыңыз?')}</h3>
            <div className="cvpk-chips" role="radiogroup" aria-label={t('Качан баштадыңыз?')}>
                <button type="button" role="radio" aria-checked={from === today} data-on={from === today || undefined} onClick={() => setFrom(today)}>{t('Бүгүн')}</button>
                <button type="button" role="radio" aria-checked={from === yesterday} data-on={from === yesterday || undefined} onClick={() => setFrom(yesterday)}>{t('Кечээ')}</button>
                <label className="cvpk-date" data-on={(from < yesterday) || undefined}>
                    <span>{from < yesterday ? shortDate(keyDate(from)) : t('Башка күн')}</span>
                    <input type="date" value={from} max={today} min={plusDays(today, -365)} onChange={e => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && e.target.value <= today) setFrom(e.target.value); }} aria-label={t('Башка күн')} />
                </label>
            </div>
            {before > 0 && (
                <div className="cvpk-chips is-sub" role="radiogroup" aria-label={t('Мурунку күндөр')}>
                    <button type="button" role="radio" aria-checked={fill} data-on={fill || undefined} onClick={() => setFill(true)}>{t('Ал {0} күндүн баарын окудум', before)}</button>
                    <button type="button" role="radio" aria-checked={!fill} data-on={!fill || undefined} onClick={() => setFill(false)}>{t('Өзүм белгилейм')}</button>
                </div>
            )}

            <h3 className="cvpk-q">{t('Канча күн окуйсуз?')}</h3>
            <div className="cvpk-chips" role="radiogroup" aria-label={t('Канча күн окуйсуз?')}>
                {SHARE_DAYS.map(n => <button key={n} type="button" role="radio" aria-checked={days === n && !own} data-on={(days === n && !own) || undefined} onClick={() => { setDays(n); setOwn(''); }}><b className="tabular">{n}</b></button>)}
                <label className="cvpk-own" data-on={!!own || undefined}>
                    <input type="number" inputMode="numeric" min={1} max={1000} value={own} placeholder={t('башка')} aria-label={t('Күндүн саны')}
                        onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); setOwn(v); const n = Number(v); if (n >= 1 && n <= 1000) setDays(n); }} />
                </label>
                <button type="button" role="radio" aria-checked={days === null} data-on={days === null || undefined} onClick={() => { setDays(null); setOwn(''); }}>{t('мөөнөтсүз')}</button>
            </div>
            {days !== null && <p className="cvpk-end">{t('{0} чейин', shortDate(keyDate(plusDays(from, days - 1))))}</p>}

            <div className="cvpk-act">
                <button type="button" className="bar-act" disabled={!list.length} onClick={() => onDone(list, { from, days }, before > 0 && fill ? fillTo : null)}>{isNew ? t('Баштоо') : t('Сактоо')}</button>
                <button type="button" className="cvm-cancel" onClick={onCancel}>{t('Жокко чыгаруу')}</button>
                {!isNew && <button type="button" className="cvm-stop" onClick={() => { if (window.confirm(t('Бөлүмдөрүңүздү алып салсаңыз, окулгандары сакталат. Алып саласызбы?'))) onStop(); }}>{t('Бөлүмдөрдү алып салуу')}</button>}
            </div>
        </div>
    );
};

/** [20, 21, 22, 35] → [[20, 22], [35, 35]]; the closing prayer is a run of its own. */
const runsOf = (l: number[]): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (const n of l) {
        const last = out[out.length - 1];
        if (last && n === last[1] + 1 && n !== CLOSING) last[1] = n; else out.push([n, n]);
    }
    return out;
};
/** "times" after a count, in the form the number asks for ("1 раз", "2 раза"). */
const timesWord = (n: number) => t('{0} жолу', n).replace(String(n), '').trim();

/* ── My sections: one's share, read every day for a number of days ───────
   On top, how far: days read in full against the days set, and the end.
   Then the days themselves, one round mark each (read in full, partly,
   missed, still to come); a tap on a past day marks or clears the whole share
   for it. Then today, section by section, each with how many times it has
   been read in all. */
const MySections: React.FC<{ store: CevsenStore; onShare: (list: number[], share: Share | null, fillTo: string | null) => void; onRead: (n: number, k: string) => void; onDay: (k: string, on: boolean) => void }> = ({ store: c, onShare, onRead, onDay }) => {
    const { all } = useCevsenText();
    const mine = c.mine ?? [];
    const [edit, setEdit] = useState<false | 'edit' | 'restart'>(false);
    const today = dayKey(new Date());
    const st = shareState(c, today);

    if (edit || !mine.length) {
        if (!edit) {
            return (
                <button type="button" className="cvm-invite" onClick={() => setEdit('edit')}>
                    <span className="cvm-invite-k eyebrow">{t('Менин бөлүмдөрүм')}</span>
                    <span>{t('Жевшенди достор менен бөлүп окуйсузбу? Өз бөлүмдөрүңүздү тандаңыз.')}</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
            );
        }
        return (
            <section className="cvm" aria-label={t('Менин бөлүмдөрүм')}>
                <header className="cvm-h"><h2 className="cvh-h font-display">{t('Менин бөлүмдөрүм')}</h2></header>
                <ShareSetup mine={mine} share={shareOf(c)} restart={edit === 'restart'}
                    onDone={(l, sh, fillTo) => { onShare(l, sh, fillTo); setEdit(false); }}
                    onStop={() => { onShare([], null, null); setEdit(false); }}
                    onCancel={() => setEdit(false)} />
            </section>
        );
    }
    if (!st) return null;
    const doneToday = mine.filter(n => readOn(c, n, today)).length;
    const pct = st.days ? Math.min(100, Math.round((st.full / st.days) * 100)) : 0;
    const left = st.end && !st.finished ? Math.max(0, Math.round((keyDate(st.end).getTime() - keyDate(today).getTime()) / 86400000) + 1) : 0;
    return (
        <section className="cvm" aria-label={t('Менин бөлүмдөрүм')}>
            <header className="cvm-h">
                <h2 className="cvh-h font-display">{t('Менин бөлүмдөрүм')}</h2>
                <span className="cvm-today tabular" data-all={(doneToday === mine.length) || undefined}>{t('бүгүн {0}/{1}', doneToday, mine.length)}</span>
                <button type="button" className="cvm-edit" onClick={() => setEdit('edit')} aria-label={t('Өзгөртүү')} title={t('Өзгөртүү')}><Pencil className="w-3.5 h-3.5" strokeWidth={1.6} /></button>
            </header>

            {/* How far: days read in full, against the days set. */}
            <div className="cvm-sum">
                <div className="cvm-big"><b className="font-display tabular">{st.full}</b><small>{st.days ? `/ ${st.days} ${t('күн')}` : t('күн толук')}</small></div>
                <div className="cvm-meta">
                    <span className="tabular">{sectionsLabel(mine)}</span>
                    <span>{st.finished ? t('{0} күн бүттү', st.days ?? 0) : st.day ? t('{0}-күн', st.day) : ''}{st.end && !st.finished ? ` · ${t('{0} күн калды', left)}` : ''}</span>
                </div>
            </div>
            {st.days ? <div className="cvm-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div> : null}

            {st.finished && (
                <div className="cvm-fin">
                    <p className="font-display">{st.full >= (st.days ?? 0) ? t('Машаллах! Бардык күндөр толук окулду.') : t('{0} күндүн {1} күнү толук окулду.', st.days ?? 0, st.full)}</p>
                    <button type="button" className="bar-act" onClick={() => setEdit('restart')}>{t('Кайра баштоо')}</button>
                </div>
            )}

            {/* The days: a tap marks or clears the whole share on that day. */}
            <ol className="cvm-grid" aria-label={t('Күндөр')}>
                {st.grid.map(d => (
                    <li key={d.k}>
                        <button type="button" data-state={d.state} data-today={d.today || undefined} disabled={d.state === 'soon'}
                            onClick={() => onDay(d.k, d.state !== 'full')} aria-pressed={d.state === 'full'}
                            aria-label={`${shortDate(keyDate(d.k))}: ${d.state === 'full' ? t('окулду') : d.state === 'part' ? t('жарым-жартылай') : t('окулган жок')}`}
                            title={shortDate(keyDate(d.k))} />
                    </li>
                ))}
            </ol>
            <p className="cvm-key">
                <span><i data-state="full" />{t('толук')}</span>
                <span><i data-state="part" />{t('жарым-жартылай')}</span>
                <span><i data-state="miss" />{t('калтырылды')}{st.missed ? ` · ${st.missed}` : ''}</span>
                <span className="cvm-key-tip">{t('Күндү басып белгилеңиз же өчүрүңүз.')}</span>
            </p>

            {/* Today, section by section. */}
            {!st.finished && (
                <ol className="cvm-list">
                    {mine.map(n => {
                        const on = readOn(c, n, today);
                        const name = n === CLOSING ? t('Бүтүрүү дубасы') : all?.[n - 1]?.tr[1];
                        return (
                            <li key={n} data-on={on || undefined}>
                                <a className="cvm-n font-display tabular" href={`#/zikr/cevsen/${n}-${n}`} aria-label={t('{0}-бөлүмдү окуу', n)}>{n === CLOSING ? '101' : n}</a>
                                <span className="cvm-name" lang="tr">{name ?? ' '}</span>
                                <span className="cvm-total"><b className="font-display tabular">{timesRead(c, n)}</b><small>{timesWord(timesRead(c, n))}</small></span>
                                <button type="button" className="cvm-tick" aria-pressed={on} onClick={() => onRead(n, today)} aria-label={on ? t('{0}-бөлүм: бүгүн окулду', n) : t('{0}-бөлүм: бүгүн окудум', n)}>
                                    {on && <Check className="w-4 h-4" strokeWidth={2.2} />}
                                </button>
                            </li>
                        );
                    })}
                </ol>
            )}
            <footer className="cvm-f">
                {/* One way in per run of sections that follow each other (20–22, then 35). */}
                <nav className="cvm-go" aria-label={t('Окуу')}>
                    <span>{t('Окуу')}</span>
                    {runsOf(mine).map(([a, b]) => (
                        <a key={a} href={`#/zikr/cevsen/${a}-${b}`} className="tabular">{a === CLOSING ? t('Бүтүрүү дубасы') : a === b ? a : `${a}–${b}`}<ChevronRight className="w-3.5 h-3.5" aria-hidden="true" /></a>
                    ))}
                </nav>
            </footer>
        </section>
    );
};

/** The contents. */
export const CevsenHome: React.FC<{ store: CevsenStore; onPlan: (days: number) => void; onShare?: (list: number[], share: Share | null, fillTo: string | null) => void; onRead?: (n: number, k: string) => void; onDay?: (k: string, on: boolean) => void }> = ({ store: c, onPlan, onShare, onRead, onDay }) => {
    const { all } = useCevsenText();
    const [q, setQ] = useState('');
    const ps = planState(c);
    const inPortion = (n: number) => !!ps && !ps.done && n >= ps.portion.from && n <= ps.portion.to;

    // The names: every line whose reading holds what was typed.
    const key = searchKey(q);
    const found = useMemo(() => {
        if (!all || key.length < 2) return [];
        const out: Array<{ n: number; i: number }> = [];
        for (const s of all) s.tr.forEach((l, i) => { if (searchKey(l).includes(key)) out.push({ n: s.n, i }); });
        return out;
    }, [all, key]);

    return (
        <div className="cvh">
            {/* The round so far */}
            <section className="cvh-hero">
                <div className="cvh-fig"><b className="font-display tabular">{c.parts.length}</b><small>/ {CEVSEN_PARTS}</small></div>
                <dl className="cvh-facts">
                    <div><dd className="font-display tabular">{c.khatms.length}</dd><dt>{t('хатм')}</dt></div>
                    <div><dd className="font-display tabular">{readToday(c)}</dd><dt>{t('бүгүн')}</dt></div>
                </dl>
                <div className="cv-meter" aria-hidden="true"><i style={{ width: `${c.parts.length}%` }} /></div>
                <p className="cvh-lead">{t('Жевшен жүз бөлүмдөн турат, кезеги менен окулат. Бөлүмдү ачып окуйсуз да, «Окудум» деп белгилейсиз. Жүзү окулганда бир хатм болот.')}</p>
                <a href={`#/zikr/cevsen/${ps && !ps.done ? ps.portion.from : nextPart(c)}`} className="cvh-go">
                    <span className="cvh-go-k">{c.parts.length ? t('Улантуу') : t('Баштоо')}</span>
                    <span className="cvh-go-n font-display">{t('{0}-бөлүм', ps && !ps.done ? ps.portion.from : nextPart(c))}</span>
                    <ChevronRight className="w-4 h-4" />
                </a>
            </section>

            {/* My sections, when friends share the Jawshan: each counted on its own. */}
            {onShare && onRead && onDay && <MySections store={c} onShare={onShare} onRead={onRead} onDay={onDay} />}

            {/* The khatm plan: chosen, or not (reading goes on either way). */}
            <CevsenPlanBox store={c} onPlan={onPlan} />

            {/* The hundred, as one map */}
            <section className="cvh-sec">
                <h2 className="cvh-h font-display">{t('Бөлүмдөр')}</h2>
                <ol className="cvh-map">
                    {Array.from({ length: CEVSEN_PARTS }, (_, i) => i + 1).map(n => (
                        <li key={n}>
                            <a href={`#/zikr/cevsen/${n}`} data-on={c.parts.includes(n) || undefined} data-mark={c.marks.includes(n) || undefined} data-today={inPortion(n) || undefined} data-mine={c.mine?.includes(n) || undefined} aria-label={t('{0}-бөлүм', n)}>{n}</a>
                        </li>
                    ))}
                </ol>
                <div className="cvh-map-foot">
                    <span className="cvh-key"><i data-on="" />{t('окулду')}</span>
                    <span className="cvh-key"><i data-today="" />{t('бүгүнкү үлүш')}</span>
                    <span className="cvh-key"><i data-mark="" />{t('белгиленди')}</span>
                    {(c.mine?.length ?? 0) > 0 && <span className="cvh-key"><i data-mine="" />{t('менин бөлүмдөрүм')}</span>}
                    <a href={`#/zikr/cevsen/${CLOSING}`} className="cvh-closing">{t('Бүтүрүү дубасы')}<ChevronRight className="w-3.5 h-3.5" /></a>
                </div>
            </section>

            {/* The names */}
            <section className="cvh-sec">
                <h2 className="cvh-h font-display">{t('Аттардан издөө')}</h2>
                <label className="cvh-search">
                    <Search className="w-4 h-4" strokeWidth={1.5} />
                    <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('мис. Rahîm, Kerîm, Nûr')} aria-label={t('Аттардан издөө')} />
                    {q && <button type="button" onClick={() => setQ('')} aria-label={t('Тазалоо')}><X className="w-4 h-4" /></button>}
                </label>
                {key.length >= 2 && all && (found.length === 0 ? <p className="cvh-empty">{t('Табылган жок.')}</p> : (
                    <>
                        <p className="cvh-count">{t('{0} жерде', found.length)}</p>
                        <ol className="cvh-found">
                            {found.slice(0, 60).map(({ n, i }) => (
                                <li key={`${n}-${i}`}>
                                    <a href={`#/zikr/cevsen/${n}-${n}`}>
                                        <span className="cvh-found-n font-display tabular">{n === CLOSING ? '·' : n}</span>
                                        <span className="cvh-found-l"><span dir="rtl" lang="ar" className="cv-ar">{all[n - 1].ar[i]}</span><small lang="tr">{all[n - 1].tr[i]}</small></span>
                                    </a>
                                </li>
                            ))}
                        </ol>
                    </>
                ))}
            </section>

            {c.marks.length > 0 && (
                <section className="cvh-sec">
                    <h2 className="cvh-h font-display">{t('Белгиленгендер')}</h2>
                    <div className="cvh-marks">
                        {c.marks.map(n => <a key={n} href={`#/zikr/cevsen/${n}-${n}`}><Bookmark className="w-3.5 h-3.5" strokeWidth={1.5} />{n === CLOSING ? t('Бүтүрүү дубасы') : t('{0}-бөлүм', n)}</a>)}
                    </div>
                </section>
            )}
            <p className="cvr-src">{t('Булагы:')} <a href="https://hayirhah.com/cevsen" target="_blank" rel="noopener noreferrer">Hayırhah</a></p>
        </div>
    );
};

/** One section's lines: the names in the middle; its opening plea (when it
 *  has one) leads, and its closing refrain stands apart. */
const SectionLines: React.FC<{ s: CevsenSection; v: CevsenView }> = ({ s, v }) => {
    const line = (i: number, cls = '') => (
        <li key={i} className={cls}>
            <p dir="rtl" lang="ar" className="cv-ar cvr-ar"><Parted text={s.ar[i]} /></p>
            {v.tr && <p className="cvr-tr" lang="tr"><Parted text={s.tr[i]} /></p>}
            {v.meal && <p className="cvr-meal" lang="tr">{s.meal[i]}</p>}
        </li>
    );
    const last = s.ar.length - 1;
    const refrain = s.n <= CEVSEN_PARTS && last > 0 ? last : -1;
    const lead = s.ar.length >= 12 ? 0 : -1;
    const names = s.ar.map((_, i) => i).filter(i => i !== refrain && i !== lead);
    return (
        <>
            {lead >= 0 && <ol className="cvr-lines cvr-solo">{line(lead, 'cvr-lead')}</ol>}
            <ol className={`cvr-lines ${s.n === CLOSING ? 'cvr-solo' : 'cvr-names'}`}>{names.map(i => line(i))}</ol>
            {refrain >= 0 && <ol className="cvr-lines cvr-solo">{line(refrain, 'cvr-refrain')}</ol>}
        </>
    );
};

/** A run of sections, read. */
export const CevsenRead: React.FC<{ from: number; to: number; store: CevsenStore; onToggle: (n: number) => void; onMark: (n: number) => void; onReadAll: (from: number, to: number) => void }> = ({ from, to, store: c, onToggle, onMark, onReadAll }) => {
    const { all, failed } = useCevsenText();
    const [v, setV] = useCevsenView();
    // The closing prayer follows the hundredth section.
    const list = useMemo(() => {
        const l: number[] = [];
        for (let n = from; n <= to; n++) l.push(n);
        if (to === CEVSEN_PARTS && from <= CEVSEN_PARTS) l.push(CLOSING);
        return l;
    }, [from, to]);
    useLayoutEffect(() => { window.scrollTo(0, 0); }, [from, to]);

    if (failed) return <p className="text-center py-16" style={{ color: 'var(--text-secondary)' }}>{t('Жүктөлгөн жок. Интернетти текшериңиз.')}</p>;
    if (!all) return <div className="py-20 flex justify-center" aria-busy="true"><div className="skeleton h-1 w-24" /></div>;
    const counted = list.filter(n => n <= CEVSEN_PARTS);
    const today = dayKey(new Date());
    // Left: not yet in the round, or (a share read every day) not yet read today.
    const isRead = (n: number) => (c.mine?.includes(n) ? readOn(c, n, today) : c.parts.includes(n));
    const left = counted.filter(n => !isRead(n)).length;
    const span = Math.max(1, to - from + 1);
    const prev = from > 1 && from <= CEVSEN_PARTS ? { from: Math.max(1, from - span), to: from - 1 } : null;
    const next = to < CEVSEN_PARTS ? { from: to + 1, to: Math.min(CEVSEN_PARTS, to + span) } : null;
    const size = (by: number) => setV(x => ({ ...x, size: Math.min(SIZES.max, Math.max(SIZES.min, Math.round((x.size + by) * 100) / 100)) }));

    return (
        <article className="cvs" style={{ ['--cv-size' as string]: `${v.size}rem` }}>
            {/* The bar: where, the size of the Arabic, the view */}
            <div className="sticky top-0 z-30 quran-modebar cvs-bar">
                <div className="mx-auto max-w-[46rem] flex items-center gap-2 h-12">
                    <button type="button" className="cvs-to" onClick={() => go('#/zikr/cevsen')}><ChevronLeft className="w-4 h-4 flex-shrink-0" /><span className="truncate">{from >= CLOSING ? t('Бүтүрүү дубасы') : from === to ? from : `${from}–${to}`}</span></button>
                    <div className="cvs-size" role="group" aria-label={t('Тамганын өлчөмү')}>
                        <button type="button" aria-label={t('Кичирээк')} disabled={v.size <= SIZES.min} onClick={() => size(-SIZES.step)}><span className="cvs-aa is-s" aria-hidden="true">ب</span></button>
                        <button type="button" aria-label={t('Чоңураак')} disabled={v.size >= SIZES.max} onClick={() => size(SIZES.step)}><span className="cvs-aa is-l" aria-hidden="true">ب</span></button>
                    </div>
                    <div className="cvs-modes flex items-center" role="group" aria-label={t('Окуу түрү')}>
                        {([['lines', t('Сапма-сап')], ['flow', t('Текст')]] as const).map(([m, l]) => (
                            <button key={m} className={`chip ${v.mode === m ? 'is-active' : ''}`} aria-pressed={v.mode === m} onClick={() => setV(x => ({ ...x, mode: m }))} style={{ marginRight: m === 'flow' ? 0 : undefined }}>{l}</button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="cvs-in">
                {/* The run: its range, and a mark for each of its sections */}
                <header className="cvs-hero">
                    {counted.length > 1 && <b className="font-display tabular cvs-hero-n">{`${from}–${to}`}</b>}
                    {counted.length > 1 && (
                        <nav className="cvs-hero-dots" aria-label={t('Бөлүмдөр')}>
                            {counted.map(n => <a key={n} href={`#cv${n}`} onClick={e => { e.preventDefault(); document.getElementById(`cv${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} data-on={isRead(n) || undefined} data-mark={c.marks.includes(n) || undefined} aria-label={t('{0}-бөлүм', n)}>{n}</a>)}
                        </nav>
                    )}
                    {v.mode === 'lines' && (
                        <div className="cvr-show" role="group" aria-label={t('Көрсөтүү')}>
                            <button type="button" aria-pressed={v.tr} data-on={v.tr || undefined} onClick={() => setV(x => ({ ...x, tr: !x.tr }))}>{t('Окулушу')}</button>
                            <button type="button" aria-pressed={v.meal} data-on={v.meal || undefined} onClick={() => setV(x => ({ ...x, meal: !x.meal }))}>{t('Мааниси (түркчө)')}</button>
                        </div>
                    )}
                    {v.mode === 'lines' && v.meal && <p className="cvr-note">{t('Жевшендин мааниси азырынча кыргызча жана орусча которула элек. Түркчөсү көрсөтүлдү.')}</p>}
                </header>

                {list.map(n => {
                    const s = all[n - 1];
                    // One's own sections are read every day: read means read today.
                    const read = isRead(n);
                    return (
                        <section key={n} id={`cv${n}`} className="cvs-sec" data-read={read || undefined}>
                            <header className="cvs-head">
                                <span className="cvs-n font-display tabular">{n === CLOSING ? t('Бүтүрүү дубасы') : n}</span>
                                <button type="button" className="cvs-mark" aria-pressed={c.marks.includes(n)} data-on={c.marks.includes(n) || undefined} aria-label={t('Белгилөө')} title={t('Белгилөө')} onClick={() => onMark(n)}><Bookmark className="w-4 h-4" strokeWidth={1.5} /></button>
                                {timesRead(c, n) > 0 && <span className="cvs-times tabular" title={t('{0} жолу окулду', timesRead(c, n))}>×{timesRead(c, n)}</span>}
                                {read && <span className="cvs-ok" title={t('Окулду')}><Check className="w-3.5 h-3.5" strokeWidth={2} /></span>}
                            </header>
                            {v.mode === 'lines'
                                ? <SectionLines s={s} v={v} />
                                : <p dir="rtl" lang="ar" className="cv-ar cvs-flow">{s.ar.map((ar, i) => <React.Fragment key={i}>{i > 0 && <i className="cvs-sep" aria-hidden="true" />}<Parted text={ar} /></React.Fragment>)}</p>}
                            {/* Marked where the reading ends, not back at the top. */}
                            {n !== CLOSING && (
                                <div className="cvs-fin">
                                    <button type="button" className="cvs-read" aria-pressed={read} data-on={read || undefined} onClick={() => onToggle(n)} aria-label={read ? t('{0}-бөлүм: бүгүн окулду', n) : t('{0}-бөлүм: бүгүн окудум', n)}>
                                        <i aria-hidden="true">{read && <Check className="w-3.5 h-3.5" strokeWidth={2} />}</i><span>{read ? t('Окулду') : t('Окудум')}</span>
                                    </button>
                                </div>
                            )}
                        </section>
                    );
                })}

                <footer className="cvs-end">
                    {/* "All read" only when more than the last section's own button is left. */}
                    {left > 1 || (left === 1 && isRead(counted[counted.length - 1])) ? <button type="button" className="bar-act" onClick={() => { onReadAll(from, to); go(next ? `#/zikr/cevsen/${next.from}-${next.to}` : '#/zikr/cevsen'); }}><Check className="w-3.5 h-3.5" strokeWidth={1.5} />{t('Баары окулду')}</button> : null}
                    <nav className="cvs-nav">
                        <button type="button" disabled={!prev} onClick={() => prev && go(`#/zikr/cevsen/${prev.from}-${prev.to}`)}><ChevronLeft className="w-4 h-4" />{prev ? rangeName(prev.from, prev.to) : ''}</button>
                        <button type="button" disabled={!next} onClick={() => next && go(`#/zikr/cevsen/${next.from}-${next.to}`)}>{next ? rangeName(next.from, next.to) : ''}<ChevronRight className="w-4 h-4" /></button>
                    </nav>
                    <p className="cvr-src">{t('Булагы:')} <a href="https://hayirhah.com/cevsen" target="_blank" rel="noopener noreferrer">Hayırhah</a></p>
                </footer>
            </div>
        </article>
    );
};
