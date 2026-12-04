import React, { useState } from 'react';
import { isAdminRole } from '../services/authService';
import { BookOpenCheck, KeyRound, ChevronLeft, SunMedium, ChevronRight, Sparkles, Columns2, History, Info, Lock, LogIn, Monitor, Moon, PenLine, Play, Settings2, Share2, Sun
} from 'lucide-react';
import type { AuthUser } from '../services/authService';
import type { Theme } from '../theme';
import type { InstallMode } from '../pwa';
import { Crown, Mark, Medallion } from './Ornament';
import { loadCity } from '../utils/city';
import { useNow } from '../hooks/useNow';
import { formatHijri, isRamadan, toHijri } from '../utils/hijri';
import { PRAYER_NAMES, clock, nextPrayer, prayerTimes } from '../utils/prayer';
import { CountUp, HornBand, SkyLayer, Sparks, StarField } from './motion';
import { skyAt } from '../utils/sky';
import { t } from '../i18n';
import { LangSwitch } from './LangSwitch';
import { AppContext } from '../app/context';
import { AccountMark, AccountSheet, type MenuTools } from '../app/AccountSheet';

interface AppHeaderProps {
    authUser: AuthUser | null;
    houseName: string | null;
    theme: Theme;
    onToggleTheme: () => void;
    /** Big-screen mode (meetings, projector). */
    screen: boolean;
    onToggleScreen: () => void;
    onLogin: () => void;
    onLogout: () => void;
    onDataEntry: () => void;
    onFormula: () => void;
    onAdmin: () => void;
    onHistory: () => void;
    onTazalyk: () => void;
    /** Жаттоо (only once supabase/jattoo-2026-11.sql has run). */
    onJattoo?: () => void;
    /** Members' Google sign-in addresses. */
    onAccounts?: () => void;
    onShare: () => void;
    onPrayer: () => void;
    onCompare: () => void;
    installMode: InstallMode;
    onInstall: () => void;
    /** Week switcher; omitted on season-wide views. */
    week?: { number: number; date: string; locked: boolean; canPrev: boolean; canNext: boolean; onPrev: () => void; onNext: () => void; isLatest: boolean; index?: number; options?: string[]; onPick?: (i: number) => void };
    /** The big centered statement: who leads and by how much. */
    monument?: { kicker: string; title: string; value: string; sub: string; lead?: string; complete?: boolean; race?: Array<{ name: string; avg: number; own: boolean; lead: boolean }> };
    /** Opens the week's story (shown under the hero number). */
    onStory?: () => void;
    seasonLabel?: string;
    /** The small line above a tab's title (default: the season's name). */
    kicker?: string;
    /** Name of the season on screen. */
    seasonName?: string;
    /** Season picker, shown when there is more than one season. */
    season?: { options: Array<{ id: number; name: string }>; selectedId: number; onChange: (id: number) => void };
}




const IconButton: React.FC<{ label: string; onClick: () => void; children: React.ReactNode; expanded?: boolean }> = ({ label, onClick, children, expanded }) => (
    <button onClick={onClick} aria-label={label} title={label} aria-expanded={expanded} className="w-10 h-10 inline-flex items-center justify-center transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-secondary)' }}>
        {children}
    </button>
);

/** The week's race at a glance: every house that entered as a diamond on
 *  one engraved scale, by its rating; the leader in gold, one's own ringed. */
const RaceScale: React.FC<{ race: Array<{ name: string; avg: number; own: boolean; lead: boolean }> }> = ({ race }) => {
    const lo = Math.min(...race.map(r => r.avg)), hi = Math.max(...race.map(r => r.avg));
    const span = Math.max(1, hi - lo);
    const at = (v: number) => 6 + ((v - lo) / span) * 88;
    const sorted = [...race].sort((a, b) => a.avg - b.avg);
    return (
        <div className="race-scale animate-view-in" style={{ animationDelay: '1100ms' }} aria-label={sorted.map(r => `${r.name} ${fmtScale(r.avg)}`).reverse().join(', ')}>
            <div className="race-line">
                {sorted.map((r, i) => (
                    <span key={r.name} className="race-pin" data-lead={r.lead || undefined} data-own={r.own || undefined} data-up={i % 2 === 1 || undefined} style={{ left: `${at(r.avg)}%` }}>
                        <i />
                        <small>{r.name}</small>
                    </span>
                ))}
            </div>
            <div className="race-ends tabular"><span>{fmtScale(lo)}</span><span>{fmtScale(hi)}</span></div>
        </div>
    );
};
const fmtScale = (v: number) => (Math.round(v * 10) / 10).toString();

