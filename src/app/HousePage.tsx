// Үйүм — a member's own house: its rating week by week, the mini-card, the
// people of the house in this week's order (own row marked), Тазалык and
// Жаттоо — and the member's own photo, which they set themselves. The
// database gives a member nothing about other houses.
import { useStanding } from './useStanding';
import { isAdminRole } from '../services/authService';
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { DataFile } from '../types';
import type { Self } from './self';
import { useSelf } from './self';
import { HouseChat } from './HouseChat';
import { GoalBanner } from './Community';
import { countUnread } from '../services/chatService';
import { Camera, ChevronRight, Flame, Loader2, MessageCircle, Sprout, Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame, Section, Waiting } from './AppFrame';
import { useMemberData } from './memberData';
import { MyResults } from './MyResults';
import { Avatar } from '../components/Avatar';
import { Beads } from '../components/ui';
import { SumTerm, Trajectory } from '../components/HouseParts';
import { roman } from '../utils/roman';
import { MINI_CARD_POINTS, calculateHouseRating, calculateMemberAverage, calculateMemberScore, calculateMiniCardBonus, tazalykBonus } from '../utils/scoring';
import { cardName, metricName } from '../utils/metrics';
import { METRICS } from '../utils/insights';
import { formatWeekRange } from '../utils/weekDates';
import { TAZALYK_MAX } from '../utils/tazalyk';
import type { MetricValues, MiniCard } from '../types';
import { uploadMemberPhoto } from '../services/dataService';
import { JoinJamaat } from './JoinJamaat';
import { AppContext } from './context';
import { go } from './route';

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

const MyPhoto: React.FC<{ houseId: string; memberId: string; name: string; photoUrl: string | null; onChanged: () => void }> = ({ houseId, memberId, name, photoUrl, onChanged }) => {
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [url, setUrl] = useState(photoUrl);
    const [error, setError] = useState('');
    const pick = async (file: File | undefined) => {
        if (!file) return;
        setBusy(true); setError('');
        try { setUrl(await uploadMemberPhoto(houseId, memberId, file)); onChanged(); try { sessionStorage.removeItem('tdjamaat-photo-v1'); } catch { /* not critical */ } window.dispatchEvent(new Event('tdjamaat-photo')); }
        catch (e) { setError(/row-level|policy|not allowed|403/i.test(String((e as Error)?.message)) ? t('Сүрөт коюу азырынча ачыла элек. Админ supabase/member-photos-2026-11.sql файлын иштетиши керек.') : (e as Error)?.message ?? ''); }
        finally { setBusy(false); }
    };
    return (
        <div className="flex items-center gap-4">
            <button type="button" onClick={() => input.current?.click()} className="relative flex-shrink-0" aria-label={t('Сүрөтүмдү алмаштыруу')}>
                <Avatar name={name} role="member" photoUrl={url} size="lg" />
                <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full inline-flex items-center justify-center" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--gold)', color: 'var(--gold)' }}>
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                </span>
            </button>
            <input ref={input} type="file" accept="image/*" className="hidden" onChange={e => pick(e.target.files?.[0])} />
            <div className="min-w-0">
                <div className="font-display text-[1.6rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{name}</div>
                <button type="button" onClick={() => input.current?.click()} className="hit text-[0.68rem] tracking-[0.12em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }}>{t('Сүрөт')}</button>
                {error && <p className="text-[0.82rem] mt-1" style={{ color: 'var(--danger)' }}>{error}</p>}
            </div>
        </div>
    );
};

