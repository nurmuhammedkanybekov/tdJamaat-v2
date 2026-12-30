import React, { useContext, useState } from 'react';
import { Backdrop } from '../components/Backdrop';
import type { Sky } from '../components/Backdrop';
import { ArrowLeft, BookOpen, CalendarCheck2, CircleDot, Clock3, HandHeart, History, Moon, Shield, ScrollText, Sun, SunMedium, Trophy, UserRound, Home as HomeIcon, CalendarDays, NotebookPen } from 'lucide-react';
import { PrayerIcon } from '../components/PrayerIcon';
import { Crown, Mark, Medallion } from '../components/Ornament';
import { DayField, HornBand, SkyLayer, StarField } from '../components/motion';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import { skyAt } from '../utils/sky';
import { t } from '../i18n';
import { LangSwitch } from '../components/LangSwitch';
import type { Theme } from '../theme';
import type { AppPage } from './route';
import { go, goBack } from './route';
import { AppContext } from './context';
import { AccountMark, AccountSheet } from './AccountSheet';

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number }>;
const SECTIONS: Array<{ page: AppPage | 'results'; to?: string; label: () => string; icon: Icon }> = [
    { page: 'today', label: () => t('Күнүм'), icon: SunMedium },
    { page: 'salah', label: () => t('Намаз'), icon: PrayerIcon },
    { page: 'quran', label: () => t('Куран'), icon: BookOpen },
    { page: 'zikr', to: '#/tasbihat', label: () => t('Зикир'), icon: CircleDot },
    { page: 'calendar', label: () => t('Календарь'), icon: CalendarDays }
];
/** What lives under a section. Its pages stand side by side at the top, and the section stays lit on all of them. */
const FAMILY: Partial<Record<AppPage, Array<{ key: string; label: () => string; icon: Icon }>>> = {
    salah: [
        { key: 'salah', label: () => t('Күндөр'), icon: CalendarCheck2 },
        { key: 'kaza', label: () => t('Казалар'), icon: History },
        { key: 'namaz', label: () => t('Убакыттар'), icon: Clock3 }
    ],
    zikr: [
        { key: 'tasbihat', label: () => t('Тасбихат'), icon: ScrollText },
        { key: 'zikr', label: () => t('Санагыч'), icon: CircleDot },
        { key: 'zikr/cevsen', label: () => t('Жевшен'), icon: Shield },
        { key: 'dua', label: () => t('Дубалар'), icon: HandHeart }
    ],
    calendar: [
        { key: 'calendar', label: () => t('Календарь'), icon: CalendarDays },
        { key: 'orozo', label: () => t('Орозо'), icon: Moon },
        { key: 'notes', label: () => t('Жазмалар'), icon: NotebookPen }
    ]
};
/** The Qibla is reached from the times, so it lights the same place. */
const HOME_OF: Record<string, AppPage> = Object.fromEntries([['qibla', 'salah' as AppPage], ...Object.entries(FAMILY).flatMap(([home, list]) => list!.map(x => [x.key, home as AppPage]))]);
const TAB_PAGES = new Set<string>([...SECTIONS.map(s => s.page), ...Object.keys(HOME_OF)]);

const quiet = 'transition-colors hover:text-[var(--gold)]';

const SKY_OF: Partial<Record<AppPage, Sky>> = { quran: 'nur', dua: 'nur', zikr: 'night', calendar: 'moon', orozo: 'moon', kaza: 'night', salah: 'night', challenges: 'dawn', namaz: 'night', qibla: 'night', house: 'hearth', jamaat: 'hearth', news: 'hearth' };

