// The everyday pages, each arriving on demand.
import { isAdminRole } from '../services/authService';
import React, { Suspense, lazy, useEffect } from 'react';
import type { Theme } from '../theme';
import { prefetch, withReload } from '../lazyLoad';
import { useUpdateAvailable } from '../pwa';
import { t } from '../i18n';
import type { AppRoute } from './route';
import type { AppCtx } from './context';
import { AppContext } from './context';
import { useCloudSync, useMember, usePracticeSync, useTahajjudSync } from './useMember';
import { useMyPerson } from './myPerson';
import { readStaff, saveStaffSelf, useSelf } from './self';
import { useMemberData } from './memberData';

const TodayPage = lazy(withReload(() => import('./TodayPage').then(m => ({ default: m.TodayPage }))));
const DuaPage = lazy(withReload(() => import('./DuaPage').then(m => ({ default: m.DuaPage }))));
const QuranPage = lazy(withReload(() => import('./QuranPage').then(m => ({ default: m.QuranPage }))));
const TasbihatPage = lazy(withReload(() => import('./TasbihatPage').then(m => ({ default: m.TasbihatPage }))));
const HousePage = lazy(withReload(() => import('./HousePage').then(m => ({ default: m.HousePage }))));
const NewsPage = lazy(withReload(() => import('./Community').then(m => ({ default: m.NewsPage }))));
const JamaatPage = lazy(withReload(() => import('./JamaatPage').then(m => ({ default: m.JamaatPage }))));
const HelpPage = lazy(withReload(() => import('./HelpPage').then(m => ({ default: m.HelpPage }))));
const NamazPage = lazy(withReload(() => import('./NamazPage').then(m => ({ default: m.NamazPage }))));
const QiblaPage = lazy(withReload(() => import('./QiblaPage').then(m => ({ default: m.QiblaPage }))));
const InstallPage = lazy(withReload(() => import('./InstallPage').then(m => ({ default: m.InstallPage }))));
const SignInCheck = lazy(withReload(() => import('./SignInCheck').then(m => ({ default: m.SignInCheck }))));
const AccountPage = lazy(withReload(() => import('./AccountPage').then(m => ({ default: m.AccountPage }))));
const CalendarPage = lazy(withReload(() => import('./CalendarPage').then(m => ({ default: m.CalendarPage }))));
const NotesPage = lazy(withReload(() => import('./NotesPage').then(m => ({ default: m.NotesPage }))));
const OrozoPage = lazy(withReload(() => import('./OrozoPage').then(m => ({ default: m.OrozoPage }))));
const ChallengesPage = lazy(withReload(() => import('./ChallengesPage').then(m => ({ default: m.ChallengesPage }))));
const CampPage = lazy(withReload(() => import('./CampPage').then(m => ({ default: m.CampPage }))));
const ZikrPage = lazy(withReload(() => import('./ZikrPage').then(m => ({ default: m.ZikrPage }))));

const Waiting: React.FC = () => (
    <div className="min-h-[100dvh] flex items-center justify-center" style={{ backgroundColor: 'var(--page-plane)' }} aria-busy="true" aria-label={t('Жүктөлүүдө')}>
        <div className="skeleton h-1 w-24" />
    </div>
);

/** A captain who chose "Мен": their counts reach the form too. */
const StaffSync: React.FC = () => {
    const { self } = useSelf();
    usePracticeSync(self?.via === 'staff' ? self.memberId : null);
    return null;
};

/** The admin's account is the admin, not a person of a house: forget a
 *  person chosen earlier (when the admin used to be Нур by default). */
const AdminIsAdmin: React.FC = () => {
    useEffect(() => { if (readStaff()) saveStaffSelf(null); }, []);
    return null;
};

/** A captain is the captain of their house: their person is chosen for them
 *  (the house's captain on the roster), so the app never asks "who are you?".
 *  A person chosen by hand in the same house is kept. */
const CaptainIsSelf: React.FC<{ houseId: string }> = ({ houseId }) => {
    const { data } = useMemberData();
    useEffect(() => {
        if (!data) return;
        // Always the roster's captain now: when the captain changes, the house
        // login's person changes with it (it never stays the old captain).
        const current = readStaff();
        const team = data.weeks[data.weeks.length - 1]?.teams.find(tm => tm.id === houseId);
        const captain = team?.members.find(m => m.role === 'imam');
        if (team && captain && !(current && current.houseId === houseId && current.memberId === captain.id)) saveStaffSelf({ memberId: captain.id, name: captain.name, houseId: team.id, houseName: team.name });
    }, [data, houseId]);
    return null;
};

/** A staff login the jamaat knows as a person: their Tahajjud rounds go to
 *  the captains' board like a member's (a member's own account does this in useMember). */
const PersonSync: React.FC = () => {
    const { person } = useMyPerson();
    useTahajjudSync(person?.memberId ?? null);
    return null;
};

