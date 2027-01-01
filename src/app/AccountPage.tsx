import { errText } from '../utils/errText';
import { GoogleButton } from '../components/GoogleButton';
import React, { Suspense, lazy, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { ArrowRight, Check, CloudOff, KeyRound, Loader2, LogOut, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import type { Theme } from '../theme';
import { figure, LANGS, getLang, setLang, t } from '../i18n';
import { disableNotify, enableNotify, notifySupported, useNotifyState } from './notify';
import { withReload } from '../lazyLoad';
import { AppFrame } from './AppFrame';
import { AppContext } from './context';
import { go } from './route';
import { loadPractice, pagesCount } from './practice';
import { hiddenStats, setStatHidden } from '../utils/statsPref';
import type { StatSpot } from '../utils/statsPref';
import { LOCAL_EVENT } from '../utils/localEvent';
import { loadMarks, loadLastRead } from './quranStore';
import { Mark } from '../components/Ornament';
import { loadZikr } from '../utils/zikr';
import { loadCity } from '../utils/city';
import { docsOf, loadCalendar } from './fasting';
import { setDisplayName, setNewPassword } from '../services/authService';
import type { GoogleUser } from '../services/memberService';
import { googleSession, signInWithGoogle, signOutMember } from '../services/memberService';
import { cloudStatus, deleteMyAccount, onCloudStatus, syncCloud } from '../services/cloudStore';

const CitySheet = lazy(withReload(() => import('../components/CitySheet').then(m => ({ default: m.CitySheet }))));

const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : '');

const useHeld = () => {
    const zikr = loadZikr(), practice = loadPractice(), last = loadLastRead();
    const counts = Object.values(zikr.days).reduce((s, d) => s + Object.values(d).reduce((a, n) => a + n, 0), 0);
    const tasbihat = Object.values(practice.tasbihat).reduce((s, d) => s + d.length, 0);
    const pages = Object.keys({ ...practice.pages, ...practice.again }).reduce((s, k) => s + pagesCount(practice, k), 0);
    const cal = loadCalendar();
    const fasts = Object.values(cal.fasts).filter(f => f.s === 'kept').length;
    return { counts, tasbihat, pages, last, marks: loadMarks().length, notes: docsOf(cal).length, fasts };
};

const GuestGate: React.FC = () => {
    const held = useHeld();
    const nums: Array<[string, number]> = [[t('Зикир'), held.counts], [t('Тасбихат'), held.tasbihat], [t('Куран, бет'), held.pages]];
    return (
        <section className="chat-gate acct-gate">
            <span className="chat-gate-mark" aria-hidden="true"><Mark size={44} /></span>
            <h2 className="font-display">{t('Белгилегениңиз жоголбосун')}</h2>
            <div className="acct-gate-nums" aria-label={t('Ушул түзмөктө')}>
                <span className="acct-gate-k eyebrow">{t('Ушул түзмөктө')}</span>
                <div>{nums.map(([k, n]) => <span key={k}><b className="font-display tabular">{figure(n)}</b><small>{k}</small></span>)}</div>
            </div>
            <p>{t('Азыр баары ушул телефондо гана.')}</p>
            <span className="acct-gsi"><GoogleButton label={t('Google менен улантуу')} onClick={() => { signInWithGoogle('#/account').catch(() => undefined); }} /></span>
            <a href="#/overview" className="chat-gate-alt">{t('Email менен кирүү')}</a>
        </section>
    );
};

const statRows = (): Array<[StatSpot, string, string]> => [
    ['day', t('Менин күнүм'), t('Апта жана календарь')],
    ['zikr', t('Зикир'), t('Апта, ай жана жалпы сан')],
    ['tasbihat', t('Тасбихат'), t('Аптанын тору')]
];

const StatsSwitches: React.FC = () => {
    const [hidden, setHidden] = useState(hiddenStats);
    useEffect(() => {
        const on = () => setHidden(hiddenStats());
        window.addEventListener(LOCAL_EVENT, on);
        window.addEventListener('tdjamaat-cloud', on);
        return () => { window.removeEventListener(LOCAL_EVENT, on); window.removeEventListener('tdjamaat-cloud', on); };
    }, []);
    return (
        <>
            <div className="acct-box"><h3 className="acct-h"><span>{t('Статистика')}</span></h3>
            <p className="acct-lead">{t('Санактарсыз окугуңуз келсе, ушул жерден өчүрүңүз. Белгилегениңиз баары бир сакталат.')}</p>
            {statRows().map(([spot, name, what]) => {
                const on = !hidden.has(spot);
                return (
                    <div key={spot} className="acct-set-row">
                        <span className="acct-set-k">{name}</span>
                        <span className="acct-set-v">{what}</span>
                        <button type="button" className="acct-switch" role="switch" aria-checked={on} aria-label={`${t('Статистика')}: ${name}`} onClick={() => setStatHidden(spot, on)}><i /></button>
                    </div>
                );
            })}
            </div>
        </>
    );
};

export const AccountSection: React.FC<{ linked: boolean; email?: string | null }> = ({ linked, email }) => {
    const status = useSyncExternalStore(onCloudStatus, cloudStatus);
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [city, setCity] = useState(false);
    const [cityName, setCityName] = useState(() => loadCity().name);
    const notifying = useNotifyState();
    const [notifyAsked, setNotifyAsked] = useState(false);
    const held = useHeld();
    const leave = async () => { setBusy(true); await signOutMember().catch(() => undefined); go('#/today'); window.location.reload(); };
    const remove = async () => {
        setBusy(true); setErr('');
        try { await deleteMyAccount(); go('#/today'); window.location.reload(); }
        catch (e) { setErr(errText(e)); setBusy(false); }
    };
    const statusLine = status.state === 'saving' ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />{t('Сакталууда…')}</>
        : status.state === 'saved' ? <><Check className="w-3.5 h-3.5" />{t('Сакталды · {0}', time(status.at))}</>
            : status.state === 'offline' ? <><CloudOff className="w-3.5 h-3.5" />{t('Интернет жок, кийин сакталат')}</>
                : status.state === 'off' ? <><CloudOff className="w-3.5 h-3.5" />{t('Күйгүзүлө элек')}</>
                    : <span>—</span>;
    const kept: Array<[string, string]> = [
        [t('Зикир'), held.counts ? figure(held.counts) : ''],
        [t('Тасбихат'), held.tasbihat ? t('{0} намаздан кийин', held.tasbihat) : ''],
        [t('Куран'), held.pages ? t('{0} бет окулду', held.pages) : ''],
        [t('Белгилер'), held.marks ? String(held.marks) : ''],
        [t('Жазмалар'), held.notes ? String(held.notes) : ''],
        [t('Орозо'), held.fasts ? t('{0} күн', held.fasts) : '']
    ].filter((r): r is [string, string] => !!r[1]);
    const lang = getLang();
    return (
        <section id="account" className="acct-section acct-ledger">
            <div className="acct-box"><h3 className="acct-h"><span>{t('Аккаунт')}</span></h3>
            {email && <div className="acct-set-row"><span className="acct-set-k">{t('Дарек')}</span><span className="acct-set-v">{email}</span></div>}
            <div className="acct-set-row">
                <span className="acct-set-k">{t('Сактоо')}</span>
                <span className="acct-set-v acct-status" data-state={status.state}>{statusLine}</span>
                <button type="button" onClick={() => { syncCloud().catch(() => undefined); }} disabled={status.state === 'saving'} aria-label={t('Азыр сактоо')} title={t('Азыр сактоо')}><RefreshCw className="w-4 h-4" /></button>
            </div>
            </div>

            <div className="acct-box"><h3 className="acct-h"><span>{t('Ушул түзмөктө')}</span></h3>
            <div className="acct-set-row">
                <span className="acct-set-k">{t('Тил')}</span>
                <span className="acct-set-v acct-langs" role="radiogroup" aria-label={t('Тил')}>
                    {LANGS.map(l => <button key={l.id} type="button" role="radio" aria-checked={lang === l.id} data-on={lang === l.id || undefined} onClick={() => setLang(l.id)}>{l.name}</button>)}
                </span>
            </div>
            <div className="acct-set-row">
                <span className="acct-set-k">{t('Шаар')}</span>
                <span className="acct-set-v">{cityName}</span>
                <button type="button" onClick={() => setCity(true)} aria-label={t('Шаарды алмаштыруу')} title={t('Шаарды алмаштыруу')}><Pencil className="w-4 h-4" /></button>
            </div>
            {notifySupported() && (
                <div className="acct-set-row">
                    <span className="acct-set-k">{t('Билдирүү')}</span>
                    <span className="acct-set-v">{notifying ? t('Жаңы кабарлар келип турат') : notifyAsked && typeof Notification !== 'undefined' && Notification.permission === 'denied' ? t('Браузердин жөндөөсүндө өчүк') : t('Өчүк')}</span>
                    <button type="button" className="acct-switch" role="switch" aria-checked={notifying} aria-label={t('Билдирүү')}
                        onClick={async () => { if (notifying) disableNotify(); else { setNotifyAsked(true); await enableNotify(); } }}><i /></button>
                </div>
            )}
            </div>

            <StatsSwitches />

            <div className="acct-box"><h3 className="acct-h"><span>{t('Сакталгандар')}</span></h3>
            {kept.length === 0
                ? <p className="acct-empty">{t('Азырынча эч нерсе жок.')}</p>
                : kept.map(([k, v]) => <div key={k} className="acct-set-row is-quiet"><span className="acct-set-k">{k}</span><span className="acct-set-v tabular">{v}</span></div>)}
            {held.last && <div className="acct-set-row is-quiet"><span className="acct-set-k">{t('Акыркы аят')}</span><span className="acct-set-v">{t('{0}, {1}-аят', held.last.name, held.last.ayah)}</span></div>}
            </div>
            <p className="acct-privacy">
                {linked ? t('Муну сиз гана көрөсүз. Салават, зикир, тасбихат жана Куран сандарыңыз капитаныңызга да барат.') : t('Мунун баарын сиз гана көрөсүз, капитан да, админ да көрбөйт.')}
            </p>
            <div className="mt-6 acct-out-actions">
                <button onClick={leave} disabled={busy} className="acct-action"><LogOut className="w-4 h-4" />{t('Аккаунттан чыгуу')}</button>
                {!linked && (!asking ? (
                    <button onClick={() => setAsking(true)} disabled={busy} className="acct-action is-danger"><Trash2 className="w-4 h-4" />{t('Аккаунтту өчүрүү')}</button>
                ) : (
                    <div className="acct-confirm" role="alertdialog" aria-label={t('Аккаунтту өчүрүү')}>
                        <p>{t('Аккаунт жана анда сакталгандардын баары өчөт. Бул түзмөктөгү көчүрмө калат. Кайтарып болбойт.')}</p>
                        <div className="flex flex-wrap gap-3 mt-4">
                            <button onClick={remove} disabled={busy} className="btn btn-danger">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}{t('Ооба, өчүрүү')}</button>
                            <button onClick={() => setAsking(false)} disabled={busy} className="btn btn-ghost">{t('Жок')}</button>
                        </div>
                        {err && <p className="mt-3 text-[0.85rem]" style={{ color: 'var(--danger)' }}>{err}</p>}
                    </div>
                ))}
            </div>
            {linked && <p className="text-center text-[0.8rem] italic mt-2" style={{ color: 'var(--text-muted)' }}>{t('Жамааттын мүчөсүнүн аккаунтун админ гана өчүрө алат.')}</p>}
            {city && <Suspense fallback={null}><CitySheet onClose={() => setCity(false)} onCityChange={c => setCityName(c.name)} /></Suspense>}
        </section>
    );
};