export const AppFrame: React.FC<{
    page: AppPage;
    title: string;
    kicker?: string;
    sub?: React.ReactNode;
    back?: string;
    /** The page's place in its family, when it is not simply its own name. */
    place?: string;
    theme: Theme;
    onToggleTheme: () => void;
    ownBar?: boolean;
    bare?: boolean;
    hero?: React.ReactNode;
    backdrop?: Sky;
    children: React.ReactNode;
}> = ({ page, title, kicker, sub, back, place = page, theme, onToggleTheme, ownBar, bare, hero, backdrop, children }) => {
    const { signedIn, member } = useContext(AppContext);
    const now = useNow(60_000);
    const sky = skyAt(loadCity(), now);
    const [account, setAccount] = useState(false);
    const linked = member?.status === 'linked' ? member.link : null;
    const someone = !!linked || member?.status === 'unlinked';
    const sections = SECTIONS, home = HOME_OF[page] ?? page, family = back === undefined ? FAMILY[home as AppPage] : undefined;
    const wideExtra = signedIn ? { page: 'results' as const, label: () => t('Жыйынтык'), icon: Trophy }
        : linked ? { page: 'house' as const, label: () => t('Үйүм'), icon: HomeIcon } : null;
    const wideSections: typeof SECTIONS = wideExtra ? [...SECTIONS, wideExtra] : SECTIONS;
    void someone;
    const ThemeIcon = theme === 'dark' ? Sun : Moon;
    const open = (p: AppPage | 'results') => go(p === 'results' ? '#/overview' : `#/${p}`);
    return (
        <div className="ins-page min-h-[100dvh] flex flex-col" style={{ backgroundColor: 'var(--page-plane)', color: 'var(--text-primary)' }}>
            <Backdrop sky={backdrop ?? (hero ? (sky.phase === 'night' || sky.phase === 'dawn' || sky.phase === 'sunset' ? 'cosmos' : 'none') : SKY_OF[page] ?? 'none')} reading={ownBar} />
            <span className="ins-orn is-left" aria-hidden="true"><Medallion size={560} /></span>
            <span className="ins-orn is-right" aria-hidden="true"><Medallion size={560} /></span>
            {!bare && <>
            <header className={`hero page-gutter ${hero ? 'app-hero' : ''}`} style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
                <SkyLayer phase={sky.phase} body={hero ? sky.body : undefined} progress={sky.progress} />
                {hero ? (sky.phase === 'night' || sky.phase === 'sunset' || sky.phase === 'dawn') && <StarField count={sky.phase === 'night' ? 240 : 80} rich={sky.phase === 'night'} even /> : <StarField count={60} />}
                {hero && sky.phase !== 'night' && <DayField />}
                <div className="app-container">
                    <div className="flex items-center gap-2 h-16">
                        {back === undefined && !TAB_PAGES.has(page) && (
                            <button onClick={() => goBack()} aria-label={t('Артка')} className={`md:hidden w-10 h-10 -ml-2 inline-flex items-center justify-center ${quiet}`} style={{ color: 'var(--text-secondary)' }}>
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
                            <span className={`font-mark text-[1.45rem] leading-none tracking-[0.02em] ${back === undefined && !TAB_PAGES.has(page) ? 'max-[440px]:hidden' : 'max-[345px]:hidden'}`}>tdJamaat</span>
                        </button>
                        {back !== undefined && <h1 className="page-bar-t sm:hidden flex-1 min-w-0 truncate font-display text-[1.12rem] min-[400px]:text-[1.3rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{title}</h1>}
                        <span className={back !== undefined ? 'hidden sm:block flex-1' : 'flex-1'} />
                        {signedIn ? (
                            <span className="hidden md:inline-flex mr-1">
                                <button onClick={() => open('results')} className="bar-act"><Trophy className="w-3.5 h-3.5" strokeWidth={1.5} />{t('Жыйынтыктар')}</button>
                            </span>
                        ) : !someone && (
                            <button onClick={() => go('#/overview')} className="signin-pill">
                                <UserRound className="w-4 h-4" strokeWidth={1.5} /><span>{t('Кирүү')}</span>
                            </button>
                        )}
                        <span className="bar-tools">
                            <LangSwitch className={`h-10 w-10 inline-flex items-center justify-center ${quiet}`} style={{ color: 'var(--text-secondary)' }} />
                            <i aria-hidden="true" />
                            <button onClick={onToggleTheme} aria-label={theme === 'dark' ? t('Жарык тема') : t('Караңгы тема')} title={theme === 'dark' ? t('Жарык тема') : t('Караңгы тема')} className={`w-10 h-10 inline-flex items-center justify-center ${quiet}`} style={{ color: 'var(--text-secondary)' }}>
                                <ThemeIcon className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                            <i aria-hidden="true" />
                        </span>
                        <AccountMark onClick={() => setAccount(true)} />
                    </div>
                    {back === undefined && hero}
                    {back === undefined && !hero && (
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

            <nav className="app-deskbar hidden md:block sticky top-0 z-30 page-gutter" aria-label={t('Бөлүмдөр')} style={{ backgroundColor: 'color-mix(in oklab, var(--page-plane) 90%, transparent)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
                <div className="app-container flex justify-center gap-2 lg:gap-6">
                    {wideSections.map(s => {
                        const active = s.page === home;
                        return (
                            <button key={s.page} data-section={s.page} onClick={() => (s.to ? go(s.to) : open(s.page))} aria-current={active ? 'page' : undefined} className="relative whitespace-nowrap px-3 py-4 text-[0.68rem] tracking-[0.26em] uppercase transition-colors hover:text-[var(--text-primary)]" style={{ color: active ? 'var(--gold)' : 'var(--text-muted)' }}>
                                {s.label()}
                                {active && <span aria-hidden="true" className="absolute left-3 right-3 bottom-[-1px] h-[2px]" style={{ backgroundColor: 'var(--gold)' }} />}
                            </button>
                        );
                    })}
                </div>
            </nav>

            </>}
            {family && (
                <nav className="fam-tabs page-gutter" aria-label={sections.find(x => x.page === home)?.label()} data-n={family.length}>
                    {family.map(x => (
                        <button key={x.key} type="button" onClick={() => go(`#/${x.key}`)} aria-current={x.key === place ? 'page' : undefined} data-on={x.key === place || undefined}>
                            <x.icon className="w-4 h-4" strokeWidth={1.5} /><span>{x.label()}</span>
                        </button>
                    ))}
                </nav>
            )}
            <main className="page-gutter flex-1 w-full" style={{ paddingBottom: bare ? 0 : ownBar ? '9rem' : 'calc(4.6rem + env(safe-area-inset-bottom))' }}>
                <div className="app-container">{children}</div>
            </main>

            {!ownBar && !bare && (
                <nav className="tabbar md:hidden" aria-label={t('Бөлүмдөр')}>
                    <div className="tabbar-row" data-none={!sections.some(x => x.page === home) || undefined} style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))`, '--at': Math.max(0, sections.findIndex(x => x.page === home)) } as React.CSSProperties}>
                        {sections.map(({ page: p, to, label, icon: Icon }) => {
                            const active = p === home;
                            return (
                                <button key={p} data-section={p} onClick={() => (to ? go(to) : open(p))} aria-current={active ? 'page' : undefined} className="tabbar-item">
                                    <Icon className="tabbar-icon" strokeWidth={1.35} aria-hidden="true" />
                                    <span className="tabbar-label">{label()}</span>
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
