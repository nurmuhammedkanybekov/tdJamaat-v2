import { CalendarIcon, DayIcon, DhikrIcon, PrayerIcon, QuranIcon } from '../components/TabIcons';
import { errText } from '../utils/errText';
import { cevsenOf } from '../utils/cevsen';
import { loadZikr, todayTotal } from '../utils/zikr';
import { loadPractice, tasbihatDone } from './practice';
import { TASBIHAT_ORDER, tasbihatDay } from './tasbihat';
import { loadQada } from './qadaStore';
import { qadaView } from '../utils/qada';
import React, { useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { HandHeart, History, Search, Shield, BookOpenCheck, Camera, Loader2, ChartNoAxesColumn, ChevronRight, CircleHelp, Clock3, Compass, Download, Home, LogIn, LogOut, Moon, NotebookPen, Pencil, PenLine, ScrollText, Settings2, Sparkles, Sun, Trophy, UserRound, Users, X, MoonStar } from 'lucide-react';
import { Coordinates, Qibla } from 'adhan';
import { figure, t } from '../i18n';
import { Mark } from '../components/Ornament';
import { getLang, LANGS, setLang } from '../i18n';
import { getMode, setMode } from '../theme';
import { useNow } from '../hooks/useNow';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock, nextPrayer, prayerNow } from '../utils/prayer';
import { useModal } from '../hooks/useModal';
import { useBackCloses } from '../hooks/useBackCloses';
import { AppContext } from './context';
import { dutyOf } from './duty';
import { useSelf } from './self';
import { useMyPhoto } from './myPhoto';
import { go } from './route';
import { signOutMember } from '../services/memberService';
import { signOut, isAdminRole } from '../services/authService';
import { saveDisplayName, useDisplayName } from '../services/displayName';
import { EmailLink } from './EmailLink';
import { uploadOwnStaffPhoto, useOwnUserId, useStaffPhotos } from './staffPhotos';

const ROLE_NAME: Record<string, () => string> = {
    admin: () => t('Жамааттын админи'), leader: () => t('Капитан'), inspector: () => t('icl · Тазалык'), admin2: () => t('Байке'), member: () => t('Мүчө'), guest: () => t('Жеке аккаунт')
};

const Face: React.FC<{ name: string; url: string | null; size: number }> = ({ name, url, size }) => {
    const [bad, setBad] = useState(false);
    useEffect(() => setBad(false), [url]);
    if (url && !bad) return <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setBad(true)} className="rounded-full object-cover flex-shrink-0" style={{ width: size, height: size, boxShadow: '0 0 0 1px var(--gold), 0 0 0 3px var(--page-plane)' }} />;
    return (
        <span aria-hidden="true" className="rounded-full inline-flex items-center justify-center font-display flex-shrink-0" style={{ width: size, height: size, fontSize: size * 0.46, color: 'var(--gold)', border: '1px solid var(--gold)' }}>
            {name ? name.slice(0, 1) : '·'}
        </span>
    );
};

export const AccountMark: React.FC<{ onClick: () => void }> = ({ onClick }) => {
    const ctx = useContext(AppContext);
    const { self } = useSelf();
    const own = useMyPhoto(self);
    const guest = ctx.member?.status === 'unlinked' && !ctx.signedIn ? ctx.member : null;
    const role = ctx.signedIn ? ctx.role : ctx.member?.status === 'linked' ? 'member' : guest ? 'guest' : null;
    const name = self?.name ?? (ctx.member?.status === 'linked' ? ctx.member.link.name : guest?.name ?? (ctx.signedIn && ctx.houseName ? ctx.houseName : ''));
    const uid = useOwnUserId();
    const staffPhotos = useStaffPhotos(!!ctx.signedIn);
    const staffUrl = ctx.signedIn && !self && uid ? staffPhotos.get(uid) ?? null : null;
    const photo = own ?? guest?.photo ?? null;
    const d = ctx.signedIn ? dutyOf(ctx.data, ctx.role, ctx.houseId) : null;
    const todo = d?.kind === 'captain' && !d.entered && !d.locked;
    const said = [t('Меню'), todo && d ? t('{0}-апта киргизиле элек', d.week) : ''].filter(Boolean).join(' · ');
    const now = useNow(60_000), hour = prayerNow(loadCity(), now).active;
    const gone = hour ? Math.max(0.02, Math.min(1, (now.getTime() - hour.at.getTime()) / (hour.endsAt.getTime() - hour.at.getTime()))) : 0;
    return (
        <button onClick={onClick} aria-label={said} title={t('Меню')} className="wb-menu gls">
            {todo && <i className="menu-dot" aria-hidden="true" />}
            <span className="wb-lines" aria-hidden="true"><i /><i /><i /></span>
            <span className="wb-face">
                <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21.6" /><circle cx="24" cy="24" r="21.6" pathLength="100" strokeDasharray={`${(gone * 100).toFixed(1)} 100`} className="is-gone" transform="rotate(-90 24 24)" /></svg>
                {staffUrl ? <Face name={name} url={staffUrl} size={36} />
                    : (role === 'admin' || role === 'admin2') ? <span className="wb-seal"><Mark size={22} /></span>
                    : role === 'inspector' && !self ? <span className="wb-seal">icl</span>
                        : role ? <Face name={name} url={photo} size={36} />
                            : <span className="wb-seal"><UserRound className="w-[1.15rem] h-[1.15rem]" strokeWidth={1.5} /></span>}
            </span>
        </button>
    );
};