export const AccountPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const { member, signedIn } = useContext(AppContext);
    const [who, setWho] = useState<GoogleUser | null>(member?.status === 'unlinked' ? member : null);
    const linked = member?.status === 'linked';
    const personal = member?.status === 'unlinked';
    useEffect(() => { if (linked) go('#/house/me?account'); }, [linked]);
    useEffect(() => { if (personal) googleSession().then(setWho).catch(() => undefined); }, [personal]);

    return (
        <AppFrame page="account" title={t('Менин барагым')} theme={theme} onToggleTheme={onToggleTheme}>
            <div className="max-w-[40rem] mx-auto pt-8">
                {!personal ? (
                    signedIn ? (
                        <section className="acct-out text-center">
                            <p className="font-display text-[1.6rem] leading-snug" style={{ color: 'var(--text-primary)' }}>{t('Бул бет Google аккаунттары үчүн.')}</p>
                        </section>
                    ) : <GuestGate />
                ) : (
                    <>
                        <header className="acct-who">
                            {who?.photo ? <img src={who.photo} alt="" referrerPolicy="no-referrer" className="acct-face" /> : <span className="acct-face acct-initial font-display" aria-hidden="true">{(who?.name ?? '·').slice(0, 1).toUpperCase()}</span>}
                            <div className="min-w-0">
                                <h2 className="font-display text-[2.1rem] leading-tight" style={{ color: 'var(--text-primary)' }}>{who?.name ?? ''}</h2>
                                <div className="acct-mail">{who?.email}</div>
                            </div>
                        </header>
                        <button type="button" className="acct-join row-link" onClick={() => go('#/house')}>
                            <span className="acct-join-gem" aria-hidden="true" />
                            <span className="flex-1 min-w-0 text-left">
                                <b className="font-display">{t('Жамааттын мүчөсүсүзбү?')}</b>
                                <small>{t('Капитаныңыз дарегиңизди жазса, үйүңүз жана жыйынтыктарыңыз ушул аккаунтта ачылат.')}</small>
                            </span>
                            <ArrowRight className="w-4 h-4 flex-shrink-0" />
                        </button>
                        {who && <AccountSettings who={who} onName={name => setWho({ ...who, name })} />}
                        <div className="mt-6"><AccountSection linked={false} /></div>
                    </>
                )}
            </div>
        </AppFrame>
    );
};

