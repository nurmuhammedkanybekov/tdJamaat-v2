import React, { useEffect, useState } from 'react';
import { basmalaOf, loadSurah } from '../app/quranData';
import { ArrowLeft, BookOpen, Check, CircleDot, Eye, EyeOff, Loader2, Moon, ScrollText, Sun, SunMedium } from 'lucide-react';
import { resendConfirmation, sendPasswordReset, signInStaff, signInWithEmail, signUpWithEmail } from '../services/authService';
import type { Theme } from '../theme';
import { Corners, Horn, Mark, Medallion, Tunduk } from './Ornament';
import { signInWithGoogle } from '../services/memberService';
import { HornBand, SkyLayer, StarField } from './motion';
import { skyAt } from '../utils/sky';
import { loadCity } from '../utils/city';
import { PRAYER_NAMES, clock, nextPrayer, prayerTimes } from '../utils/prayer';
import { Arch } from './Arch';
import { t } from '../i18n';
import { checkEmail, cleanEmail } from '../utils/email';
import { inAppBrowser, isIos } from '../utils/inApp';
import { LangSwitch } from './LangSwitch';

// The site is private, and so is this page: it says nothing about the
// jamaat, its houses or who keeps it. Anyone can make a personal account; a
// jamaat account is signed in with the login (or email) given to its owner.
type Mode = 'member' | 'staff';
const MODE_KEY = 'tdjamaat-login-mode';
const LAST_LOGIN = 'tdjamaat-login-name';

const readLastLogin = () => { try { return localStorage.getItem(LAST_LOGIN) ?? localStorage.getItem('tdjamaat-login-house') ?? ''; } catch { return ''; } };

/** The four doors open to anyone, each with what is there now. */
const OPEN_DOORS = () => {
    const city = loadCity(), now = new Date();
    const next = nextPrayer(city, now);
    // the prayer whose tasbihat is read now: the latest begun (before Fajr, last night's Isha)
    const times = prayerTimes(city, now);
    const said = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).filter(k => times[k] <= now).pop() ?? 'isha';
    return [
        { href: '#/today', label: t('Күнүм'), Icon: SunMedium, line: `${PRAYER_NAMES[next.key]} ${clock(next.at, city.tz)}` },
        { href: '#/quran', label: t('Куран'), Icon: BookOpen, line: t('604 бет') },
        { href: '#/tasbihat', label: t('Тасбихат'), Icon: ScrollText, line: PRAYER_NAMES[said] },
        { href: '#/zikr', label: t('Зикир'), Icon: CircleDot, line: '33 · 33 · 34' }
    ];
};

