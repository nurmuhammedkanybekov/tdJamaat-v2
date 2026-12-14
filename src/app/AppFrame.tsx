// The frame of the everyday pages (Бүгүн, Куран, Тасбихат, Зикир): the same
// wordmark, crown and border of ram's horns as the results, the page's name
// under them, and the sections as text tabs (wide screen) or a bar within
// thumb reach (phone). The last section is the results themselves.
import React, { useContext, useState } from 'react';
import { Backdrop } from '../components/Backdrop';
import type { Sky } from '../components/Backdrop';
import { ArrowLeft, BookOpen, CircleDot, Moon, ScrollText, Sun, SunMedium, Trophy, UserRound, Home as HomeIcon, CalendarDays, NotebookPen } from 'lucide-react';
import { Crown, Mark, Medallion } from '../components/Ornament';
import { DayField, HornBand, SkyLayer, StarField } from '../components/motion';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import { skyAt } from '../utils/sky';
import { t } from '../i18n';
import { LangSwitch } from '../components/LangSwitch';
import type { Theme } from '../theme';
import type { AppPage } from './route';
import { go } from './route';
import { AppContext } from './context';
import { useSelf, useUnread } from './self';
import { AccountMark, AccountSheet } from './AccountSheet';

const SECTIONS: Array<{ page: AppPage | 'results'; label: () => string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = [
    { page: 'today', label: () => t('Күнүм'), icon: SunMedium },
    { page: 'quran', label: () => t('Куран'), icon: BookOpen },
    { page: 'tasbihat', label: () => t('Тасбихат'), icon: ScrollText },
    { page: 'zikr', label: () => t('Зикир'), icon: CircleDot },
    { page: 'calendar', label: () => t('Календарь'), icon: CalendarDays }
];
/** The days, the fasts and the notes are one family: the bottom bar's
 *  calendar stays lit on each, and each shows the three as tabs. */
const PLANNER: Array<{ page: AppPage; label: () => string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = [
    { page: 'calendar', label: () => t('Календарь'), icon: CalendarDays },
    { page: 'orozo', label: () => t('Орозо'), icon: Moon },
    { page: 'notes', label: () => t('Жазмалар'), icon: NotebookPen }
];
const inPlanner = (p: AppPage | 'results') => p === 'calendar' || p === 'orozo' || p === 'notes';
/** The five places of the bottom bar; every other page shows a way back. */
const TAB_PAGES = new Set<AppPage | 'results'>(SECTIONS.map(s => s.page));

const quiet = 'transition-colors hover:text-[var(--gold)]';

/** Each part of the app under its own sky; the pages of work stay plain. */
const SKY_OF: Partial<Record<AppPage, Sky>> = { quran: 'nur', dua: 'nur', zikr: 'night', calendar: 'moon', orozo: 'moon', challenges: 'dawn', namaz: 'night', qibla: 'night', house: 'hearth', jamaat: 'hearth', news: 'hearth', chat: 'hearth' };

export const AppFrame: React.FC<{
    page: AppPage;
    /** The page's name. */
    title: string;
    /** The small gold line above it. */
    kicker?: string;
    /** A line under the title. */
    sub?: React.ReactNode;
    /** A reading page: a slim bar with a way back, no crown — the text starts at once. */
    back?: string;
    theme: Theme;
    onToggleTheme: () => void;
    /** Leave room at the bottom for the page's own bar (reader controls). */
    ownBar?: boolean;
    /** A reading page with its own frame (the Quran): no header, no section bar. */
    bare?: boolean;
    /** A full hero in place of the page's name (the first page): the sun or moon is drawn on the sky. */
    hero?: React.ReactNode;
    /** The sky behind the page (by its part of the app unless given). */
    backdrop?: Sky;
    children: React.ReactNode;
}> = ({ page, title, kicker, sub, back, theme, onToggleTheme, ownBar, bare, hero, backdrop, children }) => {
    const { signedIn, member } = useContext(AppContext);
    const now = useNow(60_000);
    const sky = skyAt(loadCity(), now);
    const { self } = useSelf();
    const [account, setAccount] = useState(false);
    const unread = useUnread(self);
    const linked = member?.status === 'linked' ? member.link : null;
    const someone = !!linked || member?.status === 'unlinked';
    // The last section follows who is here: the results (captain, admin), the
    // member's own house, a personal account, or the way in.
    // The bottom bar is the same five for everyone; on a wide screen the
    // jamaat's own place follows (the results for the staff, the house for a member).
    const sections = SECTIONS;
    const wideExtra = signedIn ? { page: 'results' as const, label: () => t('Жыйынтык'), icon: Trophy }
        : linked ? { page: 'house' as const, label: () => t('Үйүм'), icon: HomeIcon } : null;
    const wideSections = wideExtra ? [...SECTIONS, wideExtra] : SECTIONS;
    const goBack = () => { if (window.history.length > 1) window.history.back(); else go('#/today'); };
    void someone;
    const ThemeIcon = theme === 'dark' ? Sun : Moon;
    const open = (p: AppPage | 'results') => go(p === 'results' ? '#/overview' : `#/${p}`);
    return (
        <div className="ins-page min-h-[100dvh] flex flex-col" style={{ backgroundColor: 'var(--page-plane)', color: 'var(--text-primary)' }}>
            {/* On a wide screen the margins are not left bare: two medallions turn slowly on the edges. */}
            <Backdrop sky={backdrop ?? (hero ? (sky.phase === 'night' || sky.phase === 'dawn' || sky.phase === 'sunset' ? 'cosmos' : 'none') : SKY_OF[page] ?? 'none')} reading={ownBar} />
            <span className="ins-orn is-left" aria-hidden="true"><Medallion size={560} /></span>
            <span className="ins-orn is-right" aria-hidden="true"><Medallion size={560} /></span>
            {!bare && <>
            <header className={`hero page-gutter ${hero ? 'app-hero' : ''}`} style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
                {/* The same sky as the results: tinted by the hour, stars at night. */}
                <SkyLayer phase={sky.phase} body={hero ? sky.body : undefined} progress={sky.progress} />
                {hero ? (sky.phase === 'night' || sky.phase === 'sunset' || sky.phase === 'dawn') && <StarField count={sky.phase === 'night' ? 240 : 80} rich={sky.phase === 'night'} even /> : <StarField count={60} />}
                {hero && sky.phase !== 'night' && <DayField />}
                <div className="app-container">
                    <div className="flex items-center gap-2 h-16">
                        {back === undefined && !TAB_PAGES.has(page) && (
                            <button onClick={goBack} aria-label={t('Артка')} className={`md:hidden w-10 h-10 -ml-2 inline-flex items-center justify-center ${quiet}`} style={{ color: 'var(--text-secondary)' }}>
                                <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
                            </button>
                        )}
                        {back !== undefined && (
                            <button onClick={() => go(back)} aria-label={t('Артка')} className={`w-10 h-10 -ml-2 inline-flex items-center justify-center ${quiet}`} style={{ color: 'var(--text-secondary)' }}>
                                <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
                            </button>
                        )}
                        <button onClick={() => go('#/today')} aria-label="tdJamaat" className={`${back !== undefined ? 'hidden sm:flex' : 'flex'} items-center gap-2.5 min-w-0`} style={{ color: 'var(--gold)' }}>
                            <Mark size={40} solid className="flex-shrink-0" />
                            <span className={`font-display text-[1.45rem] leading-none tracking-[0.02em] ${back === undefined && !TAB_PAGES.has(page) ? 'max-[440px]:hidden' : ''}`}>tdJamaat</span>
                        </button>
                        {back !== undefined && <h1 className="sm:hidden flex-1 min-w-0 truncate font-display text-[1.12rem] min-[400px]:text-[1.3rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{title}</h1>}
                        <span className={back !== undefined ? 'hidden sm:block flex-1' : 'flex-1'} />
                        {/* Who is here: the results for a captain or the admin; a member's
                            own initial; otherwise the way in. */}
                        {signedIn ? (
                            <span className="hidden md:inline-flex mr-1">
                                <button onClick={() => open('results')} className="bar-act"><Trophy className="w-3.5 h-3.5" strokeWidth={1.5} />{t('Жыйынтыктар')}</button>
                            </span>
                        ) : !someone && (
                            <button onClick={() => go('#/overview')} className="signin-pill">
                                <UserRound className="w-4 h-4" strokeWidth={1.5} /><span>{t('Кирүү')}</span>
                            </button>
                        )}
                        {/* Language | theme | menu, split by the same fine line. */}
                        <span className="bar-tools">
                            <LangSwitch className={`h-10 w-10 inline-flex items-center justify-center ${quiet}`} style={{ color: 'var(--text-secondary)' }} />
                            <i aria-hidden="true" />
                            <button onClick={onToggleTheme} aria-label={theme === 'dark' ? t('Жарык тема') : t('Караңгы тема')} title={theme === 'dark' ? t('Жарык тема') : t('Караңгы тема')} className={`w-10 h-10 inline-flex items-center justify-center ${quiet}`} style={{ color: 'var(--text-secondary)' }}>
                                <ThemeIcon className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                            <i aria-hidden="true" />
                        </span>
                        {/* The menu: three lines and the person's face. Every page, named plainly. */}
                        <AccountMark onClick={() => setAccount(true)} />
                    </div>
                    {back === undefined && hero}
                    {back === undefined && !hero && (
                        // An inner page: its name, compact on a phone (the content
                        // starts on the first screen); ceremonial but measured on a wide one.
                        <div className="page-title">
                            <span className="page-medallion hidden sm:block" aria-hidden="true"><Medallion size={360} className="spin-slow" /></span>
                            <Crown className="page-crown draw-in" style={{ color: 'var(--gold)' }} />
                            {kicker && <div className="eyebrow page-kicker" style={{ color: 'var(--gold)' }}>{kicker}</div>}
                            <h1 className="font-display page-h1" style={{ color: 'var(--text-primary)' }}>{title}</h1>
                            {sub && <div className="page-sub" style={{ color: 'var(--text-muted)' }}>{sub}</div>}
                        </div>
                    )}
                    {back === undefined && <HornBand className="mb-1" />}
                </div>
            </header>

            {/* Wide screen: the sections as letterspaced text tabs. */}
            <nav className="app-deskbar hidden md:block sticky top-0 z-30 page-gutter" aria-label={t('Бөлүмдөр')} style={{ backgroundColor: 'color-mix(in oklab, var(--page-plane) 90%, transparent)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
                <div className="app-container flex justify-center gap-2 lg:gap-6">
                    {wideSections.map(s => {
                        const active = s.page === page || (s.page === 'calendar' && inPlanner(page));
                        return (
                            <button key={s.page} data-section={s.page} onClick={() => open(s.page)} aria-current={active ? 'page' : undefined} className="relative whitespace-nowrap px-3 py-4 text-[0.68rem] tracking-[0.26em] uppercase transition-colors hover:text-[var(--text-primary)]" style={{ color: active ? 'var(--gold)' : 'var(--text-muted)' }}>
                                {s.label()}
                                {active && <span aria-hidden="true" className="absolute left-3 right-3 bottom-[-1px] h-[2px]" style={{ backgroundColor: 'var(--gold)' }} />}
                            </button>
                        );
                    })}
                </div>
            </nav>

            </>}
            {inPlanner(page) && back === undefined && (
                <nav className="fam-tabs page-gutter" aria-label={t('Пландоо')}>
                    {PLANNER.map(x => (
                        <button key={x.page} type="button" onClick={() => go(`#/${x.page}`)} aria-current={x.page === page ? 'page' : undefined} data-on={x.page === page || undefined}>
                            <x.icon className="w-4 h-4" strokeWidth={1.5} /><span>{x.label()}</span>
                        </button>
                    ))}
                </nav>
            )}
            <main className="page-gutter flex-1 w-full" style={{ paddingBottom: bare ? 0 : ownBar ? '9rem' : 'calc(4.6rem + env(safe-area-inset-bottom))' }}>
                <div className="app-container">{children}</div>
            </main>

            {/* Phone: the same sections in a bar at the bottom. */}
            {!ownBar && !bare && (
                <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40" aria-label={t('Бөлүмдөр')} style={{ backgroundColor: 'color-mix(in oklab, var(--page-plane) 94%, transparent)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderTop: '1px solid var(--border)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
                    <div className="grid" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
                        {sections.map(({ page: p, label, icon: Icon }) => {
                            const active = p === page || (p === 'calendar' && inPlanner(page));
                            return (
                                <button key={p} data-section={p} onClick={() => open(p)} aria-current={active ? 'page' : undefined} className="relative flex flex-col items-center justify-center gap-1.5 pt-3 pb-2.5 min-h-[3.6rem] transition-[color,transform] duration-200 active:scale-[0.94]" style={{ color: active ? 'var(--gold)' : 'var(--text-muted)' }}>
                                    {active && <span aria-hidden="true" className="absolute top-[-1px] left-1/2 -translate-x-1/2 h-px w-8" style={{ backgroundColor: 'var(--gold)', boxShadow: '0 0 10px var(--gold)' }} />}
                                    <span className="relative"><Icon className="w-[1.2rem] h-[1.2rem]" strokeWidth={1.3} />{p === 'house' && unread > 0 && <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--gold)', boxShadow: '0 0 0 2px var(--page-plane)' }} aria-label={t('{0} жаңы билдирүү', unread)} />}</span>
                                    <span className="text-[0.54rem] min-[360px]:text-[0.58rem] tracking-[0.02em] min-[360px]:tracking-[0.08em] min-[400px]:tracking-[0.14em] uppercase leading-none max-w-full truncate">{label()}</span>
                                </button>
                            );
                        })}
                    </div>
                </nav>
            )}
            {account && <AccountSheet onClose={() => setAccount(false)} />}
        </div>
    );
};

/** A section of an everyday page: a gold eyebrow after a small diamond, and an
 *  engraved hairline (gold fading to grey, an open diamond at its end); nothing boxed. */
export const Section: React.FC<{ eyebrow: string; action?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ eyebrow, action, children, className = '' }) => (
    <section className={`pt-8 ${className}`}>
        <div className="app-sec-h flex items-baseline justify-between gap-3 pb-3">
            <h2 className="eyebrow" style={{ color: 'var(--gold)' }}>{eyebrow}</h2>
            {action}
        </div>
        {children}
    </section>
);

export const Problem: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
    <div className="text-center py-16">
        <p style={{ color: 'var(--text-secondary)' }}>{t('Жүктөлгөн жок. Интернетти текшериңиз.')}</p>
        <button className="btn btn-ghost mt-4" onClick={onRetry}>{t('Кайра аракет кылуу')}</button>
    </div>
);

export const Waiting: React.FC = () => <div className="py-20 flex justify-center" aria-busy="true"><div className="skeleton h-1 w-24" /></div>;