type Item = { key: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: string; sub: string; to?: string; onClick?: () => void; dot?: boolean; short?: string };
/** What the bar already holds is not said twice; the search still finds it. */
const IN_BAR = new Set(['today', 'quran', 'salah', 'calendar']);
const KEYWORDS: Record<string, string> = {
    today: 'my day bugun бүгүн мой день главная home', namaz: 'prayer times намаз убакыт время молитвы fajr isha',
    qibla: 'qibla kibla kible qiblah kaaba kaba compass кыбла кибла кибле кааба компас', quran: 'quran koran kuran qur an куран коран сүрө сура surah sura mushaf мусхаф',
    tasbihat: 'tasbihat тасбихат тесбихат after prayer', zikr: 'dhikr zikr зикр зикир salawat салават counter санагыч счетчик',
    cevsen: 'jawshan cevsen жевшен джавшан', dua: 'dua duas дуба дубалар дуа молитва мольба hisn hisnul muslim хиснул azkar азкар', challenges: 'challenge чакырык вызов tahajjud тахажжуд тахаджуд rajab ражаб khatm хатм goals',
    salah: 'prayer journal tracker five daily намаз күндөлүк белгилөө дневник намаза отметить five беш',
    kaza: 'qada kaza missed prayers каза намаз пропущенные намазы восполнение qaza',
    calendar: 'calendar календарь plan план tasks иш задачи holidays майрам', orozo: 'fasting fast oroza orozo sawm орозо пост ramadan ramazan рамазан рамадан сухур ифтар iftar suhur qaza каза',
    notes: 'notes жазма заметки ink pen калем', me: 'my page profile менин барагым профиль results', jattoo: 'memorize hifz жаттоо заучивание plans пландар',
results: 'results жыйынтык результаты houses', jamaat: 'jamaat жамаат джамаат',
    enter: 'enter week results киргизүү апта ввести неделю данные маалымат', adminpanel: 'admin panel админ панель settings', hch: 'challenges houses чакырык үйлөр челлендж дома', hplans: 'plans hifz жаттоо планы пландар',
    install: 'install app колдонмо приложение', help: 'help жардам помощь how', account: 'account аккаунт'
};
const runAfterClose = (run: () => void, close: () => void) => {
    let done = false;
    const go = () => { if (done) return; done = true; window.removeEventListener('popstate', go); window.setTimeout(run, 30); };
    window.addEventListener('popstate', go);
    window.setTimeout(go, 700);
    close();
};
export type MenuTools = { title: string; items: Item[]; groups?: Array<{ title: string; items: Item[] }> };