/** For a captain: which person of the house am I? Asked once. */
const ChooseSelf: React.FC<{ data: DataFile; onlyHouse: string | null; onChoose: (s: Omit<Self, 'via'>) => void }> = ({ data, onlyHouse, onChoose }) => {
    const latest = data.weeks[data.weeks.length - 1];
    const teams = (latest?.teams ?? []).filter(tm => !onlyHouse || tm.id === onlyHouse);
    const [house, setHouse] = useState(teams[0]?.id ?? '');
    const team = teams.find(tm => tm.id === house) ?? teams[0];
    return (
        <div className="max-w-[36rem] mx-auto pt-8">
            <p className="text-center text-[1rem] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t('Сиз да үйдүн бир адамысыз. Ким экениңизди бир жолу тандаңыз. Ошондо үйүңүз ачылат жана колдонмодогу сандарыңыз формага өзү түшөт.')}</p>
            {teams.length > 1 && (
                <div className="chip-row mt-6 justify-center" role="tablist">
                    {teams.map(tm => <button key={tm.id} role="tab" aria-selected={tm.id === team?.id} className={`chip ${tm.id === team?.id ? 'is-active' : ''}`} onClick={() => setHouse(tm.id)}>{tm.name}</button>)}
                </div>
            )}
            <ul className="mt-4">
                {team?.members.map(m => (
                    <li key={m.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <button onClick={() => onChoose({ memberId: m.id, name: m.name, houseId: team.id, houseName: team.name })} className="row-link w-full text-left py-3 px-1 flex items-center gap-3">
                            <Avatar name={m.name} role={m.role} photoUrl={m.photoUrl} size="sm" />
                            <span className="flex-1 font-display text-[1.25rem]" style={{ color: 'var(--text-primary)' }}>{m.name}</span>
                            <span className="text-[0.72rem] tracking-[0.16em] uppercase" style={{ color: 'var(--gold)' }}>{t('Мен')}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
};

/** The way into the house's conversation, with what is new. */
const ChatEntry: React.FC<{ self: Self; to: string }> = ({ self, to }) => {
    const [unread, setUnread] = useState(0);
    useEffect(() => { countUnread(self.houseId, self.memberId).then(setUnread).catch(() => undefined); }, [self]);
    return (
        <button onClick={() => go(to)} className="row-link w-full text-left mt-8 py-4 flex items-center gap-4" style={{ borderTop: '1px solid var(--gold)', borderBottom: '1px solid var(--border)' }}>
            <span className="w-11 h-11 rounded-full inline-flex items-center justify-center flex-shrink-0 relative" style={{ border: '1px solid var(--gold)', color: 'var(--gold)' }}>
                <MessageCircle className="w-5 h-5" strokeWidth={1.5} />
                {unread > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full text-[0.7rem] font-semibold inline-flex items-center justify-center" style={{ backgroundColor: 'var(--gold)', color: 'var(--page-plane)' }}>{unread > 99 ? '99+' : unread}</span>}
            </span>
            <span className="flex-1 min-w-0">
                <span className="block font-display text-[1.4rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{t('Чаттар')}</span>
                <span className="block text-[0.85rem]" style={{ color: unread ? 'var(--gold)' : 'var(--text-muted)' }}>{unread ? t('Үйдүн чатында {0} жаңы билдирүү', unread) : t('Үйдүн чаты, жамаат, топтор жана жеке каттар')}</span>
            </span>
            <ChevronRight className="w-4 h-4" style={{ color: 'var(--gold)' }} />
        </button>
    );
};

/** For the admin, who is no house's person: every house, its number this
 *  week, a tap to open it, and its conversation with what is new. */
const AdminHouses: React.FC<{ data: DataFile }> = ({ data }) => {
    // Each house with its latest entered week (a newly opened week, still
    // empty for most houses, must not hide what they have entered).
    const latest = data.weeks[data.weeks.length - 1];
    const teams = [...(latest?.teams ?? [])].map(tm => {
        for (let w = data.weeks.length - 1; w >= 0; w--) {
            const at = data.weeks[w].teams.find(x => x.id === tm.id);
            if (at?.submitted) return { tm: at, rating: calculateHouseRating(at) as number | null, week: data.weeks[w].weekNumber as number | null, current: w === data.weeks.length - 1 };
        }
        return { tm, rating: null as number | null, week: null as number | null, current: false };
    }).sort((a, b) => (b.week ?? -1) - (a.week ?? -1) || (b.rating ?? -1) - (a.rating ?? -1));
    return (
        <div className="max-w-[44rem] mx-auto">
            <p className="text-center text-[0.95rem] leading-relaxed pt-6" style={{ color: 'var(--text-secondary)' }}>{t('Ар бир үйдүн акыркы киргизилген жыйынтыгы. Үйдү басып, анын адамдарын көрөсүз. Чат белгиси үйдүн чатын ачат.')}</p>
            <ul className="mt-6" style={{ borderTop: '1px solid var(--gold-dim)' }}>
                {teams.map(({ tm, rating, week, current }, i) => (
                    <li key={tm.id} className="flex items-center gap-2" style={{ borderBottom: '1px solid var(--border)' }}>
                        <button onClick={() => go(`#/house/h/${tm.id}`)} className="row-link flex-1 min-w-0 text-left py-4 px-1 flex items-center gap-4">
                            <span className="w-8 text-center font-display text-[1.2rem] tabular" style={{ color: rating !== null && i < 3 ? 'var(--gold)' : 'var(--text-muted)' }}>{rating === null ? '·' : roman(i + 1)}</span>
                            <span className="flex-1 min-w-0">
                                <span className="block font-display text-[1.4rem] leading-tight truncate" style={{ color: 'var(--text-primary)' }}>{tm.name}</span>
                                <span className="block text-[0.8rem] italic" style={{ color: 'var(--text-muted)' }}>{rating === null ? t('азырынча бир да апта киргизилген жок') : `${t('{0}-апта', week)}${current ? '' : ` · ${t('акыркы киргизилгени')}`} · ${t('{0} адам', tm.members.length)}`}</span>
                            </span>
                            {rating !== null && <span className="font-display tabular text-[1.6rem]" style={{ color: 'var(--text-primary)' }}>{fmt(rating)}</span>}
                        </button>
                        <AdminChatLink houseId={tm.id} name={tm.name} />
                    </li>
                ))}
            </ul>
        </div>
    );
};

/** The way into one house's conversation for the admin, with what is new. */
const AdminChatLink: React.FC<{ houseId: string; name: string }> = ({ houseId, name }) => {
    const [unread, setUnread] = useState(0);
    useEffect(() => { countUnread(houseId, '').then(setUnread).catch(() => undefined); }, [houseId]);
    return (
        <button onClick={() => go(`#/house/chat/${houseId}`)} aria-label={t('{0}: үйдүн чаты', name)} className="w-11 h-11 rounded-full inline-flex items-center justify-center flex-shrink-0 relative mr-1 transition-colors hover:bg-[var(--gold-soft)]" style={{ border: '1px solid var(--gold)', color: 'var(--gold)' }}>
            <MessageCircle className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} />
            {unread > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full text-[0.7rem] font-semibold inline-flex items-center justify-center" style={{ backgroundColor: 'var(--gold)', color: 'var(--page-plane)' }}>{unread > 99 ? '99+' : unread}</span>}
        </button>
    );
};

export const HousePage: React.FC<{ arg?: string | null; sub?: string | null; theme: Theme; onToggleTheme: () => void }> = ({ arg, sub, theme, onToggleTheme }) => {
    const ctx = useContext(AppContext);
    const { self, canChoose, choose } = useSelf();
    const { data, failed, reload } = useMemberData();
    const adminView = ctx.signedIn && isAdminRole(ctx.role);
    // A member (signed in with their own account) sees the house's results and their own only.
    const privateView = !ctx.signedIn;
    // The admin looks at a house as the admin (no "me" in it).
    const adminHouse = adminView && arg === 'h' && sub ? data?.weeks[data.weeks.length - 1]?.teams.find(tm => tm.id === sub) : undefined;
    const link: Self | null = adminHouse ? { memberId: '', name: t('Админ'), houseId: adminHouse.id, houseName: adminHouse.name, via: 'staff' } : self;

    const series = useMemo(() => {
        if (!data || !link) return [];
        return data.weeks.map(w => ({ week: w, team: w.teams.find(tm => tm.id === link.houseId) })).filter(r => r.team && r.team.members.length > 0);
    }, [data, link?.houseId]); // eslint-disable-line react-hooks/exhaustive-deps
    // Where the house stands among all houses this week (before any early return: a hook).
    const standingAll = useStanding(data, link?.houseId ?? null);

    // icl rates every house's Тазалык and sees no results: no "my house" here.
    if (ctx.signedIn && ctx.role === 'inspector') {
        return (
            <AppFrame page="house" title={t('Үйлөр')} kicker="icl" theme={theme} onToggleTheme={onToggleTheme}>
                <div className="max-w-[34rem] mx-auto text-center pt-8">
                    <p className="text-[1rem] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t('icl ар бир үйдүн тазалыгын баалайт.')}</p>
                    <div className="flex flex-wrap justify-center gap-3 mt-6">
                        <button className="btn btn-primary" onClick={() => go('#/overview')}>{t('Тазалык')}</button>
                        <button className="btn btn-ghost" onClick={() => go('#/chat')}>{t('Чаттар')}</button>
                    </div>
                </div>
            </AppFrame>
        );
    }

    // The second admin has no house of their own: every house's results, the jamaat, the chats.
    if (ctx.signedIn && ctx.role === 'admin2') {
        return (
            <AppFrame page="house" title={t('Үйлөр')} kicker={t('Админ')} theme={theme} onToggleTheme={onToggleTheme}>
                <div className="max-w-[34rem] mx-auto text-center pt-8">
                    <p className="text-[1rem] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t('Бул аккаунт бардык үйлөрдүн жыйынтыгын көрөт, жамааттын жана капитандардын чатында жазат, кабар жарыялайт.')}</p>
                    <div className="flex flex-wrap justify-center gap-3 mt-6">
                        <button className="btn btn-primary" onClick={() => go('#/overview')}>{t('Жыйынтыктар')}</button>
                        <button className="btn btn-ghost" onClick={() => go('#/jamaat')}>{t('Жамаат')}</button>
                        <button className="btn btn-ghost" onClick={() => go('#/chat')}>{t('Чаттар')}</button>
                    </div>
                </div>
            </AppFrame>
        );
    }

    const isAdmin = ctx.signedIn && isAdminRole(ctx.role);
    if (isAdmin) {
        // The admin: #/house — every house; #/house/h/<id> — one house;
        // #/house/chat/<id> — its conversation, written as "Админ".
        const teams = data?.weeks[data.weeks.length - 1]?.teams ?? [];
        const house = sub ? teams.find(tm => tm.id === sub) : undefined;
        if (arg === 'chat' && house) return <HouseChat key={house.id} self={{ memberId: '', name: t('Админ'), houseId: house.id, houseName: house.name, via: 'staff' }} canModerate back="#/chat" theme={theme} onToggleTheme={onToggleTheme} />;
        if (!(arg === 'h' && house)) {
            return (
                <AppFrame page="house" title={t('Үйлөр')} kicker={t('Админ')} theme={theme} onToggleTheme={onToggleTheme}>
                    {failed ? <p className="py-10 text-center" style={{ color: 'var(--text-muted)' }}>{t('Жыйынтыктар жүктөлгөн жок.')}</p> : data ? <AdminHouses data={data} /> : <Waiting />}
                </AppFrame>
            );
        }
    }
    if (link && arg === 'me' && !adminView) return <MyResults link={link} theme={theme} onToggleTheme={onToggleTheme} />;
    if (link && arg === 'chat' && !adminView) {
        return <HouseChat self={link} canModerate={isAdminRole(ctx.role) || (ctx.role === 'leader' && ctx.houseId === link.houseId)} theme={theme} onToggleTheme={onToggleTheme} />;
    }

    if (!link && canChoose) {
        return (
            <AppFrame page="house" title={t('Мен киммин?')} kicker={t('Менин үйүм')} theme={theme} onToggleTheme={onToggleTheme}>
                {data ? <ChooseSelf data={data} onlyHouse={ctx.role === 'leader' ? ctx.houseId ?? null : null} onChoose={choose} /> : <Waiting />}
            </AppFrame>
        );
    }

    if (!link) {
        return (
            <AppFrame page="house" title={t('Үйүм')} kicker={t('Мүчөлөр үчүн')} theme={theme} onToggleTheme={onToggleTheme}>
                {ctx.member?.status === 'checking' ? <Waiting /> : <JoinJamaat what="house" />}
            </AppFrame>
        );
    }

    const latest = series[series.length - 1];
    const prev = series[series.length - 2];
    const team = latest?.team;
    const rating = team?.submitted ? calculateHouseRating(team) : null;
    const prevRating = prev?.team?.submitted ? calculateHouseRating(prev.team) : null;
    const me = team?.members.find(m => m.id === link.memberId);
    const prevScore = (id: string) => { const x = prev?.team?.members.find(m => m.id === id); return x && !x.excused && prev?.team?.submitted ? calculateMemberScore(x) : null; };
    const people = team ? [...team.members].map(m => { const score = m.excused ? null : calculateMemberScore(m); const was = prevScore(m.id); return { m, score, delta: score !== null && was !== null ? score - was : null }; }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) : [];
    const top = Math.max(1, ...people.map(p => p.score ?? 0));
    const cardKeys = team ? (Object.keys(team.miniCard) as Array<keyof MiniCard>) : [];
    const myPlace = (() => { const i = people.findIndex(p => p.m.id === link.memberId && p.score !== null); return i >= 0 ? i + 1 : null; })();
    const trajectory = series.slice(-10).map((r, i) => ({ weekIndex: i, weekNumber: r.week.weekNumber, avg: r.team!.submitted ? calculateHouseRating(r.team!) : 0, rank: null, submitted: r.team!.submitted }));
    // The week at a glance: the house's strongest and weakest metric, who rose most, the card's weak spot.
    const counted = team ? team.members.filter(m => !m.excused) : [];
    const byMetric = METRICS.map(k => { const tg = counted.reduce((s, m) => s + (m.target[k] || 0), 0); const ac = counted.reduce((s, m) => s + (m.actual[k] || 0), 0); return { k, pct: tg > 0 ? (ac / tg) * 100 : null }; }).filter(x => x.pct !== null) as Array<{ k: keyof MetricValues; pct: number }>;
    const strong = [...byMetric].sort((a, b) => b.pct - a.pct)[0];
    const weak = [...byMetric].sort((a, b) => a.pct - b.pct)[0];
    const riser = [...people].filter(p => p.delta !== null && p.delta > 0).sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0))[0];
    const cardWeak = team ? cardKeys.map(k => ({ k, v: team.miniCard[k] })).filter(x => x.v.target > 0).sort((a, b) => a.v.actual / a.v.target - b.v.actual / b.v.target)[0] : undefined;
    const done = series.filter(r => r.team!.submitted);
    const ratings = done.map(r => calculateHouseRating(r.team!));
    const best = ratings.length ? Math.max(...ratings) : null;
    const avg = ratings.length ? ratings.reduce((s, x) => s + x, 0) / ratings.length : null;
    const podium = people.filter(p => p.score !== null).slice(0, 3);
    // Where the house stands among the houses this week, and how far the one above is.
    const standing = team?.submitted ? standingAll : null;

    return (
        <AppFrame page="house" title={link.houseName} kicker={adminView ? t('Админ') : t('Менин үйүм')} back={adminView ? '#/house' : undefined} sub={latest ? `${t('{0}-апта', latest.week.weekNumber)}${latest.week.startDate ? ` · ${formatWeekRange(latest.week.startDate, latest.week.endDate ?? null)}` : ''}` : undefined} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[52rem] mx-auto">
                {failed && <p className="py-10 text-center" style={{ color: 'var(--text-muted)' }}>{t('Жыйынтыктар жүктөлгөн жок.')}</p>}
                {!data && !failed && <Waiting />}
                {data && team && (
                    <>
                        {/* The house: its number, how it is made, and how it moved. */}
                        <section className="house-hero is-open mt-2" style={{ '--house': 'var(--gold)' } as React.CSSProperties}>
                            <div className="text-center">
                                <div className="eyebrow">{t('Үйдүн рейтинги')}</div>
                                <div className="font-display tabular leading-none mt-3 text-[4.4rem] sm:text-[5.4rem] gold-sheen">{rating === null ? '—' : fmt(rating)}</div>
                                {rating !== null && prevRating !== null && (
                                    <div className="hp-delta" data-up={rating >= prevRating || undefined}>{rating >= prevRating ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}{rating >= prevRating ? '+' : ''}{fmt(rating - prevRating)} {t('өткөн аптага караганда')}</div>
                                )}
                                {!team.submitted && <div className="text-[0.85rem] italic mt-2" style={{ color: 'var(--text-muted)' }}>{t('бул аптанын маалыматы али киргизиле элек')}</div>}
                                {standing && (
                                    <button type="button" className="hp-stand" onClick={() => go('#/jamaat')}>
                                        <i aria-hidden="true" />
                                        <span><b className="font-display tabular">{roman(standing.place)}</b><small> / {standing.of}</small></span>
                                        <em>{standing.above ? t('{0} алдыда, айырма {1}', standing.above.name, fmt(standing.gap)) : standing.lead > 0 ? t('жамаатта биринчи, {0} упай алдыда', fmt(standing.lead)) : t('жамаатта биринчи')}</em>
                                        <i aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                            {team.submitted && (
                                <div className="house-sum">
                                    <SumTerm value={fmt(calculateMemberAverage(team))} label={t('мүчөлөрдүн орточосу')} />
                                    <span className="house-sum-op">+</span>
                                    <SumTerm value={fmt(calculateMiniCardBonus(team.miniCard))} of={MINI_CARD_POINTS * 7} label={t('мини-карта')} />
                                    {team.tazalyk && <>
                                        <span className="house-sum-op">+</span>
                                        <SumTerm value={fmt(tazalykBonus(team))} of={TAZALYK_MAX} label={t('тазалык')} />
                                    </>}
                                </div>
                            )}
                            {trajectory.length > 1 && <Trajectory weeks={trajectory} current={trajectory[trajectory.length - 1].weekIndex} color="var(--gold)" />}
                            {best !== null && (
                                <div className="hp-season">
                                    <div><b className="font-display tabular">{done.length}</b><span>{t('апта')}</span></div>
                                    <div><b className="font-display tabular">{fmt(best)}</b><span>{t('эң жакшы апта')}</span></div>
                                    <div><b className="font-display tabular">{avg !== null ? fmt(avg) : '—'}</b><span>{t('орточо')}</span></div>
                                </div>
                            )}
                        </section>

                        <GoalBanner houseId={link.houseId} week={latest?.week.globalWeek ?? null} canEdit={isAdminRole(ctx.role) || (ctx.role === 'leader' && ctx.houseId === link.houseId)} />
                        {/* A member sees the house's results and their own; another
                            person's score is theirs and their captain's to see. */}
                        {/* The week at a glance. */}
                        {team.submitted && (strong || (riser && !privateView) || cardWeak) && (
                            <section className="hp-glance">
                                {strong && <div className="is-strong"><Flame className="w-4 h-4" /><small>{t('Күчтүү жагыбыз')}</small><b>{metricName(strong.k)}</b><span className="tabular">{Math.round(strong.pct)}%</span></div>}
                                {weak && weak.k !== strong?.k && <div className="is-weak"><Sprout className="w-4 h-4" /><small>{t('Өсүү керек')}</small><b>{metricName(weak.k)}</b><span className="tabular">{Math.round(weak.pct)}%</span></div>}
                                {riser && !privateView && <div className="is-rise"><TrendingUp className="w-4 h-4" /><small>{t('Эң көп өскөн')}</small><b>{riser.m.name}</b><span className="tabular">+{fmt(riser.delta ?? 0)}</span></div>}
                                {cardWeak && cardWeak.v.actual < cardWeak.v.target && <div className="is-card"><Target className="w-4 h-4" /><small>{t('Мини-картада')}</small><b>{cardName(cardWeak.k)}</b><span className="tabular">{cardWeak.v.actual}/{cardWeak.v.target}</span></div>}
                            </section>
                        )}

                        {/* Me: my photo, my number this week and my place in the house. */}
                        {!adminView && <section className="hp-me">
                            <div className="flex items-center justify-between gap-4">
                                <div className="min-w-0"><MyPhoto houseId={link.houseId} memberId={link.memberId} name={link.name} photoUrl={me?.photoUrl ?? null} onChanged={reload} /></div>
                                {myPlace && (
                                    <div className="text-right flex-shrink-0">
                                        <div className="eyebrow">{t('Үйдөгү орун')}</div>
                                        <div className="font-display text-[2rem] sm:text-[2.4rem] leading-none tabular mt-1.5 whitespace-nowrap" style={{ color: 'var(--gold)' }}>{roman(myPlace)}<span className="text-[1rem]" style={{ color: 'var(--text-muted)' }}> / {people.filter(p => p.score !== null).length}</span></div>
                                    </div>
                                )}
                            </div>
                            {link.via === 'staff' && <button onClick={() => choose(null)} className="hit mt-3 text-[0.72rem] tracking-[0.16em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }}>{t('Башка адамды тандоо')}</button>}
                            {/* My own results have their own page: the week, every metric, the season, my awards. */}
                            <button onClick={() => go('#/house/me')} className="hp-me-link">
                                <span className="flex-1 min-w-0">
                                    <span className="font-display block text-[1.2rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{t('Менин барагым')}</span>
                                    <span className="block text-[0.82rem] mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('Жаттоо, сыйлыктар, бөлүшүү')}</span>
                                </span>
                                {me && !me.excused && team?.submitted && <span className="font-display tabular text-[2rem] leading-none" style={{ color: 'var(--gold)' }}>{fmt(calculateMemberScore(me))}</span>}
                                <ChevronRight className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--gold)' }} />
                            </button>
                        </section>}


                        {privateView ? (
                        <Section eyebrow={t('Үйдүн адамдары')}>
                            <ul className="hp-people is-private">
                                {[...people].sort((a, b) => Number(b.m.id === link.memberId) - Number(a.m.id === link.memberId) || a.m.name.localeCompare(b.m.name)).map(({ m, score }) => {
                                    const mine = m.id === link.memberId;
                                    return (
                                        <li key={m.id} data-me={mine || undefined}>
                                            <Avatar name={m.name} role={m.role} photoUrl={m.photoUrl} size="sm" />
                                            <span className="flex-1 min-w-0"><span className="hp-name font-display">{m.name}{mine && <span className="eyebrow ml-2" style={{ color: 'var(--gold)' }}>{t('сиз')}</span>}</span></span>
                                            {mine && score !== null && <span className="font-display text-[1.3rem] tabular" style={{ color: 'var(--gold)' }}>{fmt(score)}</span>}
                                        </li>
                                    );
                                })}
                            </ul>
                            <p className="hp-private-note">{t('Ар бир адамдын жыйынтыгы өзүнө жана капитанына гана көрүнөт.')}</p>
                        </Section>
                        ) : (
                        <Section eyebrow={t('Үйдүн адамдары')}>
                            {podium.length === 3 && (
                                <div className="hp-podium">
                                    {[podium[1], podium[0], podium[2]].map((p, i) => (
                                        <div key={p.m.id} className="hp-step" data-place={[2, 1, 3][i]} data-me={p.m.id === link.memberId || undefined}>
                                            <Avatar name={p.m.name} role={p.m.role} photoUrl={p.m.photoUrl} size={i === 1 ? 'lg' : 'md'} />
                                            <b className="font-display">{p.m.name}</b>
                                            <span className="tabular">{fmt(p.score ?? 0)}</span>
                                            <i className="font-display">{roman([2, 1, 3][i])}</i>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <ol className="hp-people">
                                {people.map(({ m, score, delta }, i) => {
                                    const mine = m.id === link.memberId;
                                    return (
                                        <li key={m.id} data-me={mine || undefined}>
                                            <span className="hp-n font-display tabular" style={{ color: i < 3 && score !== null ? 'var(--gold)' : 'var(--text-muted)' }}>{score === null ? '·' : roman(i + 1)}</span>
                                            <Avatar name={m.name} role={m.role} photoUrl={m.photoUrl} size="sm" />
                                            <span className="flex-1 min-w-0">
                                                <span className="hp-name font-display">{m.name}{mine && <span className="eyebrow ml-2" style={{ color: 'var(--gold)' }}>{t('сиз')}</span>}</span>
                                                {score !== null && <span className="hp-bar"><i style={{ width: `${(score / top) * 100}%` }} /></span>}
                                            </span>
                                            {delta !== null && Math.abs(delta) >= 0.1 && <span className="hp-d tabular" data-up={delta > 0 || undefined}>{delta > 0 ? '▲' : '▼'} {fmt(Math.abs(delta))}</span>}
                                            <span className="font-display text-[1.3rem] tabular" style={{ color: mine ? 'var(--gold)' : 'var(--text-primary)' }}>{score === null ? <span className="text-[0.85rem] italic" style={{ color: 'var(--text-muted)' }}>{t('себептүү')}</span> : fmt(score)}</span>
                                        </li>
                                    );
                                })}
                            </ol>
                        </Section>
                        )}

                        {team.submitted && (
                            <Section eyebrow={t('Мини-карта')}>
                                <ul className="hp-card">
                                    {cardKeys.map(k => {
                                        const v = team.miniCard[k];
                                        const part = v.target > 0 ? Math.min(1, v.actual / v.target) : 0;
                                        return (
                                            <li key={k} data-done={part >= 1 || undefined}>
                                                <span className="hp-card-t">{cardName(k)}</span>
                                                <Beads actual={v.actual} target={v.target} />
                                                <span className="hp-card-n font-display tabular">{v.actual}<small>/{v.target}</small></span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </Section>
                        )}

                        {team.tazalyk && (
                            <Section eyebrow={t('Тазалык')}>
                                <div className="flex items-baseline justify-between pt-4">
                                    <span className="text-[0.95rem] italic" style={{ color: 'var(--text-secondary)' }}>{team.tazalyk.note || t('Бул аптанын баасы')}</span>
                                    <span className="font-display text-[2.2rem] tabular" style={{ color: 'var(--gold)' }}>{fmt(team.tazalyk.total)}<span className="text-[1rem]" style={{ color: 'var(--text-muted)' }}> / {TAZALYK_MAX}</span></span>
                                </div>
                            </Section>
                        )}
                        {/* One way into every conversation: the house's, the jamaat's, groups, letters. */}
                        <div className="mt-12"><ChatEntry self={link} to={adminView ? `#/house/chat/${link.houseId}` : '#/chat'} /></div>
                    </>
                )}
                {data && !team && <p className="py-10 text-center" style={{ color: 'var(--text-muted)' }}>{t('Азырынча үйүңүздүн жыйынтыгы жок.')}</p>}
            </div>
        </AppFrame>
    );
};