export const AppHeader: React.FC<AppHeaderProps> = ({
    authUser, houseName, theme, onToggleTheme, screen, onToggleScreen, onLogin, onLogout, onDataEntry, onFormula, onAdmin, onHistory, onTazalyk, onJattoo, onAccounts, onShare, onPrayer, onCompare,
    installMode, onInstall, week, monument, onStory, seasonLabel, kicker, seasonName, season
}) => {
    const isAdmin = isAdminRole(authUser?.role);
    // The Imam sees everything and enters nothing: no forms, no account tools.
    const canWrite = !!authUser;
    const who = isAdmin ? t('Админ') : houseName ? t('{0} үйүнүн капитаны', houseName) : t('Капитан');
    const ThemeIcon = theme === 'dark' ? Sun : Moon;
    const now = useNow();
    const city = loadCity();
    const hijri = toHijri(now);
    const ramadan = isRamadan(hijri);
    const next = nextPrayer(city, now);
    const sky = skyAt(city, now);
    const todayTimes = prayerTimes(city, now);

    // The same menu as everywhere else (the drawer), with this side's tools as one group.
    const [menu, setMenu] = useState(false);
    // The results side's tools, in the menu as their own groups at the top:
    // what this account does (enter, rate, plans, access, the panel), then
    // what anyone can look at here.
    const work = canWrite ? [
        { key: 'entry', icon: PenLine, label: t('Маалымат кошуу'), sub: t('Аптанын сандарын киргизүү'), onClick: onDataEntry },
        { key: 'tazalyk', icon: Sparkles, label: t('Тазалык'), sub: t('Үйлөрдүн тазалык баасы'), onClick: onTazalyk },
        ...(onJattoo ? [{ key: 'jattoo', icon: BookOpenCheck, label: t('Пландар'), sub: t('Ай чакырыгы, жаттоо, окуу; угуп берүү'), onClick: onJattoo }] : []),
        ...(onAccounts ? [{ key: 'accounts', icon: KeyRound, label: t('Мүчөлөрдүн кирүүсү'), sub: t('Email даректери, ким кирди'), onClick: onAccounts }] : []),
        ...(isAdmin ? [{ key: 'admin', icon: Settings2, label: t('Админ панели'), sub: t('Апталар, сезон, курам, пландар'), onClick: onAdmin }] : []),
        { key: 'history', icon: History, label: t('Өзгөртүүлөр тарыхы'), sub: t('Ким эмнени качан өзгөрттү'), onClick: onHistory }
    ] : [];
    const look = [
        { key: 'compare', icon: Columns2, label: t('Салыштыруу'), sub: t('Үйлөрдү же адамдарды катар коюу'), onClick: onCompare },
        { key: 'share', icon: Share2, label: t('Жыйынтыкты бөлүшүү'), sub: t('WhatsApp, Telegram үчүн сүрөт'), onClick: onShare },
        { key: 'formula', icon: Info, label: t('Упай формуласы'), sub: t('Упай кантип эсептелет'), onClick: onFormula },
        { key: 'screen', icon: Monitor, label: screen ? t('Чоң экран: өчүрүү') : t('Чоң экран (жыйын үчүн)'), sub: t('Проектор жана телевизор үчүн'), onClick: onToggleScreen },
        ...(!authUser ? [{ key: 'login', icon: LogIn, label: t('Кирүү'), sub: t('Жеке аккаунт же жамаат'), onClick: onLogin }] : [])
    ];
    const tools: MenuTools = {
        title: t('Жыйынтыктар'),
        items: [...work, ...look],
        groups: [
            // What a captain does every week, apart from what is only now and then.
            { title: t('Ар жума'), items: work.filter(w => w.key === 'entry' || w.key === 'jattoo') },
            { title: t('Керек болгондо'), items: work.filter(w => w.key !== 'entry' && w.key !== 'jattoo') },
            { title: t('Жыйынтыктар'), items: look }
        ]
    };
    void onLogout; void onInstall; void installMode; void onPrayer; void who;

    return (
        <header className="hero page-gutter" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
            <SkyLayer phase={sky.phase} body={monument ? sky.body : undefined} progress={sky.progress} />
            {monument && <StarField />}
            <div className="app-container">
                {/* Wordmark bar */}
                <div className="flex items-center gap-3 h-16">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0" style={{ color: 'var(--gold)' }}>
                        <Mark size={40} solid className="flex-shrink-0" />
                        <span className="font-display text-[1.45rem] leading-none tracking-[0.02em] max-[400px]:hidden truncate">tdJamaat</span>
                    </div>
                    <div className="flex items-center">
                        <a href="#/today" className="mr-1 px-2.5 h-10 inline-flex items-center gap-1.5 text-[0.7rem] tracking-[0.2em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-secondary)' }}>
                            <SunMedium className="w-4 h-4 hidden min-[400px]:inline" strokeWidth={1.5} /><span>{t('Күнүм')}</span>
                        </a>
                        {authUser && (
                            // The wrapper does the hiding: .btn sets display itself and would override Tailwind's `hidden`.
                            <span className="hidden sm:inline-flex mr-1">
                                <button onClick={onDataEntry} className="bar-act">
                                    <PenLine className="w-3.5 h-3.5" strokeWidth={1.5} />{t('Маалымат кошуу')}
                                </button>
                            </span>
                        )}
                        {!authUser && (
                            <button onClick={onLogin} className="hidden sm:inline-flex mr-1 px-3 h-10 items-center text-[0.7rem] tracking-[0.22em] uppercase transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-secondary)' }}>
                                
                                {t('Кирүү')}
                            </button>
                        )}
                        {/* Language: each option is named in its own language, so it is never translated. */}
                        <span className="bar-tools">
                            <LangSwitch className="h-10 w-10 inline-flex items-center justify-center transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-secondary)' }} />
                            <i aria-hidden="true" />
                            <IconButton label={theme === 'dark' ? t('Жарык тема') : t('Караңгы тема')} onClick={onToggleTheme}><ThemeIcon className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} /></IconButton>
                            <i aria-hidden="true" />
                        </span>
                        <AppContext.Provider value={{ signedIn: !!authUser, role: authUser?.role, houseId: authUser?.houseId ?? null, houseName: houseName ?? null }}>
                            <AccountMark onClick={() => setMenu(true)} />
                            {menu && <AccountSheet onClose={() => setMenu(false)} tools={tools} />}
                        </AppContext.Provider>
                    </div>
                </div>

                {/* Monument */}
                {/* The full monument only on the overview; the other sections get a
                    compact version so their content starts on the first screen. */}
                <div className={`monument relative flex flex-col items-center text-center ${monument ? 'pt-6 sm:pt-10 pb-10 sm:pb-14' : 'is-compact pt-1 sm:pt-4 pb-6 sm:pb-9'}`}>
                    {/* The шырдак medallion turning slowly behind the week's number, as on the sign-in page. */}
                    <span className="page-medallion" aria-hidden="true"><Medallion size={monument ? 560 : 420} className="spin-slow" /></span>
                    {ramadan && (
                        <div className="flex flex-col items-center mb-2 animate-fade-in" aria-label={t('Рамазан')}>
                            <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><defs><mask id="ramadan-m"><rect width="40" height="40" fill="#fff" /><circle cx="25" cy="16" r="12" fill="#000" /></mask></defs><circle cx="20" cy="20" r="14" fill="var(--gold)" mask="url(#ramadan-m)" /></svg>
                            <div className="eyebrow mt-1" style={{ color: 'var(--gold)' }}>{t('Рамазан мубарак')}</div>
                        </div>
                    )}
                    <Crown className={`draw-in h-auto ${monument ? 'w-[min(19rem,78%)]' : 'w-[min(10rem,46%)] sm:w-[min(13rem,50%)]'}`} style={{ color: 'var(--gold)' }} />

                    {season && (
                        <label className="relative mt-3 inline-flex items-center gap-2 eyebrow cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                            
                            {t('Сезон')}
                            <select
                                value={season.selectedId}
                                onChange={e => season.onChange(Number(e.target.value))}
                                aria-label={t('Сезонду тандоо')}
                                className="appearance-none bg-transparent pr-4 outline-none cursor-pointer"
                                style={{ color: 'var(--gold)', letterSpacing: 'inherit', textTransform: 'inherit', font: 'inherit' }}
                            >
                                {season.options.map(o => <option key={o.id} value={o.id} style={{ color: '#141413' }}>{o.name}</option>)}
                            </select>
                            <ChevronRight className="w-3 h-3 rotate-90 absolute right-0 pointer-events-none" style={{ color: 'var(--gold)' }} />
                        </label>
                    )}

                    {week ? (
                        <div className="flex items-center gap-4 mt-3">
                            <button onClick={week.onPrev} disabled={!week.canPrev} aria-label={t('Мурунку апта')} className="w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors disabled:opacity-20 hover:text-[var(--gold)]" style={{ border: '1px solid var(--border-strong)', color: 'var(--text-secondary)' }}>
                                <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                            <div className="relative eyebrow inline-flex items-center gap-2 whitespace-nowrap max-[420px]:tracking-[0.1em] max-[420px]:text-[0.62rem]" style={{ color: 'var(--gold)' }} aria-live="polite">
                                {monument?.kicker ?? t('{0}-апта', week.number)}
                                {week.locked && <Lock className="w-3 h-3" aria-label={t('кулпуланган')} />}
                                {week.options && week.onPick && week.options.length > 1 && (
                                    <>
                                        <ChevronRight className="w-3 h-3 rotate-90 opacity-70" aria-hidden="true" />
                                        {/* The whole label opens the list of weeks (a native list: easy on a phone). */}
                                        <select value={week.index} onChange={e => week.onPick!(Number(e.target.value))} aria-label={t('Аптаны тандоо')} className="absolute inset-0 w-full opacity-0 cursor-pointer">
                                            {week.options.map((o, i) => <option key={i} value={i}>{o}</option>)}
                                        </select>
                                    </>
                                )}
                            </div>
                            <button onClick={week.onNext} disabled={!week.canNext} aria-label={t('Кийинки апта')} className="w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors disabled:opacity-20 hover:text-[var(--gold)]" style={{ border: '1px solid var(--border-strong)', color: 'var(--text-secondary)' }}>
                                <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                        </div>
                    ) : (
                        !season && <div className="eyebrow mt-3" style={{ color: 'var(--gold)' }}>{kicker ?? t('Сезон {0}', seasonName ?? '')}</div>
                    )}

                    {monument ? (
                        <>
                            <h1 key={`t-${monument.title}`} className="font-display leading-none mt-5 text-[2.4rem] sm:text-[3.2rem] lg:text-[3.6rem] animate-view-in" style={{ color: 'var(--text-primary)' }}>{monument.title}</h1>
                            {/* The week's number: counts up, light sweeps across it, a soft glow behind. */}
                            <div className="relative mt-2">
                                <span className="hero-glow" aria-hidden="true" />
                                {monument.complete && <Sparks key={`sparks-${week?.number}`} />}
                                <div className="font-display tabular leading-[0.9] text-[5.2rem] sm:text-[7.5rem] lg:text-[9rem] gold-sheen" aria-label={monument.value}>
                                    {Number.isFinite(Number(monument.value)) ? <CountUp value={Number(monument.value)} duration={1600} /> : monument.value}
                                </div>
                            </div>
                            {monument.lead && <p className="mt-3 text-[1rem] animate-view-in" style={{ color: 'var(--gold)', animationDelay: '900ms' }}>{monument.lead}</p>}
                            <p className="mt-2 text-[0.9rem] tracking-[0.04em]" style={{ color: 'var(--text-muted)' }}>{monument.sub}</p>
                            {monument.race && monument.race.length > 1 && <RaceScale race={monument.race} />}
                            {onStory && (
                                <button onClick={onStory} className="story-cta mt-5 inline-flex items-center gap-2.5 px-5 h-10 rounded-full text-[0.72rem] tracking-[0.2em] uppercase transition-colors">
                                    <Play className="w-3 h-3" fill="currentColor" />{t('Аптанын жыйынтыгы')}
                                </button>
                            )}
                        </>
                    ) : (
                        <h1 className="font-display leading-none mt-3 sm:mt-4 text-[2.2rem] sm:text-[3rem] lg:text-[3.4rem]" style={{ color: 'var(--text-primary)' }}>
                            {seasonLabel ?? (week ? t('{0}-апта', week.number) : '')}
                        </h1>
                    )}
                    {week?.date && !monument && <p className="mt-3 text-[0.9rem]" style={{ color: 'var(--text-muted)' }}>{week.date.replace(' -- ', ' — ')}</p>}
                    <button onClick={onPrayer} className={`hit ${monument ? 'mt-5' : 'mt-3'} inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[0.82rem] transition-colors hover:text-[var(--gold)]`} style={{ color: 'var(--text-muted)' }}>
                        {hijri && <span className="italic">{formatHijri(hijri)}</span>}
                        {hijri && <span aria-hidden="true" style={{ color: 'var(--gold-dim)' }}>·</span>}
                        <span>{ramadan ? t('Ифтар') : PRAYER_NAMES[next.key]} <span className="tabular" style={{ color: 'var(--gold)' }}>{clock(ramadan ? todayTimes.maghrib : next.at, city.tz)}</span></span>
                    </button>
                </div>
                {/* A border of ram's horns closes the header, like the edge of a шырдак. */}
                <HornBand className={monument ? '-mt-4 mb-1' : 'mb-1'} />
            </div>
        </header>
    );
};
