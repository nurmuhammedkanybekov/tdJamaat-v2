import React, { useContext, useState } from 'react';
import { ArrowLeft, CalendarCheck2, CircleDot, Clock3, HandHeart, History, Moon, Shield, ScrollText, Trophy, CalendarDays, NotebookPen } from 'lucide-react';
import { HousesIcon, CalendarIcon, DayIcon, DhikrIcon, PrayerIcon, QuranIcon } from '../components/TabIcons';
import { Counting } from '../components/Counting';
import { Mark } from '../components/Ornament';
import { t } from '../i18n';
import type { Theme } from '../theme';
import type { AppPage } from './route';
import { go, goBack } from './route';
import { AppContext } from './context';
import { TabBar } from './TabBar';
import { AccountMark, AccountSheet } from './AccountSheet';

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number; full?: boolean }>;
const SECTIONS: Array<{ page: AppPage | 'results'; to?: string; label: () => string; icon: Icon }> = [
    { page: 'today', label: () => t('Күнүм'), icon: DayIcon },
    { page: 'salah', label: () => t('Намаз'), icon: PrayerIcon },
    { page: 'quran', label: () => t('Куран'), icon: QuranIcon },
    { page: 'zikr', to: '#/tasbihat', label: () => t('Зикир'), icon: DhikrIcon },
    { page: 'calendar', label: () => t('Календарь'), icon: CalendarIcon }
];
const TABS = SECTIONS.map(x => ({ ...x, to: x.to ?? `#/${x.page}` }));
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
    date?: React.ReactNode;
    children: React.ReactNode;
}> = ({ page, title, kicker, sub, back, place = page, ownBar, bare, hero, date, children }) => {
    const { signedIn, member } = useContext(AppContext);
    const [account, setAccount] = useState(false);
    const linked = member?.status === 'linked' ? member.link : null;
    const sections = SECTIONS, home = HOME_OF[page] ?? page, family = back === undefined ? FAMILY[home as AppPage] : undefined;
    const wideExtra = signedIn ? { page: 'results', to: '#/overview', label: () => t('Жыйынтык'), icon: Trophy }
        : linked ? { page: 'house', to: '#/house', label: () => t('Үйүм'), icon: HousesIcon } : null;
    const wideTabs = wideExtra ? [...TABS, wideExtra] : TABS;
    return (
        <div className="ins-page min-h-[100dvh] flex flex-col" data-page={page}>
            {!bare && <>
            <header className={`wb page-gutter ${hero ? 'is-hero' : ''}`}>
                <div className="app-container wb-row">
                    {(back !== undefined || !TAB_PAGES.has(page)) && (
                        <button onClick={() => (back !== undefined ? go(back) : goBack())} aria-label={t('Артка')} className={`wb-back ${back === undefined ? 'md:hidden' : ''}`}>
                            <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
                        </button>
                    )}
                    <button onClick={() => go('#/today')} aria-label="tdJamaat" className={`wb-mark ${back !== undefined ? 'max-sm:hidden' : ''}`}><Mark size={44} solid /></button>
                    {hero ? <p className="wb-date md:hidden">{date}</p> : back !== undefined ? <h1 className="wb-title sm:hidden">{title}</h1> : null}
                    <AccountMark onClick={() => setAccount(true)} />
                </div>
                {back === undefined && !hero && (
                    <div className="app-container page-title">
                        {kicker && <div className="page-kicker">{kicker}</div>}
                        <h1 className="page-h1">{title}</h1>
                        {sub && <div className="page-sub">{sub}</div>}
                    </div>
                )}
            </header>
            {hero}

            <TabBar key={`top${home}`} at="top" home={home} tabs={wideTabs} />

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
            <main className="page-gutter flex-1 w-full" style={{ paddingBottom: bare ? 0 : ownBar ? '9rem' : 'calc(6.8rem + env(safe-area-inset-bottom))' }}>
                <div className="app-container sheets">{children}</div>
            </main>

            {!ownBar && !bare && (
                <TabBar key={home} home={home} tabs={TABS} />
            )}
            {account && <AccountSheet onClose={() => setAccount(false)} />}
        </div>
    );
};

export const Section: React.FC<{ eyebrow: string; action?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ eyebrow, action, children, className = '' }) => (
    <section className={`sec ${className}`}>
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

export const Waiting: React.FC = () => <div className="py-20" aria-busy="true"><Counting /></div>;
