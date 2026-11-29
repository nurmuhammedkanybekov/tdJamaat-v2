// The menu of the everyday pages: three lines and the person's own face in
// the top bar. It opens a drawer that names every place in the app in plain
// words (what it is, not just its title), grouped the way people think about
// them: my day, my results, the jamaat, and the account itself.
import React, { useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, BookOpenCheck, CalendarDays, ChartNoAxesColumn, ChevronRight, CircleDot, CircleHelp, Clock3, Compass, Download, Home, LogIn, LogOut, MessageCircle, Pencil, ScrollText, Settings2, Sparkles, SunMedium, Trophy, UserRound, Users, X } from 'lucide-react';
import { Coordinates, Qibla } from 'adhan';
import { t } from '../i18n';
import { Mark, Medallion } from '../components/Ornament';
import { LangSwitch } from '../components/LangSwitch';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock, nextPrayer } from '../utils/prayer';
import { skyAt } from '../utils/sky';
import { useModal } from '../hooks/useModal';
import { useBackCloses } from '../hooks/useBackCloses';
import { AppContext } from './context';
import { useSelf } from './self';
import { useMyPhoto } from './myPhoto';
import { useDmUnread } from './dmUnread';
import { go } from './route';
import { signOutMember } from '../services/memberService';
import { signOut } from '../services/authService';
import { saveDisplayName, useDisplayName } from '../services/displayName';

const ROLE_NAME: Record<string, () => string> = {
    admin: () => t('Жамааттын админи'), leader: () => t('Капитан'), inspector: () => t('CL · Тазалык'), admin2: () => t('Жамааттын админи'), member: () => t('Мүчө'), guest: () => t('Жеке аккаунт')
};

// ---------------------------------------------------------------- my photo

/** A round face: the photo, or the first letter of the name on gold. */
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

/** The menu button in the top bar: three lines, and who is here. */
export const AccountMark: React.FC<{ onClick: () => void }> = ({ onClick }) => {
    const ctx = useContext(AppContext);
    const { self } = useSelf();
    const own = useMyPhoto(self);
    const guest = ctx.member?.status === 'unlinked' && !ctx.signedIn ? ctx.member : null;
    const role = ctx.signedIn ? ctx.role : ctx.member?.status === 'linked' ? 'member' : guest ? 'guest' : null;
    const name = self?.name ?? (ctx.member?.status === 'linked' ? ctx.member.link.name : guest?.name ?? (ctx.signedIn && ctx.houseName ? ctx.houseName : ''));
    const photo = own ?? guest?.photo ?? null;
    const unread = useDmUnread(!!ctx.signedIn || ctx.member?.status === 'linked');
    return (
        <button onClick={onClick} aria-label={unread ? `${t('Меню')} · ${t('{0} жаңы жеке кат', unread)}` : t('Меню')} title={t('Меню')} className="menu-pill mr-1 relative">
            {unread > 0 && <i className="menu-dot" aria-hidden="true" />}
            <span className="menu-lines" aria-hidden="true"><i /><i /><i /></span>
            {(role === 'admin' || role === 'admin2') ? <span className="chat-admin-seal" style={{ width: 30, height: 30 }}><Mark size={16} /></span>
                : role === 'inspector' && !self ? <span className="chat-cl-seal" style={{ width: 30, height: 30, fontSize: '0.62rem' }}>CL</span>
                    : role ? <Face name={name} url={photo} size={30} />
                        : null}
        </button>
    );
};

type Item = { key: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: string; sub: string; to?: string; onClick?: () => void; dot?: boolean; short?: string };
/** A tool opens its own sheet only after the menu's history step is gone
 *  (otherwise that step, taken back late, would close the new sheet). */