export const LoginScreen: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const [mode, setMode] = useState<Mode>(() => {
        // The tab chosen last time on this phone; a new visitor is most likely a member.
        try { const m = localStorage.getItem(MODE_KEY); if (m === 'member') return m; if (m) return 'staff'; } catch { /* not critical */ }
        return 'member';
    });
    const sky = skyAt(loadCity(), new Date());
    const [basmala, setBasmala] = useState('');
    useEffect(() => { loadSurah(1).then(f => setBasmala(basmalaOf(f))).catch(() => undefined); }, []);
    const [login, setLogin] = useState(readLastLogin);
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    // The personal door: sign in, create an account, or ask for a new password.
    const [step, setStep] = useState<'in' | 'up' | 'forgot'>('in');
    const [name, setName] = useState('');
    const [email, setEmail] = useState(() => { const l = readLastLogin(); return l.includes('@') ? l : ''; });
    const [notice, setNotice] = useState('');
    // A suggested address ("gmail.con" → "gmail.com"), applied with one tap.
    const [fix, setFix] = useState('');
    const [linkCopied, setLinkCopied] = useState(false);
    const webview = inAppBrowser();

    const switchMode = (next: Mode) => { setMode(next); setError(''); setNotice(''); try { localStorage.setItem(MODE_KEY, next); } catch { /* not critical */ } };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (loading) return;
        setError('');
        if (!login.trim()) { setError(t('Email же логинди жазыңыз')); return; }
        if (!password) { setError(t('Сыр сөздү жазыңыз')); return; }
        setLoading(true);
        try {
            await signInStaff(login, password, []);
            try { localStorage.setItem(LAST_LOGIN, login.trim()); } catch { /* not critical */ }
            // The auth listener in the app shell takes it from here.
        } catch (err) {
            // Only a credentials rejection means "wrong password" — a network
            // failure must not send someone retyping a password that was right.
            const message = err instanceof Error ? err.message : '';
            const status = (err as { status?: number })?.status;
            setError(/invalid login credentials/i.test(message)
                ? t('Email, логин же сыр сөз туура эмес')
                : status === 429 || /too many|rate limit/i.test(message)
                    ? t('Аракет өтө көп болду. Бир мүнөттөн кийин кайра аракет кылыңыз.')
                    : t('Кирүү мүмкүн болгон жок: {0}', message || t('интернетти текшериңиз')));
            setLoading(false);
        }
    };

    const failText = (err: unknown) => {
        const message = err instanceof Error ? err.message : '';
        const status = (err as { status?: number })?.status;
        if (/invalid login credentials/i.test(message)) return t('Email же сыр сөз туура эмес. Мурда Google менен киргенсиз болсо, жогорудагы Google баскычын басыңыз.');
        if (/email not confirmed/i.test(message)) return t('Email али ырастала элек. Катыңыздагы шилтемени ачыңыз.');
        if (status === 429 || /too many|rate limit/i.test(message)) return t('Аракет өтө көп болду. Бир мүнөттөн кийин кайра аракет кылыңыз.');
        return t('Кирүү мүмкүн болгон жок: {0}', message || t('интернетти текшериңиз'));
    };
    // What may follow an answer: a link sent again, or the way to a password.
    const [follow, setFollow] = useState<'' | 'resend'>('');
    const personal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (loading) return;
        setError(''); setNotice(''); setFollow('');
        const addr = email.trim();
        // Someone of the jamaat who typed "admin" or a house's name here: let
        // the staff sign-in take it, rather than say "that is not an email".
        if (step === 'in' && addr && !addr.includes('@')) {
            if (!password) { setError(t('Сыр сөздү жазыңыз')); return; }
            setLoading(true);
            try { await signInStaff(addr, password, []); try { localStorage.setItem(LAST_LOGIN, addr); localStorage.setItem(MODE_KEY, 'staff'); } catch { /* not critical */ } }
            catch (err) { setError(/invalid login credentials/i.test(err instanceof Error ? err.message : '') ? t('Email, логин же сыр сөз туура эмес') : failText(err)); setLoading(false); }
            return;
        }
        const checked = checkEmail(addr);
        setFix('');
        if (!checked.ok) {
            setError(checked.reason === 'letters' ? t('Дарек латын тамгалары менен жазылат') : checked.reason === 'typo' ? t('Ушуну айткансызбы:') : t('Email туура эмес жазылды'));
            if (checked.fix) setFix(checked.fix);
            return;
        }
        const clean = checked.email;
        if (step !== 'forgot' && password.length < (step === 'up' ? 8 : 1)) { setError(step === 'up' ? t('Сыр сөз кеминде 8 белги болсун') : t('Сыр сөздү жазыңыз')); return; }
        setLoading(true);
        try {
            if (step === 'in') {
                await signInWithEmail(clean, password);
                try { localStorage.setItem(LAST_LOGIN, clean); } catch { /* not critical */ }
                return; // the app shell takes it from here; the button keeps spinning
            }
            if (step === 'up') {
                const r = await signUpWithEmail(clean, password, name);
                if (!r.signedIn) { setNotice(t('Катка шилтеме жөнөтүлдү: {0}. Аны ачсаңыз, аккаунтуңуз даяр болот.', clean)); setFollow('resend'); }
                else return;
            } else { await sendPasswordReset(clean); setNotice(t('Сыр сөздү жаңылоо шилтемеси {0} дарегине жөнөтүлдү.', clean)); }
        } catch (err) {
            const message = err instanceof Error ? err.message : '';
            const code = (err as { code?: string })?.code;
            if (step === 'up' && (code === 'user_already_exists' || /already registered|already been registered|already exists/i.test(message))) {
                // They have an account already: take them to signing in, the
                // address kept, and say how in plain words.
                setStep('in'); setPassword('');
                setNotice(t('Бул email менен аккаунтуңуз мурдатан бар. Сыр сөзүңүз менен кириңиз. Google менен ачкан болсоңуз, Google баскычын басыңыз; сыр сөздү унутсаңыз, жаңысын коюңуз.'));
            } else {
                setError(failText(err));
                if (/email not confirmed/i.test(message)) setFollow('resend');
            }
        }
        setLoading(false);
    };
    const resend = async () => {
        setLoading(true); setError('');
        try { await resendConfirmation(cleanEmail(email)); setNotice(t('Шилтеме кайра жөнөтүлдү: {0}. Спам папкасын да караңыз.', cleanEmail(email))); setFollow(''); }
        catch (err) { setError(failText(err)); }
        setLoading(false);
    };

    const iconBtn = 'w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors hover:text-[var(--gold)]';

    return (
        <main className="hero login-sky lg-main min-h-[100dvh] flex flex-col page-gutter overflow-hidden" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))', paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
            {/* The same sky as the day page: tinted by the hour, stars at night. */}
            <SkyLayer phase={sky.phase} progress={sky.progress} />
            <StarField count={120} />
            {/* On a wide screen the sides hold two great medallions turning very
                slowly, half in view: the page framed, not empty. */}
            <span className="lg-side is-l" aria-hidden="true"><Medallion size={720} className="spin-slow" /></span>
            <span className="lg-side is-r" aria-hidden="true"><Medallion size={720} className="spin-slow" /></span>
            <div className="flex items-center h-12 sm:h-14 gap-1" style={{ color: 'var(--text-secondary)' }}>
                <a href="#/today" className="flex-1 inline-flex items-center gap-2 text-[0.7rem] tracking-[0.2em] uppercase transition-colors hover:text-[var(--gold)]">
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />{t('Менин күнүм')}
                </a>
                <LangSwitch className={`${iconBtn} text-[0.72rem] font-semibold tracking-[0.16em]`} />
                <button onClick={onToggleTheme} aria-label={theme === 'dark' ? t('Жарык тема') : t('Караңгы тема')} className={iconBtn}>
                    {theme === 'dark' ? <Sun className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} /> : <Moon className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} />}
                </button>
            </div>

            <div className="flex-1 flex flex-col items-center pb-2 sm:pb-4">
                {/* Three bands, top to bottom: the name in the open sky (it takes all
                    the height left over, so on a tall phone the card and the open
                    pages settle low, near the hand), the card, the open pages. */}
                <div className="lg-stage w-full max-w-[25rem] flex-1 flex flex-col animate-fade-up">
                    <div className="lg-brand">
                        {/* A large ornament turning very slowly behind the mark, and a soft light. */}
                        <span aria-hidden="true" className="lg-brand-orn">
                            <Medallion size={400} className="spin-slow" style={{ color: 'var(--gold)', opacity: 0.13 }} />
                        </span>
                        <span className="hero-glow" aria-hidden="true" style={{ width: '26rem' }} />
                        <Mark size={54} className="pop-in lg-mark" style={{ color: 'var(--gold)' }} />
                        <div className="lg-name font-display leading-none gold-sheen">tdJamaat</div>
                        {/* The Bismillah, as the Qur'an page has it: the first verse of al-Fatiha in the
                            King Fahd Complex's text (stored as received), in its own typeface. */}
                        {basmala ? <p dir="rtl" lang="ar" className="lg-basmala quran-text">{basmala}</p> : <p className="lg-tag eyebrow" aria-hidden="true">&nbsp;</p>}
                    </div>

                    {/* One card, two doors: the personal one (anyone) and the jamaat's (its own logins). */}
                    <section className="relative mb-0 card card-pad login-card lg-card" style={{ boxShadow: 'var(--shadow-lift)' }}>
                        <Corners inset={6} size={22} />
                        {/* An embroidered hem, a medallion watermark and a light that crosses once. */}
                        <span className="lg-hem" aria-hidden="true"><HornBand /></span>
                        <span className="lg-water" aria-hidden="true"><Medallion size={420} /></span>
                        <span className="lg-sweep" aria-hidden="true" />
                        <div className="lg-doors" role="tablist" aria-label={t('Ким катары кирүү')}>
                            <button type="button" role="tab" aria-selected={mode === 'member'} data-on={mode === 'member' || undefined} onClick={() => switchMode('member')}>
                                <span className="lg-crest"><Tunduk size={34} strokeWidth={2} /></span>
                                <b className="font-display">{t('Жеке')}</b><small>{t('ар бир адам үчүн')}</small>
                                <span className="lg-horn"><Horn size={30} strokeWidth={3.4} /></span>
                            </button>
                            <i aria-hidden="true" />
                            <button type="button" role="tab" aria-selected={mode === 'staff'} data-on={mode === 'staff' || undefined} onClick={() => switchMode('staff')}>
                                <span className="lg-crest"><Mark size={34} /></span>
                                <b className="font-display">{t('Жамаат')}</b><small>{t('жамааттын аккаунту')}</small>
                                <span className="lg-horn"><Horn size={30} strokeWidth={3.4} /></span>
                            </button>
                        </div>

                        {mode === 'member' ? (
                            <form onSubmit={personal} noValidate className="lg-form">
                                {step !== 'forgot' && webview && (
                                    <div className="lg-webview" role="note">
                                        <p>{t('Бул бет Telegram, WhatsApp же Instagram\'дын ичинде ачылып турат: Google бул жерде кирүүгө уруксат бербейт. Сайтты {0}\'де ачыңыз (⋯ меню → «{1}»), же төмөндө email менен кириңиз.', isIos() ? 'Safari' : 'Chrome', isIos() ? 'Open in Safari' : 'Open in Chrome')}</p>
                                        <button type="button" onClick={() => { navigator.clipboard?.writeText(window.location.origin).then(() => setLinkCopied(true)).catch(() => undefined); }}>{linkCopied ? t('Көчүрүлдү') : t('Шилтемени көчүрүү')}</button>
                                    </div>
                                )}
                                {step !== 'forgot' && (<>
                                    <button type="button" onClick={() => { setLoading(true); signInWithGoogle().catch(err => { setLoading(false); setError(t('Кирүү мүмкүн болгон жок: {0}', err instanceof Error ? err.message : String(err))); }); }} disabled={loading} className="btn gsi-btn">
                                        <svg className="gsi-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>{t('Google менен кирүү')}</span>
                                    </button>
                                    <div className="lg-or" aria-hidden="true"><span>{t('же email менен')}</span></div>
                                </>)}
                                {step === 'up' && (
                                    <label className="lg-field"><span>{t('Атыңыз')}</span><input type="text" autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={40} /></label>
                                )}
                                <label className="lg-field"><span>Email</span><input type={step === 'in' ? 'text' : 'email'} inputMode="email" autoComplete={step === 'in' ? 'username' : 'email'} autoCapitalize="none" spellCheck={false} value={email} onChange={e => { setEmail(e.target.value); setError(''); setFix(''); }} placeholder="siz@gmail.com" /></label>
                                {step !== 'forgot' && (
                                    <label className="lg-field">
                                        <span>{t('Сыр сөз')}{step === 'up' && <em>{t('кеминде 8 белги')}</em>}</span>
                                        <span className="relative block">
                                            <input type={showPassword ? 'text' : 'password'} autoComplete={step === 'up' ? 'new-password' : 'current-password'} value={password} onChange={e => { setPassword(e.target.value); setError(''); }} />
                                            <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? t('Сыр сөздү жашыруу') : t('Сыр сөздү көрсөтүү')} className="lg-eye">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                                        </span>
                                    </label>
                                )}
                                {error && <p id="login-error" role="alert" className="lg-error">{error}{fix && <button type="button" className="lg-fix" onClick={() => { setEmail(fix); setFix(''); setError(''); }}>{fix}</button>}</p>}
                                {notice && <p role="status" className="lg-notice"><Check className="w-4 h-4 flex-shrink-0" />{notice}</p>}
                                {follow === 'resend' && <button type="button" className="lg-resend" onClick={resend} disabled={loading}>{t('Шилтеме келген жокпу? Кайра жөнөтүү')}</button>}
                                <button type="submit" disabled={loading} className="btn btn-primary w-full" style={{ minHeight: '3rem' }}>
                                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                                    {step === 'in' ? t('Кирүү') : step === 'up' ? t('Аккаунт ачуу') : t('Шилтеме жөнөтүү')}
                                </button>
                                <div className="lg-links">
                                    {step === 'in' ? <>
                                        <button type="button" onClick={() => { setStep('up'); setError(''); setNotice(''); setFollow(''); }}>{t('Жаңы аккаунт ачуу')}</button>
                                        <button type="button" onClick={() => { setStep('forgot'); setError(''); setNotice(''); setFollow(''); }}>{t('Сыр сөздү унуттуңузбу?')}</button>
                                    </> : <button type="button" onClick={() => { setStep('in'); setError(''); setNotice(''); setFollow(''); }}>{t('Аккаунтум бар: кирүү')}</button>}
                                </div>
                                <p className="lg-note">{t('Зикир, Куран жана календарыңыз аккаунтта сакталат.')}</p>
                            </form>
                        ) : (
                            <form onSubmit={handleSubmit} noValidate className="lg-form">
                                <label className="lg-field">
                                    <span>{t('Email же логин')}</span>
                                    <input type="text" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
                                        value={login} onChange={e => { setLogin(e.target.value); setError(''); }} placeholder="siz@gmail.com" />
                                </label>
                                <label className="lg-field">
                                    <span>{t('Сыр сөз')}</span>
                                    <span className="relative block">
                                        <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" enterKeyHint="go" value={password}
                                            onChange={e => { setPassword(e.target.value); setError(''); }} aria-invalid={!!error || undefined} aria-describedby={error ? 'login-error' : undefined} />
                                        <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? t('Сыр сөздү жашыруу') : t('Сыр сөздү көрсөтүү')} aria-pressed={showPassword} className="lg-eye">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                                    </span>
                                </label>
                                {error && <p id="login-error" role="alert" className="lg-error">{error}{fix && <button type="button" className="lg-fix" onClick={() => { setEmail(fix); setFix(''); setError(''); }}>{fix}</button>}</p>}
                                <button type="submit" disabled={loading} className="btn btn-primary w-full" style={{ minHeight: '3rem' }}>
                                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                                    {loading ? t('Кирүүдө…') : t('Кирүү')}
                                </button>
                                <p className="lg-note">{t('Сизге берилген логин же email жана сыр сөз менен кириңиз.')}</p>
                            </form>
                        )}
                    </section>

                    {/* The everyday pages need no account. */}
                    <nav className="login-open-band text-center mt-8" aria-label={t('Баарына ачык')}>
                        <div className="open-head"><i aria-hidden="true" /><span>{t('Аккаунтсуз да иштейт')}</span><i aria-hidden="true" /></div>
                        {/* Four doors, as at the end of My Day: each an engraved arch with
                            its medallion and a line that is true right now. */}
                        <div className="dg-row login-gates">
                            {OPEN_DOORS().map(d => (
                                <a key={d.href} href={d.href} className="dg-gate">
                                    <Arch />
                                    <span className="dg-med"><d.Icon className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.4} /></span>
                                    <b className="dg-name font-display">{d.label}</b>
                                    <small className="tabular">{d.line}</small>
                                </a>
                            ))}
                        </div>
                    </nav>
                </div>
            </div>
        </main>
    );
};