export const AccountSheet: React.FC<{ onClose: () => void; tools?: MenuTools }> = ({ onClose, tools }) => {
    const ctx = useContext(AppContext);
    const { self } = useSelf();
    const own = useMyPhoto(self);
    const [busy, setBusy] = useState(false);
    useModal(onClose);
    useBackCloses(onClose);
    const linked = ctx.member?.status === 'linked' ? ctx.member.link : null;
    const guest = ctx.member?.status === 'unlinked' && !ctx.signedIn ? ctx.member : null;
    const role = ctx.signedIn ? ctx.role ?? 'member' : linked ? 'member' : guest ? 'guest' : null;
    const photo = own ?? guest?.photo ?? null;
    const person = self ?? (linked ? { ...linked, via: 'google' as const } : null);
    const here = window.location.hash.split('?')[0];
    const open = (hash: string) => { onClose(); go(hash); };
    const staff = ctx.signedIn && role !== 'inspector';

    const city = loadCity();
    const now = new Date();
    const next = nextPrayer(city, now);
    const qibla = Math.round(Qibla(new Coordinates(city.lat, city.lng)));
    const myPage = person ? '#/house/me' : guest ? '#/account' : null;

    const practice = loadPractice(), said = TASBIHAT_ORDER.filter(p => tasbihatDone(practice, p, tasbihatDay(city, now))).length, counted = todayTotal(loadZikr()), owed = (q => (q ? qadaView(q).left : 0))(loadQada());
    const cevsenRead = cevsenOf(loadZikr()).parts.length;
    const duty = !tools && ctx.signedIn ? dutyOf(ctx.data, role ?? undefined, ctx.houseId) : null;
    const challengesItem: Item = { key: 'hch', icon: MoonStar, label: t('Үйлөрдүн чакырыктары'), sub: t('Ай чакырыгы жана Тахажжуд, үйлөр боюнча'), to: '#/community?do=challenges' };
    const plansItem: Item[] = ctx.data?.jattoo ? [{ key: 'hplans', icon: BookOpenCheck, label: t('Үйдүн пландары'), sub: t('Жаттоону угуу, пландарды текшерүү'), to: '#/overview?do=plans' }] : [];
    const resultsItem: Item = { key: 'results', icon: Trophy, label: t('Жыйынтыктар'), sub: t('Апта, үйлөр жана сезондун жыйынтыгы'), to: '#/overview' };
    const dutyGroup = duty?.kind === 'captain' ? [{
        title: t('Капитан'), items: [
            { key: 'enter', icon: PenLine, label: t('{0}-аптаны киргизүү', duty.week), dot: !duty.entered && !duty.locked,
                sub: duty.entered ? t('{0}: киргизилди · оңдосо болот', ctx.houseName ?? '') : duty.locked ? t('Апта жабылды') : t('{0}: киргизиле элек', ctx.houseName ?? ''), to: '#/overview?do=enter' },
            resultsItem, ...plansItem, challengesItem
        ]
    }] : duty?.kind === 'admin' ? [{
        title: t('Админ'), items: [
            { key: 'enter', icon: PenLine, label: t('{0}-апта', duty.week), dot: duty.done < duty.total, sub: t('{0} / {1} үй киргизди', duty.done, duty.total), to: '#/overview' },
            resultsItem,
            { key: 'adminpanel', icon: Settings2, label: t('Админ панели'), sub: t('Апталар, үйлөр, адамдар, аккаунттар'), to: '#/overview?do=admin' },
            ...plansItem, challengesItem
        ]
    }] : [];
    const challenges: Item = { key: 'challenges', icon: MoonStar, label: t('Чакырыктар'), sub: t('Мелдеш, ай чакырыгы, Тахажжуд, хатмдар'), to: '#/challenges' };
    const groups: Array<{ title: string; items: Array<Item & { badge?: number }> }> = [
        ...dutyGroup,
        ...(tools?.groups ?? []).filter(g => g.items.length),
        ...(person ? [{
            title: t('Мен'), items: [
                { key: 'me', icon: ChartNoAxesColumn, label: t('Менин барагым'), sub: t('Жыйынтыгым жана аккаунтум'), to: '#/house/me' },
                { key: 'jattoo', icon: BookOpenCheck, label: t('Жаттоо жана пландар'), sub: t('Жаттоо, Куран жана китеп окуу'), to: '#/house/me?jattoo' },
                challenges
            ]
        }] : guest ? [{ title: t('Мен'), items: [{ key: 'account', icon: UserRound, label: t('Менин барагым'), sub: t('Эмне сакталат, чыгуу, өчүрүү'), to: '#/account' }, challenges] }] : [{ title: t('Мен'), items: [challenges] }]),
        ...(ctx.signedIn || linked ? [{
            title: t('Жамаат'), items: [
                ...(person ? [{ key: 'house', icon: Home, label: person.houseName, sub: t('Үйүмдүн адамдары'), to: '#/house' }] : []),
                ...(staff && !dutyGroup.length ? [resultsItem] : []),
                ...(role === 'inspector' ? [{ key: 'tazalyk', icon: Sparkles, label: t('Тазалык'), sub: t('Үйлөрдү баалоо'), to: '#/overview' }] : []),
                ...(role !== 'inspector' ? [{ key: 'jamaat', icon: Users, label: t('Жамааттын жыйынтыгы'), sub: t('Үйлөрдүн жарышы жана жамааттын жыйынтыгы'), to: '#/jamaat' }] : []),
                ...(isAdminRole(role) ? [{ key: 'houses', icon: Home, label: t('Бардык үйлөр'), sub: t('Ар бир үйдүн барагы'), to: '#/house' }] : []),
            ]
        }] : [])
    ];
    // the same order as the bottom bar, so a page is found in one place whichever way a person looks
    const places: typeof groups = [
        {
            title: t('Бүгүн'), items: [
                { key: 'today', icon: DayIcon, label: t('Менин күнүм'), sub: t('Кийинки намаз, бүгүнкү тасбихат жана окуу'), to: '#/today' },
                { key: 'quran', icon: QuranIcon, label: t('Куран'), sub: t('Сүрөлөр, мусхаф жана мааниси'), to: '#/quran' }
            ]
        },
        {
            title: t('Намаз'), items: [
                { key: 'salah', icon: PrayerIcon, label: t('Намаз күндөлүгү'), sub: t('Беш намазды белгилөө жана айдын көрүнүшү'), to: '#/salah' },
                { key: 'kaza', icon: History, label: t('Каза намаздар'), sub: owed ? t('{0} калды', figure(owed)) : t('Калган намаздардын эсеби жана күндүк максат'), to: '#/kaza' },
                { key: 'namaz', icon: Clock3, label: t('Намаз убактылары'), sub: t('Кийинки намаз {0}, саат {1}', PRAYER_NAMES[next.key], clock(next.at, city.tz)), to: '#/namaz' },
                { key: 'qibla', icon: Compass, label: t('Кыбла'), sub: t('Кааба {0}° тарапта · {1}', qibla, city.name), to: '#/qibla' }
            ]
        },
        {
            title: t('Зикир'), items: [
                { key: 'tasbihat', icon: ScrollText, label: t('Тасбихат'), sub: said ? t('бүгүн {0} / {1}', said, 5) : t('Ар бир намаздан кийинки зикирлер'), to: '#/tasbihat' },
                { key: 'zikr', icon: DhikrIcon, label: t('Зикир'), sub: counted ? t('бүгүн {0}', figure(counted)) : t('Санагыч, салават жана апталык план'), to: '#/zikr' },
                { key: 'cevsen', icon: Shield, label: t('Жевшен'), sub: cevsenRead ? t('{0} / 100 бөлүм окулду', cevsenRead) : t('100 бөлүм, араб тилинде окулушу менен'), to: '#/zikr/cevsen' },
                { key: 'dua', icon: HandHeart, label: t('Дубалар'), sub: t('Курандан жана «Хиснул-муслимден»'), to: '#/dua' }
            ]
        },
        {
            title: t('Пландоо'), items: [
                { key: 'calendar', icon: CalendarIcon, label: t('Календарь'), sub: t('Күндүн планы жана ыйык күндөр'), to: '#/calendar' },
                { key: 'orozo', icon: Moon, label: t('Орозо'), sub: t('Сухур, ифтар, каза жана сүннөт орозолор'), to: '#/orozo' },
                { key: 'notes', icon: NotebookPen, label: t('Жазмалар'), sub: t('Ойлор, тизмелер, сабактар'), to: '#/notes' }
            ]
        }
    ];
    const jamaat = groups.filter(g => g.title === t('Жамаат'));
    const ordered = [...groups.filter(g => g.title !== t('Жамаат')), ...places, ...jamaat];
    const more: Item[] = [
        ...(tools && !tools.groups ? tools.items : []),
        { key: 'install', icon: Download, label: t('Колдонмону орнотуу'), sub: '', to: '#/install' },
        { key: 'help', icon: CircleHelp, label: t('Кантип колдонуу керек'), sub: '', to: '#/help' },
        ...(isAdminRole(role) ? [{ key: 'check', icon: Settings2, label: t('Кирүүнү текшерүү'), sub: '', to: '#/kiruu' }] : [])
    ];
    const act = (it: Item) => { if (it.onClick) runAfterClose(it.onClick, onClose); else if (it.to) open(it.to); };
    const [mode, setModeNow] = useState(getMode);
    const [q, setQ] = useState('');
    const norm = (x: string) => x.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const found = q.trim() ? [...[...groups, ...places].flatMap(g => g.items), ...more].filter(it => norm(`${it.label} ${it.sub} ${KEYWORDS[it.key] ?? ''}`).includes(norm(q.trim()))) : [];

    const leave = async () => {
        setBusy(true);
        const own = ctx.member?.status === 'linked' || ctx.member?.status === 'unlinked';
        try { if (own) await signOutMember(); else await signOut(); } catch {}
        onClose();
        go('#/today');
        window.location.reload();
    };

    const ownName = useDisplayName();
    const staffAcct = !!ctx.signedIn && !person && (role === 'admin' || role === 'admin2' || role === 'inspector' || role === 'leader');
    const uid = useOwnUserId();
    const staffPhotos = useStaffPhotos(!!ctx.signedIn);
    const staffUrl = staffAcct && uid ? staffPhotos.get(uid) ?? null : null;
    const name = staffAcct && ownName ? ownName : role === 'admin' || role === 'admin2' ? t('Админ') : role === 'inspector' && !person ? 'icl' : person?.name ?? guest?.name ?? (role === 'leader' && ctx.houseName ? t('{0} капитаны', ctx.houseName) : '');
    const seal = (size: number) => staffUrl ? <Face name={name} url={staffUrl} size={size} /> : (role === 'admin' || role === 'admin2') ? <span className="chat-admin-seal" style={{ width: size, height: size }}><Mark size={size * 0.52} /></span>
        : role === 'inspector' && !person ? <span className="chat-cl-seal" style={{ width: size, height: size, fontSize: size * 0.24 }}>icl</span>
            : <Face name={name} url={photo} size={size} />;
    const roleLine = role ? `${ROLE_NAME[role]?.() ?? ''}${person && role !== 'admin' ? ` · ${person.houseName}` : ''}` : '';
    const row = (it: Item & { badge?: number }, small = false) => (
        <li key={it.key}>
            <button onClick={() => act(it)} className={`nav-row ${small ? 'is-small' : ''}`} aria-current={it.to && it.to === here ? 'page' : undefined}>
                <it.icon className={small ? 'w-4 h-4' : 'w-[1.15rem] h-[1.15rem]'} strokeWidth={1.5} />
                <span className="min-w-0 flex-1">
                    <span className="nav-row-l">{it.label}</span>
                    {!small && it.sub && <span className="nav-row-s">{it.sub}</span>}
                </span>
                {it.badge ? <b className="nav-badge tabular">{it.badge}</b> : null}
                {it.dot ? <i className="nav-dot" aria-label={t('кылына элек')} /> : null}
            </button>
        </li>
    );
    return createPortal(
        <div className="mn-over" role="dialog" aria-modal="true" aria-label={t('Меню')}
            onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <aside className="nav-drawer mn">
                <header className="nav-head">
                    {role ? (
                        staffAcct ? (
                            <div className="nav-me">
                                <PhotoPick>{seal(54)}</PhotoPick>
                                <div className="min-w-0 flex-1"><OwnName name={ownName} shown={name} /><span className="nav-me-role">{roleLine}</span></div>
                            </div>
                        ) : (
                            <button className="nav-me" onClick={() => myPage && open(myPage)} disabled={!myPage}>
                                {seal(54)}
                                <span className="min-w-0 flex-1">
                                    <span className="nav-me-name">{name}</span>
                                    <span className="nav-me-role">{guest ? guest.email : roleLine}</span>
                                </span>
                                {myPage && <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--text-muted)' }} />}
                            </button>
                        )
                    ) : (
                        <div className="nav-me" style={{ alignItems: 'flex-start' }}>
                            <div className="min-w-0">
                                <span className="nav-me-name">{t('Сиз кире элексиз')}</span>
                                <span className="nav-me-role" style={{ whiteSpace: 'normal' }}>{t('Кирбей эле иштейт. Кирсеңиз, белгилегениңиз жоголбойт.')}</span>
                                <button onClick={() => open('#/overview')} className="nav-in"><LogIn className="w-3.5 h-3.5" />{t('Кирүү')}</button>
                            </div>
                        </div>
                    )}
                    <button onClick={onClose} aria-label={t('Жабуу')} className="mn-x"><X className="w-5 h-5" strokeWidth={1.5} /></button>
                </header>

                <label className="nav-find">
                    <Search className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Издөө')} aria-label={t('Менюдан издөө')}
                        onKeyDown={e => { if (e.key === 'Enter' && found[0]) act(found[0]); }} />
                    {q && <button type="button" onClick={() => setQ('')} aria-label={t('Тазалоо')}><X className="w-3.5 h-3.5" /></button>}
                </label>
                {staffAcct && role !== 'leader' && <div className="px-4 pt-1"><EmailLink /></div>}
                {staffAcct && role === 'leader' && <p className="nav-house-key">{t('Бул {0} үйүнүн логини. Капитан алмашса, админ сыр сөздү жаңы капитанга берет. Өз аккаунтуңуз (Google же email) менен да кирсеңиз болот.', ctx.houseName ?? '')}</p>}
                <nav className="nav-body">
                    {q.trim() ? (found.length ? <ul className="nav-found">{found.map(it => row(it))}</ul> : <p className="nav-none">{t('Табылган жок.')}</p>) : ordered.map(g => ({ ...g, items: g.items.filter(it => !IN_BAR.has(it.key)) })).filter(g => g.items.length).map(g => (
                        <section key={g.title}>
                            <h3 className="nav-group">{g.title}</h3>
                            <ul>{g.items.map(it => row(it))}</ul>
                        </section>
                    ))}
                    {!q.trim() && more.length > 0 && <>
                        <h3 className="nav-group">{t('Дагы')}</h3>
                        <ul>{more.map(it => row(it, true))}
                            {role && <li><button onClick={leave} disabled={busy} className="nav-row is-small"><LogOut className="w-4 h-4" strokeWidth={1.5} /><span className="nav-row-l">{t('Чыгуу')}</span></button></li>}</ul>
                    </>}
                </nav>

                <footer className="mn-foot">
                    <div className="mn-seg gls" role="group" aria-label={t('Жарык')}>
                        {([['hour', t('Саатка жараша'), <svg key="h" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></svg>], ['light', t('Жарык тема'), <Sun key="l" strokeWidth={1.5} />], ['dark', t('Караңгы тема'), <Moon key="d" strokeWidth={1.5} />]] as const).map(([m, name_, icon]) => (
                            <button key={m} type="button" aria-pressed={mode === m} aria-label={name_} title={name_} onClick={() => { setMode(m); setModeNow(m); }}>{icon}</button>
                        ))}
                    </div>
                    <div className="mn-seg gls" role="group" aria-label={t('Тил')}>
                        {LANGS.map(l => <button key={l.id} type="button" lang={l.id} aria-pressed={getLang() === l.id} aria-label={l.name} title={l.name} onClick={() => setLang(l.id)}>{l.id.toUpperCase()}</button>)}
                    </div>
                </footer>
            </aside>
        </div>,
        document.body
    );
};

