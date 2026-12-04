// The desk: the first thing a captain or the admin sees on the overview —
// their own house's week (or, for the admin, who is still missing) and the
// one action that matters next. Numbers come from src/utils/desk.ts.
import React, { useEffect, useState } from 'react';
import { currentChallenge, MONTH_NAME } from '../utils/challenges';
import { fetchChallenges } from '../services/challengeService';
import { ArrowRight, Check, CheckCircle2, Clock3, Loader2, Lock, PenLine, Send, Settings, Unlock } from 'lucide-react';
import type { AdminDesk, HouseDesk } from '../utils/desk';
import { metricName } from '../utils/metrics';
import { TEAM_COLORS } from '../utils/scoring';
import { CountUp } from './motion';
import { t } from '../i18n';

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmt(Math.abs(n))}`;
const cell: React.CSSProperties = {};

const Status: React.FC<{ entered: boolean; locked: boolean }> = ({ entered, locked }) => (
    entered
        ? <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--success)' }}><CheckCircle2 className="w-3.5 h-3.5" />{t('маалымат киргизилди')}</span>
        : locked
            ? <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--danger)' }}><Lock className="w-3.5 h-3.5" />{t('апта бекитилди, киргизилген жок')}</span>
            : <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--gold)' }}><Clock3 className="w-3.5 h-3.5" />{t('маалымат күтүлүүдө')}</span>
);

const Fact: React.FC<{ label: string; children: React.ReactNode; note?: React.ReactNode }> = ({ label, children, note }) => (
    <div className="desk-fact min-w-0" style={cell}>
        <div className="eyebrow">{label}</div>
        <div className="font-display text-[1.45rem] leading-tight mt-1.5 tabular truncate" style={{ color: 'var(--text-primary)' }}>{children}</div>
        {note && <div className="text-[0.8rem] mt-1 line-clamp-2" style={{ color: 'var(--text-muted)' }}>{note}</div>}
    </div>
);

/** A captain's jobs this week, as a short list: each says whether it is done
 *  and opens the place to do it. Only what a captain does; the rest of the
 *  page is there to look at. */
const CaptainJobs: React.FC<{ desk: HouseDesk; canEdit: boolean; onEnter: () => void; toHear: number; memberIds: string[]; onPlans?: () => void }> = ({ desk, canEdit, onEnter, toHear, memberIds, onPlans }) => {
    const cur = currentChallenge(new Date());
    const [chosen, setChosen] = useState<number | null>(null);
    const key = cur?.span.key ?? '';
    const ids = memberIds.join(',');
    useEffect(() => {
        if (!key) return;
        fetchChallenges([key]).then(all => { if (all) { const set = new Set(ids.split(',')); setChosen(all.filter(c => set.has(c.memberId)).length); } }).catch(() => undefined);
    }, [key, ids]);
    const jobs: Array<{ k: string; done: boolean; title: string; note: string; act?: () => void; actLabel?: string }> = [
        {
            k: 'week', done: desk.entered, title: t('{0}-аптанын сандары', desk.weekNumber),
            note: desk.entered ? t('киргизилди') : desk.locked ? t('апта бекитилди') : t('киргизиле элек'),
            act: canEdit ? onEnter : undefined, actLabel: desk.entered ? t('Өзгөртүү') : t('Киргизүү')
        },
        ...(onPlans ? [{ k: 'hear', done: toHear === 0, title: t('Жатка айтылгандарды угуу'), note: toHear ? t('{0} угула элек', toHear) : t('баары угулду'), act: onPlans, actLabel: t('Ачуу') }] : []),
        ...(onPlans && cur && chosen !== null ? [{ k: 'month', done: chosen >= memberIds.length, title: t('{0} чакырыгы', MONTH_NAME[cur.span.month]()), note: t('{0} / {1} деңгээл тандады', chosen, memberIds.length), act: onPlans, actLabel: t('Көрүү') }] : [])
    ];
    return (
        <ul className="cjobs" aria-label={t('Бул жумадагы иштер')}>
            {jobs.map(j => (
                <li key={j.k} data-done={j.done || undefined}>
                    <i aria-hidden="true">{j.done && <Check className="w-3 h-3" strokeWidth={3} />}</i>
                    <span className="min-w-0 flex-1"><b>{j.title}</b><small>{j.note}</small></span>
                    {j.act && <button type="button" onClick={j.act}>{j.actLabel}<ArrowRight className="w-3.5 h-3.5" /></button>}
                </li>
            ))}
        </ul>
    );
};

export const CaptainDesk: React.FC<{
    desk: HouseDesk;
    canEdit: boolean;
    onEnter: () => void;
    onOpenHouse: () => void;
    onOpenPerson: (id: string) => void;
    toHear?: number;
    memberIds?: string[];
    onPlans?: () => void;
}> = ({ desk, canEdit, onEnter, onOpenHouse, onOpenPerson, toHear = 0, memberIds = [], onPlans }) => {
    // The one strong button is for a week not yet entered; a change is in the jobs below.
    const action = canEdit && !desk.entered && (
        <button onClick={onEnter} className={desk.entered ? 'desk-edit' : 'btn btn-primary'}>
            <PenLine className="w-4 h-4" />{desk.entered ? t('Өзгөртүү') : t('{0}-аптаны киргизүү', desk.weekNumber)}
        </button>
    );
    return (
        <section className="plate desk-plate animate-view-in" aria-label={t('Сиздин үй')}>
            <div className="card-pad flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-8">
                <div className="flex-1 min-w-0">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Сиздин үй · {0}-апта', desk.weekNumber)}</div>
                    <h2 className="font-display text-[2.1rem] sm:text-[2.4rem] leading-tight truncate" style={{ color: 'var(--text-primary)' }}>{desk.houseName}</h2>
                    <div className="text-[0.85rem] mt-0.5"><Status entered={desk.entered} locked={desk.locked} /></div>
                </div>
                {desk.rank !== null && desk.rating !== null && (
                    <div className="flex items-end gap-6">
                        <div>
                            <div className="eyebrow">{t('Орун')}</div>
                            <div className="flex items-baseline gap-1.5 mt-1">
                                <span className="font-display text-[2.8rem] leading-none tabular" style={{ color: 'var(--gold)' }}>{desk.rank}</span>
                                <span className="text-[1rem] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>/ {desk.ranked}</span>
                            </div>
                        </div>
                        <div className="pl-6" style={{ borderLeft: '1px solid var(--border)' }}>
                            <div className="eyebrow">{t('Үй рейтинги')}</div>
                            <div className="flex items-baseline gap-2 mt-1">
                                <CountUp value={desk.rating} className="font-display text-[2.8rem] leading-none tabular" style={{ color: 'var(--text-primary)' }} />
                                {desk.change !== null && desk.change !== 0 && (
                                    <span className="text-[0.82rem] tabular" style={{ color: desk.change > 0 ? 'var(--success)' : 'var(--danger)' }}>{signed(desk.change)}</span>
                                )}
                            </div>
                        </div>
                    </div>
                )}
                {action && <div className="flex-shrink-0">{action}</div>}
            </div>

            <CaptainJobs desk={desk} canEdit={canEdit} onEnter={onEnter} toHear={toHear} memberIds={memberIds} onPlans={onPlans} />
            {desk.entered && desk.rank !== null ? (
                <div className="desk-facts grid grid-cols-1 sm:grid-cols-3">
                    {desk.above ? (
                        <Fact label={t('Алдыңкы орунга чейин')} note={t('{0} үйүнө жетиш үчүн', desk.above.name)}>
                            {t('{0} упай', fmt(desk.above.gap))}
                        </Fact>
                    ) : (
                        <Fact label={t('Биринчи орун')} note={desk.below ? t('{0} үйүнөн алдыда', desk.below.name) : undefined}>
                            {desk.below ? t('{0} упай алдыда', fmt(desk.below.gap)) : t('Жалгыз үй')}
                        </Fact>
                    )}
                    <Fact label={t('Планды толук аткаргандар')} note={desk.best ? <>{t('Эң жогорку упай:')} <button className="underline decoration-dotted underline-offset-2 hover:text-[var(--gold)]" onClick={() => onOpenPerson(desk.best!.id)}>{desk.best.name}</button> · {fmt(desk.best.score)}</> : undefined}>
                        {desk.onPlan} <span className="text-[1rem]" style={{ color: 'var(--text-muted)' }}>/ {desk.people}</span>
                    </Fact>
                    {desk.weakest ? (
                        <Fact label={t('Эң көп упай кеткен жер')} note={t('Планга жетпегендер: {0}.', desk.weakest.below.join(', '))}>
                            {metricName(desk.weakest.metric)} <span className="text-[1rem]" style={{ color: 'var(--danger)' }}>−{fmt(desk.weakest.missing)}</span>
                        </Fact>
                    ) : (
                        <Fact label={t('Эң көп упай кеткен жер')}>
                            <span style={{ color: 'var(--gold)' }}>{t('Бардык пландар аткарылды')}</span>
                        </Fact>
                    )}
                </div>
            ) : (
                <p className="px-5 sm:px-7 py-4 text-[0.9rem]" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                    {desk.locked
                        ? t('Бул апта бекитилген: киргизилбеген маалымат нөл болуп эсептелди.')
                        : t('{0}-аптанын жыйынтыктары али киргизиле элек. Киргизгенден кийин үйүңүздүн орду, упайы жана эмнеге көңүл буруу керектиги ушул жерде чыгат.', desk.weekNumber)}
                </p>
            )}

            <button onClick={onOpenHouse} className="desk-report row-link w-full flex items-center justify-between gap-3 py-3 text-[0.72rem] uppercase tracking-[0.2em]" style={{ borderTop: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                {t('Үйдүн толук отчету')}
                <ArrowRight className="w-4 h-4" style={{ color: 'var(--gold)' }} />
            </button>
        </section>
    );
};

// A ready reminder for the houses that haven't entered: shared straight to
// WhatsApp (or anywhere) on a phone, copied to the clipboard on a computer.
const ReminderButton: React.FC<{ weekNumber: number; houses: string[] }> = ({ weekNumber, houses }) => {
    const [copied, setCopied] = useState(false);
    const text = t('{0}-апта: {1} али маалымат киргизе элек. Сураныч, киргизип коюңуз: {2}', weekNumber, houses.join(', '), window.location.origin);
    const send = async () => {
        try {
            if (navigator.share) { await navigator.share({ text }); return; }
        } catch { /* closed the share sheet: fall back to copying */ }
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2500);
        } catch { window.prompt(t('Көчүрүп алыңыз:'), text); }
    };
    return (
        <button onClick={send} className="desk-edit" aria-label={copied ? t('Көчүрүлдү') : t('Эскертүү жөнөтүү')} title={t('Эскертүү жөнөтүү')}>
            {copied ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
            <span>{copied ? t('Көчүрүлдү') : t('Эскертүү')}</span>
        </button>
    );
};

// The admin's desk: the week as a line with one diamond per house (gold once
// it has entered — like the day's prayers on Менин күнүм), what is left in
// one sentence, and every house under its diamond: its rating, or a tap to
// enter the week for its captain. Labelled buttons for the reminder and the
// admin panel.
export const AdminDeskPanel: React.FC<{
    desk: AdminDesk;
    onEnterFor: (houseId: string) => void;
    onAdmin: () => void;
    /** Locks (or reopens) the week; resolves once saved. */
    onLock?: (globalWeek: number, locked: boolean) => Promise<void>;
}> = ({ desk, onEnterFor, onAdmin, onLock }) => {
    const [locking, setLocking] = useState(false);
    const [lockErr, setLockErr] = useState('');
    const lock = async (v: boolean) => {
        if (!onLock) return;
        if (v && desk.tazalyk && desk.tazalyk.rated < desk.tazalyk.total && !window.confirm(t('Тазалык {0} / {1} үйгө гана коюлду. Баары бир бекитесизби?', desk.tazalyk.rated, desk.tazalyk.total))) return;
        setLocking(true); setLockErr('');
        try { await onLock(desk.globalWeek, v); } catch (e) { setLockErr((e as Error)?.message ?? String(e)); }
        setLocking(false);
    };
    const waiting = !desk.locked && desk.waiting.length > 0;
    const allIn = !desk.locked && desk.waiting.length === 0;
    const left = desk.total - desk.entered;
    const share = desk.total ? desk.entered / desk.total : 0;
    return (
        <section className="desk-line animate-view-in" aria-label={t('Админ')}>
            <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Админ · {0}-апта', desk.weekNumber)}</div>
            <h2 className="font-display text-[1.7rem] sm:text-[2.1rem] leading-tight mt-3" style={{ color: 'var(--text-primary)' }}>
                {desk.locked
                    ? <span className="inline-flex items-center gap-2"><Lock className="w-5 h-5" style={{ color: 'var(--gold)' }} />{t('Апта бекитилген')}</span>
                    : allIn ? t('Бардык {0} үй киргизди', desk.total)
                        : t('{0} үй киргизди, {1} үй калды', desk.entered, left)}
            </h2>
            <p className="text-[0.9rem] mt-1" style={{ color: allIn ? 'var(--success)' : 'var(--text-muted)' }}>
                {desk.locked ? t('Жыйынтыктар акыркы.') : allIn ? t('Эми аптаны бекитсеңиз болот. Анда жыйынтыктар өзгөрбөйт.') : t('Күтүлүүдө: {0}', desk.waiting.map(h => h.name).join(', '))}
                {desk.tazalyk && <span style={{ color: desk.tazalyk.rated === desk.tazalyk.total ? 'var(--success)' : 'var(--text-muted)' }}> · {t('Тазалык: {0} / {1} үй бааланды', desk.tazalyk.rated, desk.tazalyk.total)}</span>}
            </p>
            {/* When everyone is in: lock the week here, without opening the panel. */}
            {onLock && (allIn || desk.locked) && (
                <div className="desk-lock">
                    {desk.locked
                        ? <button type="button" className="desk-lock-quiet" onClick={() => lock(false)} disabled={locking}>{locking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}{t('Аптаны кайра ачуу')}</button>
                        : <button type="button" className="btn btn-primary" onClick={() => lock(true)} disabled={locking}>{locking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}{t('{0}-аптаны бекитүү', desk.weekNumber)}</button>}
                    {lockErr && <span className="text-[0.82rem]" style={{ color: 'var(--danger)' }}>{lockErr}</span>}
                </div>
            )}

            {/* The line: one diamond per house; the gold part is how far the week has come. */}
            <div className="desk-track" style={{ '--n': desk.houses.length } as React.CSSProperties}>
                <span className="desk-track-line" aria-hidden="true"><span style={{ width: `${share * 100}%` }} /></span>
                <ol className="desk-houses">
                    {[...desk.houses].sort((a, b) => Number(b.entered) - Number(a.entered)).map(h => {
                        const missing = !h.entered;
                        return (
                            <li key={h.id}>
                                <button onClick={() => onEnterFor(h.id)} className={`desk-house ${missing ? 'is-missing' : 'is-in'}`} aria-label={missing ? t('{0}: киргизүү', h.name) : t('{0}: өзгөртүү', h.name)}>
                                    <span className="desk-dot" style={{ '--house': TEAM_COLORS[h.colorIndex % TEAM_COLORS.length] } as React.CSSProperties}>{!missing && <Check className="w-3 h-3" />}</span>
                                    <span className="desk-name">{h.name}</span>
                                    {missing
                                        ? <span className="desk-sub" style={{ color: desk.locked ? 'var(--danger)' : 'var(--gold)' }}>{desk.locked ? t('киргизилген жок') : <><PenLine className="w-3 h-3" />{t('киргизүү')}</>}</span>
                                        : <span className="desk-sub tabular" style={{ color: 'var(--text-secondary)' }}>{h.rating !== null ? fmt(h.rating) : '✓'}</span>}
                                </button>
                            </li>
                        );
                    })}
                </ol>
            </div>
            {/* The desk's two doors, as engraved text under the line (no pills). */}
            <div className="desk-acts">
                {waiting && <ReminderButton weekNumber={desk.weekNumber} houses={desk.waiting.map(h => h.name)} />}
                <button onClick={onAdmin} className="desk-edit"><Settings className="w-4 h-4" />{t('Админ панели')}</button>
            </div>
        </section>
    );
};