const AccountSettings: React.FC<{ who: GoogleUser; onName: (n: string) => void }> = ({ who, onName }) => {
    const [open, setOpen] = useState<'' | 'name' | 'pass'>('');
    const [name, setName] = useState(who.name);
    const [pass, setPass] = useState('');
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const run = async (fn: () => Promise<void>, ok: string) => {
        setBusy(true); setMsg(null);
        try { await fn(); setMsg({ ok: true, text: ok }); setOpen(''); setPass(''); }
        catch (e) { setMsg({ ok: false, text: errText(e) }); }
        setBusy(false);
    };
    const email = who.provider === 'email';
    return (
        <section className="acct-set" aria-label={t('Жөндөөлөр')}>
            <div className="acct-set-row">
                <span className="acct-set-k">{t('Аты')}</span>
                {open === 'name' ? (
                    <form className="acct-set-form" onSubmit={e => { e.preventDefault(); if (name.trim()) run(async () => { await setDisplayName(name); onName(name.trim()); }, t('Сакталды')); }}>
                        <input value={name} onChange={e => setName(e.target.value)} maxLength={40} autoFocus aria-label={t('Аты')} />
                        <button type="submit" disabled={busy || !name.trim()}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}</button>
                    </form>
                ) : <><span className="acct-set-v">{who.name}</span><button type="button" onClick={() => setOpen('name')} aria-label={t('Атты өзгөртүү')}><Pencil className="w-4 h-4" /></button></>}
            </div>
            <div className="acct-set-row">
                <span className="acct-set-k">{t('Кирүү')}</span>
                <span className="acct-set-v">{email ? t('Email жана сыр сөз') : 'Google'}</span>
                {email && open !== 'pass' && <button type="button" onClick={() => setOpen('pass')} aria-label={t('Сыр сөздү өзгөртүү')} title={t('Сыр сөздү өзгөртүү')}><KeyRound className="w-4 h-4" /></button>}
            </div>
            {open === 'pass' && (
                <form className="acct-set-form is-wide" onSubmit={e => { e.preventDefault(); if (pass.length >= 8) run(() => setNewPassword(pass), t('Жаңы сыр сөз сакталды')); }}>
                    <input type="password" autoComplete="new-password" value={pass} onChange={e => setPass(e.target.value)} placeholder={t('Жаңы сыр сөз, кеминде 8 белги')} autoFocus aria-label={t('Жаңы сыр сөз')} />
                    <button type="submit" disabled={busy || pass.length < 8}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}</button>
                </form>
            )}
            {msg && <p className="acct-set-msg" data-ok={msg.ok || undefined} role="status">{msg.text}</p>}
        </section>
    );
};