const runAfterClose = (run: () => void, close: () => void) => {
    let done = false;
    const go = () => { if (done) return; done = true; window.removeEventListener('popstate', go); window.setTimeout(run, 30); };
    window.addEventListener('popstate', go);
    window.setTimeout(go, 700);
    close();
};
/** Tools of the results side (data entry, admin panel…), shown as one more group. */
export type MenuTools = { title: string; items: Item[] };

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
    const unread = useDmUnread(!!ctx.signedIn || !!linked);

    // Live lines for the tiles: the next prayer, the Qibla, the week.
    const city = loadCity();
    const now = new Date();
    const next = nextPrayer(city, now);
    const qibla = Math.round(Qibla(new Coordinates(city.lat, city.lng)));
    const myPage = person ? '#/house/me' : guest ? '#/account' : null;

    // The places one goes to, each with a line saying plainly what it is
    // (and, where it helps, what is there now).
    const groups: Array<{ title: string; items: Array<Item & { badge?: number }> }> = [
        {
            title: t('Күн сайын'), items: [
                { key: 'today', icon: SunMedium, label: t('Менин күнүм'), sub: t('Кийинки намаз, бүгүнкү тасбихат жана окуу'), to: '#/today' },
                { key: 'namaz', icon: Clock3, label: t('Намаз убактылары'), sub: t('Кийинки: {0} {1} · бүгүн жана бул апта', PRAYER_NAMES[next.key], clock(next.at, city.tz)), to: '#/namaz' },
                { key: 'quran', icon: BookOpen, label: t('Куран'), sub: t('Сүрөлөр, мусхаф жана мааниси'), to: '#/quran' },
                { key: 'tasbihat', icon: ScrollText, label: t('Тасбихат'), sub: t('Ар бир намаздан кийинки зикирлер'), to: '#/tasbihat' },
                { key: 'zikr', icon: CircleDot, label: t('Зикир'), sub: t('Санагыч, салават жана апталык план'), to: '#/zikr' },
                { key: 'calendar', icon: CalendarDays, label: t('Календарь'), sub: t('Орозо, күндүн пландары, майрамдар'), to: '#/calendar' },
                { key: 'qibla', icon: Compass, label: t('Кыбла'), sub: t('Кааба кайсы тарапта: {0}° · {1}', qibla, city.name), to: '#/qibla' }
            ]
        },
        ...(person ? [{
            title: t('Мен'), items: [
                { key: 'me', icon: ChartNoAxesColumn, label: t('Менин барагым'), sub: t('Жыйынтыгым, сүрөтүм, аккаунтум'), to: '#/house/me' },
                { key: 'house', icon: Home, label: person.houseName, sub: t('Үйүмдүн адамдары жана чаты'), to: '#/house' }
            ]
        }] : guest ? [{ title: t('Мен'), items: [{ key: 'account', icon: UserRound, label: t('Менин барагым'), sub: t('Эмне сакталат; чыгуу же өчүрүү'), to: '#/account' }] }] : []),
        ...(ctx.signedIn || linked ? [{
            title: t('Жамаат'), items: [
                ...(staff ? [{ key: 'results', icon: Trophy, label: t('Жыйынтыктар'), sub: t('Апта, үйлөр жана сезондун жыйынтыгы'), to: '#/overview' }] : []),
                ...(role === 'inspector' ? [{ key: 'tazalyk', icon: Sparkles, label: t('Тазалык'), sub: t('Үйлөрдү баалоо'), to: '#/overview' }] : []),
                ...(role !== 'inspector' ? [{ key: 'jamaat', icon: Users, label: t('Жамааттын жыйынтыгы'), sub: t('Үйлөрдүн жарышы жана бирге окулган Куран'), to: '#/jamaat' }] : []),
                ...(role === 'admin' ? [{ key: 'houses', icon: Home, label: t('Бардык үйлөр'), sub: t('Ар бир үй жана анын чаты'), to: '#/house' }] : []),
                { key: 'talk', icon: MessageCircle, label: t('Чаттар'), sub: unread > 0 ? t('{0} жаңы жеке кат', unread) : t('Жамааттын, капитандардын жана үйдүн чаты'), to: '#/chat', badge: unread }
            ]
        }] : [])
    ];
    // Everything else, as a short list.
    const more: Item[] = [
        ...(person ? [{ key: 'jattoo', icon: BookOpenCheck, label: t('Жаттоо жана пландар'), sub: '', to: '#/house/me?jattoo' }] : []),
        ...(tools ? tools.items : []),
        { key: 'install', icon: Download, label: t('Колдонмону орнотуу'), sub: '', to: '#/install' },
        { key: 'help', icon: CircleHelp, label: t('Кантип колдонуу керек'), sub: '', to: '#/help' },
        ...(role === 'admin' ? [{ key: 'check', icon: Settings2, label: t('Кирүүнү текшерүү'), sub: '', to: '#/kiruu' }] : [])
    ];
    const act = (it: Item) => { if (it.onClick) runAfterClose(it.onClick, onClose); else if (it.to) open(it.to); };

    const leave = async () => {
        setBusy(true);
        try { if (ctx.signedIn) await signOut(); else await signOutMember(); } catch { /* signed out anyway */ }
        onClose();
        go('#/today');
        window.location.reload();
    };

    const ownName = useDisplayName();
    const name = role === 'admin2' && ownName ? ownName : role === 'admin' || role === 'admin2' ? t('Админ') : role === 'inspector' && !person ? 'CL' : person?.name ?? guest?.name ?? (role === 'leader' && ctx.houseName ? t('{0} капитаны', ctx.houseName) : '');
    const sky = skyAt(city, now).phase;
    // Drawn at the top of the page, above every layer of whatever page opened it.
    return createPortal(
        <div className="fixed inset-0 z-[70] animate-fade-in" role="dialog" aria-modal="true" aria-label={t('Меню')}
            style={{ backgroundColor: 'color-mix(in oklab, #000 55%, transparent)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)' }}
            onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <aside className="nav-drawer">
                {/* Who is here: a card under the hour's sky; a tap opens one's own page. */}
                <header className={`nav-card sky-${sky}`} style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
                    <span className="nav-card-medallion" aria-hidden="true"><Medallion size={300} /></span>
                    <div className="nav-card-top">
                        <span className="inline-flex items-center gap-2" style={{ color: 'var(--gold)' }}><Mark size={24} solid /><span className="font-display text-[1.1rem]">tdJamaat</span></span>
                        <button onClick={onClose} aria-label={t('Жабуу')} className="nav-card-x"><X className="w-5 h-5" strokeWidth={1.3} /></button>
                    </div>
                    {role ? (
                        <div className="nav-card-who">
                            {(role === 'admin' || role === 'admin2') ? <span className="chat-admin-seal" style={{ width: 60, height: 60 }}><Mark size={32} /></span>
                                : role === 'inspector' && !person ? <span className="chat-cl-seal" style={{ width: 60, height: 60, fontSize: '1.15rem' }}>CL</span>
                                    : <Face name={name} url={photo} size={60} />}
                            <div className="min-w-0 flex-1">
                                {role === 'admin2' ? <OwnName name={ownName} shown={name} /> : <div className="font-display text-[1.6rem] leading-[1.05] truncate" style={{ color: 'var(--text-primary)' }}>{name}</div>}
                                <div className="nav-card-role">{ROLE_NAME[role]?.()}{person && role !== 'admin' ? ` · ${person.houseName}` : ''}</div>
                                {guest && <div className="nav-card-role truncate">{guest.email}</div>}
                            </div>
                        </div>
                    ) : (
                        <div className="nav-card-who is-guest">
                            <div className="min-w-0">
                                <div className="font-display text-[1.45rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{t('Сиз кире элексиз')}</div>
                                <div className="text-[0.84rem] mt-1" style={{ color: 'var(--text-secondary)' }}>{t('Баары кирбей эле иштейт. Google менен кирсеңиз, санагандарыңыз ар бир түзмөгүңүздө сакталат.')}</div>
                            </div>
                        </div>
                    )}
                    {myPage && <button onClick={() => open(myPage)} className="nav-card-go">{t('Менин барагым')}<ChevronRight className="w-3.5 h-3.5" /></button>}
                    {!role && <button onClick={() => open('#/overview')} className="nav-card-go is-in"><LogIn className="w-3.5 h-3.5" />{t('Кирүү')}</button>}
                </header>

                <nav className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
                    {groups.map(g => (
                        <section key={g.title} className="pt-5">
                            <h3 className="nav-group">{g.title}</h3>
                            <ul>
                                {g.items.map(it => (
                                    <li key={it.key}>
                                        <button onClick={() => act(it)} className="nav-row" aria-current={it.to === here ? 'page' : undefined}>
                                            <span className="nav-row-sign" aria-hidden="true"><it.icon className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /></span>
                                            <span className="min-w-0 flex-1">
                                                <span className="nav-row-l">{it.label}</span>
                                                <span className="nav-row-s">{it.sub}</span>
                                            </span>
                                            {it.badge ? <b className="nav-tile2-badge tabular">{it.badge}</b> : null}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                    {more.length > 0 && <h3 className="nav-group pt-6">{t('Дагы')}</h3>}
                    <ul className="nav-list is-after">
                        {more.map(it => (
                            <li key={it.key}>
                                <button onClick={() => act(it)} className="nav-list-row" aria-current={it.to && it.to === here ? 'page' : undefined}>
                                    <it.icon className="w-[1.05rem] h-[1.05rem] flex-shrink-0" strokeWidth={1.4} />
                                    <span className="flex-1 min-w-0 truncate">{it.label}</span>
                                    <ChevronRight className="w-4 h-4 flex-shrink-0 nav-list-go" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </nav>

                {/* The quiet foot: the language, and signing out. */}
                <footer className="nav-foot" style={{ paddingBottom: 'max(.8rem, env(safe-area-inset-bottom))' }}>
                    <LangSwitch className="nav-foot-lang" />
                    {role && (
                        <button onClick={leave} disabled={busy} className="nav-foot-out"><LogOut className="w-4 h-4" />{t('Чыгуу')}</button>
                    )}
                </footer>
            </aside>
        </div>,
        document.body
    );
};

/** The second admin's name: its own to change, whenever it likes. */
const OwnName: React.FC<{ name: string; shown: string }> = ({ name, shown }) => {
    const [edit, setEdit] = useState(false);
    const [v, setV] = useState(name);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const save = async () => {
        setBusy(true); setErr('');
        try { await saveDisplayName(v); setEdit(false); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
    };
    if (!edit) return (
        <button type="button" className="own-name" onClick={() => { setV(name); setEdit(true); }} title={t('Атымды өзгөртүү')}>
            <span className="font-display text-[1.75rem] leading-[1.05] truncate">{shown}</span>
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