const PhotoPick: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    return (
        <label className="nav-photo" title={t('Сүрөт коюу')}>
            {children}
            <span className="nav-photo-cam" aria-hidden="true">{busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}</span>
            <input type="file" accept="image/*" className="sr-only" aria-label={t('Сүрөт коюу')} disabled={busy}
                onChange={async e => {
                    const f = e.target.files?.[0]; e.target.value = '';
                    if (!f) return;
                    setBusy(true); setErr('');
                    try { await uploadOwnStaffPhoto(f); }
                    catch (x) { const m = x instanceof Error ? x.message : String(x); setErr(/policy|permission|not allowed|403|does not exist|schema/i.test(m) ? t('Админ supabase/staff-photos-2026-12.sql файлын иштетиши керек.') : m); }
                    finally { setBusy(false); }
                }} />
            {err && <span className="nav-photo-err" role="alert">{err}</span>}
        </label>
    );
};

const OwnName: React.FC<{ name: string; shown: string }> = ({ name, shown }) => {
    const [edit, setEdit] = useState(false);
    const [v, setV] = useState(name);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const save = async () => {
        setBusy(true); setErr('');
        try { await saveDisplayName(v); setEdit(false); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
    };
    if (!edit) return (
        <button type="button" className="own-name" onClick={() => { setV(name); setEdit(true); }} title={t('Атымды өзгөртүү')}>
            <span className="nav-me-name">{shown}</span>
            <Pencil className="w-3.5 h-3.5 flex-shrink-0" />
        </button>
    );
    return (
        <form className="own-name-form" onSubmit={e => { e.preventDefault(); void save(); }}>
            <input autoFocus value={v} onChange={e => setV(e.target.value)} maxLength={40} placeholder={t('Атыңыз')} aria-label={t('Атыңыз')} />
            <button type="submit" disabled={busy}>{t('Сактоо')}</button>
            {err && <p>{err}</p>}
        </form>
    );
};
