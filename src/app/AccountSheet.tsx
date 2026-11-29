// The menu of the everyday pages: three lines and the person's own face in
// the top bar. It opens a drawer that names every place in the app in plain
// words (what it is, not just its title), grouped the way people think about
// them: my day, my results, the jamaat, and the account itself.
import React, { useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, BookOpen, BookOpenCheck, ChartNoAxesColumn, CircleDot, CircleHelp, Clock3, Compass, Home, LogIn, LogOut, MessageCircle, Pencil, ScrollText, Settings2, Sparkles, CalendarDays, SunMedium, Trophy, UserRound, Users, X } from 'lucide-react';
import { t } from '../i18n';
import { Mark } from '../components/Ornament';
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
    const accountItem: Item = { key: 'account', icon: UserRound, label: t('Менин барагым'), sub: t('Эмне сакталат; чыгуу же өчүрүү'), to: '#/account' };
    const person = self ?? (linked ? { ...linked, via: 'google' as const } : null);
    const here = window.location.hash.split('?')[0];
    const open = (hash: string) => { onClose(); go(hash); };
    const staff = ctx.signedIn && role !== 'inspector';
    const unread = useDmUnread(!!ctx.signedIn || !!linked);

    const groups: Array<{ title: string; items: Item[]; grid?: boolean }> = [
        {
            title: t('Күн сайын'), grid: true, items: [
                { key: 'today', short: t('Күнүм'), icon: SunMedium, label: t('Менин күнүм'), sub: t('Кийинки намаз, бүгүнкү тасбихат жана окуу'), to: '#/today' },
                { key: 'namaz', short: t('Намаз'), icon: Clock3, label: t('Намаз убактылары'), sub: t('Бүгүнкү жана бул аптанын убактылары'), to: '#/namaz' },
                { key: 'quran', icon: BookOpen, label: t('Куран'), sub: t('Сүрөлөр, мусхаф жана мааниси'), to: '#/quran' },
                { key: 'tasbihat', icon: ScrollText, label: t('Тасбихат'), sub: t('Ар бир намаздан кийинки зикирлер'), to: '#/tasbihat' },
                { key: 'zikr', icon: CircleDot, label: t('Зикир'), sub: t('Санагыч: басып эле санай бериңиз'), to: '#/zikr' },
                { key: 'calendar', icon: CalendarDays, label: t('Календарь'), sub: t('Орозо, күндүн пландары, майрамдар'), to: '#/calendar' },
                { key: 'qibla', icon: Compass, label: t('Кыбла'), sub: t('Телефондун компасы менен'), to: '#/qibla' }
            ]
        },
        ...(person ? [{
            title: t('Мен'), items: [
                { key: 'me', icon: ChartNoAxesColumn, label: t('Менин барагым'), sub: linked ? t('Жыйынтыгым, сүрөтүм, аккаунтум') : t('Апта, сезон, сыйлыктар'), to: '#/house/me' },
                { key: 'jattoo', icon: BookOpenCheck, label: t('Жаттоо'), sub: t('Жаттаганым жана пландарым'), to: '#/house/me?jattoo' },
                { key: 'house', icon: Home, label: person.houseName, sub: t('Үйүмдүн адамдары жана чаты'), to: '#/house' },
            ]
        }] : guest ? [{ title: t('Мен'), items: [accountItem] }] : []),
        ...(tools ? [tools] : []),
        ...(ctx.signedIn || linked ? [{
            title: t('Жамаат'), items: [
                ...(staff ? [{ key: 'results', icon: Trophy, label: t('Жыйынтыктар'), sub: ctx.role === 'admin' ? t('Апта, үйлөр, сезон, админ куралдары') : ctx.role === 'admin2' ? t('Бардык үйлөрдүн апталары жана сезону') : t('Апта, үйлөр, сезон; сандарды ушул жерден киргизесиз'), to: '#/overview' }] : []),
                ...(role === 'inspector' ? [{ key: 'tazalyk', icon: Sparkles, label: t('Тазалык'), sub: t('Үйлөрдү баалоо'), to: '#/overview' }] : []),
                ...(role !== 'inspector' ? [{ key: 'jamaat', icon: Users, label: t('Жамааттын жыйынтыгы'), sub: t('Үйлөрдүн жарышы жана бирге окулган Куран'), to: '#/jamaat' }] : []),
                ...(role === 'admin' ? [{ key: 'houses', icon: Home, label: t('Бардык үйлөр'), sub: t('Ар бир үй жана анын чаты'), to: '#/house' }] : []),
                { key: 'talk', icon: MessageCircle, label: t('Чаттар'), sub: unread > 0 ? t('{0} жаңы жеке кат', unread) : t('Жамааттын, капитандардын жана үйдүн чаты'), to: '#/chat', dot: unread > 0 }
            ]
        }] : []),
        {
            title: t('Жардам'), items: [
                { key: 'install', icon: Download, label: t('Колдонмону орнотуу'), sub: t('Телефонго, планшетке же компьютерге'), to: '#/install' },
                { key: 'help', icon: CircleHelp, label: t('Кантип колдонуу керек'), sub: role === 'leader' || role === 'admin' ? t('Капитанга кадам-кадамы менен') : t('Кыскача, ар бир бөлүм эмне үчүн'), to: '#/help' },
                ...(role === 'admin' ? [{ key: 'check', icon: Settings2, label: t('Кирүүнү текшерүү'), sub: t('Google менен кирүү кадам-кадамы менен'), to: '#/kiruu' }] : [])
            ]
        }
    ];

    const leave = async () => {
        setBusy(true);
        try { if (ctx.signedIn) await signOut(); else await signOutMember(); } catch { /* signed out anyway */ }
        onClose();
        go('#/today');
        window.location.reload();
    };

    const ownName = useDisplayName();
    const name = role === 'admin2' && ownName ? ownName : role === 'admin' || role === 'admin2' ? t('Админ') : role === 'inspector' && !person ? 'CL' : person?.name ?? guest?.name ?? (role === 'leader' && ctx.houseName ? t('{0} капитаны', ctx.houseName) : '');
    // Drawn at the top of the page, above every layer of whatever page opened it.
    return createPortal(
        <div className="fixed inset-0 z-[70] animate-fade-in" role="dialog" aria-modal="true" aria-label={t('Меню')}
            style={{ backgroundColor: 'color-mix(in oklab, #000 55%, transparent)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)' }}
            onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <aside className="nav-drawer">
                <div className="flex items-center justify-between px-6 pt-4 pb-2" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
                    <span className="inline-flex items-center gap-2" style={{ color: 'var(--gold)' }}><Mark size={26} solid /><span className="font-display text-[1.15rem]">tdJamaat</span></span>
                    <button onClick={onClose} aria-label={t('Жабуу')} className="w-10 h-10 -mr-2 inline-flex items-center justify-center transition-colors hover:text-[var(--gold)]" style={{ color: 'var(--text-muted)' }}><X className="w-5 h-5" strokeWidth={1.3} /></button>
                </div>

                {/* Who is here */}
                {role ? (
                    <div className="nav-who">
                        {(role === 'admin' || role === 'admin2') ? <span className="chat-admin-seal" style={{ width: 64, height: 64 }}><Mark size={34} /></span>
                            : role === 'inspector' && !person ? <span className="chat-cl-seal" style={{ width: 64, height: 64, fontSize: '1.2rem' }}>CL</span>
                                : <Face name={name} url={photo} size={64} />}
                        <div className="min-w-0">
                            {role === 'admin2' ? <OwnName name={ownName} shown={name} /> : <div className="font-display text-[1.75rem] leading-[1.05] truncate" style={{ color: 'var(--text-primary)' }}>{name}</div>}
                            <div className="text-[0.82rem] mt-1" style={{ color: 'var(--text-muted)' }}>{ROLE_NAME[role]?.()}{person && role !== 'admin' ? ` · ${person.houseName}` : ''}</div>
                            {guest && <div className="text-[0.82rem] truncate" style={{ color: 'var(--text-muted)' }}>{guest.email}</div>}
                        </div>
                    </div>
                ) : (
                    <div className="nav-who">
                        <div className="min-w-0">
                            <div className="font-display text-[1.5rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{t('Сиз кире элексиз')}</div>
                            <div className="text-[0.85rem] mt-1" style={{ color: 'var(--text-muted)' }}>{t('Баары кирбей эле иштейт. Google менен кирсеңиз, санагандарыңыз ар бир түзмөгүңүздө сакталат.')}</div>
                            <button onClick={() => open('#/overview')} className="btn btn-primary mt-4"><LogIn className="w-4 h-4" />{t('Кирүү')}</button>
                        </div>
                    </div>
                )}

                <nav className="flex-1 overflow-y-auto overscroll-contain px-6 pb-4">
                    {groups.map(g => (
                        <section key={g.title} className={g.grid ? 'pt-4' : 'pt-6'}>
                            <h3 className="nav-group">{g.title}</h3>
                            {g.grid ? (
                                // The everyday pages: signs in a grid, read at a glance.
                                <ul className="nav-tiles">
                                    {g.items.map(it => {
                                        const current = !!it.to && it.to === here;
                                        return (
                                            <li key={it.key}>
                                                <button onClick={() => it.to && open(it.to)} className="nav-tile" aria-current={current ? 'page' : undefined} title={it.sub}>
                                                    <i aria-hidden="true"><it.icon className="w-[1.2rem] h-[1.2rem]" strokeWidth={1.3} /></i>
                                                    <span>{it.short ?? it.label}</span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                // The rest: a table of contents, a dotted leader to its mark.
                                <ul className="nav-toc">
                                    {g.items.map(it => {
                                        const current = !!it.to && it.to.split('?')[0] === here && !it.to.includes('?') && it.key !== 'tazalyk';
                                        return (
                                            <li key={it.key}>
                                                <button onClick={() => { if (it.onClick) runAfterClose(it.onClick, onClose); else if (it.to) open(it.to); }} className={`nav-toc-row ${current ? 'is-here' : ''}`} aria-current={current ? 'page' : undefined} title={it.sub} aria-description={it.sub}>
                                                    <span className="nav-toc-l">{it.label}</span>
                                                    <span className="nav-toc-lead" aria-hidden="true" />
                                                    {it.dot ? <span className="nav-toc-new">{t('жаңы')}</span> : <i className="nav-toc-gem" aria-hidden="true" />}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    ))}
                </nav>

                {role && (
                    <div className="px-6 pt-3" style={{ borderTop: '1px solid var(--border)', paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
                        <button onClick={leave} disabled={busy} className="w-full h-11 inline-flex items-center justify-center gap-2 text-[0.72rem] tracking-[0.2em] uppercase transition-opacity hover:opacity-80" style={{ color: 'var(--danger)' }}>
                            <LogOut className="w-4 h-4" />{t('Аккаунттан чыгуу')}
                        </button>
                    </div>
                )}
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