const TITLES: Record<AppRoute['page'], () => string> = {
    today: () => t('Менин күнүм'), house: () => t('Үйүм'), news: () => t('Жамааттан кабар'), quran: () => t('Куран'), tasbihat: () => t('Тасбихат'), zikr: () => t('Зикир'), kiruu: () => t('Кирүүнү текшерүү'), qibla: () => t('Кыбла'), namaz: () => t('Намаз убактылары'), jamaat: () => t('Жамаат'), help: () => t('Жардам'), account: () => t('Менин барагым'), calendar: () => t('Календарь'), install: () => t('Колдонмону орнотуу'), notes: () => t('Жазмалар'), orozo: () => t('Орозо'), challenges: () => t('Чакырыктар'), dua: () => t('Дубалар')
};

/** Once the app is open and the phone is idle, the everyday pages are fetched
 *  quietly, so the service worker keeps them and they open with no connection
 *  (a prayer room in a basement) and with no wait. Skipped on data saver. */
const useWarmPages = () => useEffect(() => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!navigator.onLine || nav.connection?.saveData) return;
    const go = () => prefetch(
        () => import('./TodayPage'), () => import('./QuranPage'), () => import('./TasbihatPage'), () => import('./ZikrPage'),
        () => import('./CalendarPage'), () => import('./OrozoPage'), () => import('./ChallengesPage'), () => import('./DuaPage'),
        () => import('./NotesPage'), () => import('./NamazPage'), () => import('./QiblaPage'),
        () => fetch('/cevsen/cevsen.json'), () => fetch('/quran/index.json'),
    );
    const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
    const id = window.setTimeout(() => { if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 4000 }); else go(); }, 3500);
    return () => window.clearTimeout(id);
}, []);

export const AppPages: React.FC<{ route: AppRoute; theme: Theme; onToggleTheme: () => void; ctx: AppCtx }> = ({ route, theme, onToggleTheme, ctx }) => {
    const member = useMember();
    // Staff logins (admin, captains) keep their own data with their account too:
    // signing out clears the device, and it comes back on the next sign-in.
    useCloudSync(!!ctx.signedIn && member.status === 'none');
    useWarmPages();
    // A new version of the site: taken quietly when the app is opened or come
    // back to with nothing in progress; otherwise a small bar offers it.
    const update = useUpdateAvailable(true);
    const [updateLater, setUpdateLater] = React.useState(false);
    useEffect(() => { document.title = `${TITLES[route.page]()} · tdJamaat`; }, [route.page]);
    const props = { theme, onToggleTheme };
    return (
        <AppContext.Provider value={{ ...ctx, member }}>
            <StaffSync />
            {ctx.signedIn && ctx.role !== 'admin' && <PersonSync />}
            {ctx.signedIn && isAdminRole(ctx.role) && <AdminIsAdmin />}
            {ctx.signedIn && ctx.role === 'leader' && ctx.houseId && <CaptainIsSelf houseId={ctx.houseId} />}
            <Suspense fallback={<Waiting />}>
                {route.page === 'quran' ? <QuranPage arg={route.arg} sub={route.sub} {...props} />
                    : route.page === 'tasbihat' ? <TasbihatPage arg={route.arg} {...props} />
                        : route.page === 'zikr' ? <ZikrPage arg={route.arg} sub={route.sub ?? null} {...props} />
                            : route.page === 'house' ? <HousePage arg={route.arg} sub={route.sub} {...props} />
                                : route.page === 'news' ? <NewsPage {...props} />
                                : route.page === 'kiruu' ? <SignInCheck {...props} />
                                : route.page === 'qibla' ? <QiblaPage {...props} />
                                : route.page === 'namaz' ? <NamazPage {...props} />
                                : route.page === 'help' ? <HelpPage {...props} />
                                : route.page === 'jamaat' ? <JamaatPage {...props} />
                                : route.page === 'account' ? <AccountPage {...props} />
                                : route.page === 'calendar' ? <CalendarPage {...props} />
                                : route.page === 'install' ? <InstallPage {...props} />
                                : route.page === 'notes' ? <NotesPage arg={route.arg} {...props} />
                                : route.page === 'orozo' ? <OrozoPage {...props} />
                                : route.page === 'challenges' && route.arg === 'camp' ? <CampPage {...props} />
                                : route.page === 'challenges' ? <ChallengesPage arg={route.arg} {...props} />
                                : route.page === 'dua' ? <DuaPage {...props} />
                            : <TodayPage {...props} />}
            </Suspense>
            {update && !updateLater && (
                <div role="status" className="update-bar fixed left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md flex items-center gap-3 px-4 py-3 animate-fade-up" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--gold-dim)', borderRadius: 999 }}>
                    <span className="flex-1 text-[0.9rem]" style={{ color: 'var(--text-primary)' }}>{t('Сайттын жаңы версиясы чыкты.')}</span>
                    <button className="btn btn-primary" onClick={() => window.location.reload()}>{t('Жаңыртуу')}</button>
                    <button onClick={() => setUpdateLater(true)} aria-label={t('Кийинчерээк')} className="w-8 h-8 inline-flex items-center justify-center" style={{ color: 'var(--text-muted)' }}>×</button>
                </div>
            )}
        </AppContext.Provider>
    );
};
