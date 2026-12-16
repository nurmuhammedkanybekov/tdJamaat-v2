import React, { useEffect, useState } from 'react';
import { basmalaOf, loadSurah } from '../app/quranData';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Loader2, Moon, Sun } from 'lucide-react';
import { resendConfirmation, sendPasswordReset, signInStaff, signInWithEmail, signUpWithEmail } from '../services/authService';
import type { Theme } from '../theme';
import { Corners, Mark, Medallion } from './Ornament';
import { signInWithGoogle } from '../services/memberService';
import { HornBand, SkyLayer, StarField } from './motion';
import { skyAt } from '../utils/sky';
import { loadCity } from '../utils/city';
import { t } from '../i18n';
import { checkEmail, cleanEmail } from '../utils/email';
import { inAppBrowser, isIos } from '../utils/inApp';
import { LangSwitch } from './LangSwitch';

// One door, as on any site: Google, or an email (or a jamaat login) and a
// password. Who comes in is worked out from what is typed — an address is an
// account by email; a plain login ("admin", a house's name) is one of the
// jamaat's own accounts — so a visitor is never asked to choose between
// kinds of account they have never heard of. The site is private, and so is
// this page: it says nothing about the jamaat, its houses or who keeps it.
const LAST_LOGIN = 'tdjamaat-login-name';
const readLastLogin = () => { try { return localStorage.getItem(LAST_LOGIN) ?? localStorage.getItem('tdjamaat-login-house') ?? ''; } catch { return ''; } };
const remember = (v: string) => { try { localStorage.setItem(LAST_LOGIN, v); localStorage.removeItem('tdjamaat-login-mode'); } catch { /* not critical */ } };
type Step = 'in' | 'up' | 'forgot';

export const LoginScreen: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const sky = skyAt(loadCity(), new Date());
    const [basmala, setBasmala] = useState('');
    useEffect(() => { loadSurah(1).then(f => setBasmala(basmalaOf(f))).catch(() => undefined); }, []);
    const [step, setStep] = useState<Step>('in');
    const [ident, setIdent] = useState(readLastLogin);
    const [name, setName] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [loading, setLoading] = useState(false);
    // A suggested address ("gmail.con" → "gmail.com"), applied with one tap.
    const [fix, setFix] = useState('');
    // What may follow an answer: the confirmation link sent again.
    const [follow, setFollow] = useState<'' | 'resend'>('');
    const [linkCopied, setLinkCopied] = useState(false);
    const webview = inAppBrowser();

    const go = (next: Step) => {
        setStep(next); setError(''); setNotice(''); setFollow(''); setFix(''); setPassword('');
        // A jamaat login is no email: the other two screens start empty.
        if (next !== 'in') setIdent(v => (v.includes('@') ? v : ''));
    };
    const failText = (err: unknown, byLogin: boolean) => {
        const message = err instanceof Error ? err.message : '';
        const status = (err as { status?: number })?.status;
        // Only a credentials rejection means "wrong password": a network failure
        // must not send someone retyping a password that was right.
        if (/invalid login credentials/i.test(message)) return byLogin ? t('Логин же сыр сөз туура эмес') : t('Email же сыр сөз туура эмес. Мурда Google менен киргенсиз болсо, жогорудагы Google баскычын басыңыз.');
        if (/email not confirmed/i.test(message)) return t('Email али ырастала элек. Катыңыздагы шилтемени ачыңыз.');
        if (status === 429 || /too many|rate limit/i.test(message)) return t('Аракет өтө көп болду. Бир мүнөттөн кийин кайра аракет кылыңыз.');
        return t('Кирүү мүмкүн болгон жок: {0}', message || t('интернетти текшериңиз'));
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (loading) return;
        setError(''); setNotice(''); setFollow(''); setFix('');
        const typed = ident.trim();
        if (!typed) { setError(step === 'in' ? t('Email же логинди жазыңыз') : t('Email жазыңыз')); return; }
        // Signing in with a login (no "@"): one of the jamaat's own accounts.
        if (step === 'in' && !typed.includes('@')) {
            if (!password) { setError(t('Сыр сөздү жазыңыз')); return; }
            setLoading(true);
            try { await signInStaff(typed, password, []); remember(typed); }
            catch (err) { setError(failText(err, true)); setLoading(false); }
            return; // the app shell takes it from here; the button keeps spinning
        }
        const checked = checkEmail(typed);
        if (!checked.ok) {
            setError(checked.reason === 'letters' ? t('Дарек латын тамгалары менен жазылат') : checked.reason === 'typo' ? t('Ушуну айткансызбы:') : t('Email туура эмес жазылды'));
            if (checked.fix) setFix(checked.fix);
            return;
        }
        const clean = checked.email;
        if (step !== 'forgot' && password.length < (step === 'up' ? 8 : 1)) { setError(step === 'up' ? t('Сыр сөз кеминде 8 белги болсун') : t('Сыр сөздү жазыңыз')); return; }
        setLoading(true);
        try {
            if (step === 'in') { await signInWithEmail(clean, password); remember(clean); return; }
            if (step === 'up') {
                const r = await signUpWithEmail(clean, password, name);
                if (r.signedIn) { remember(clean); return; }
                setNotice(t('Катка шилтеме жөнөтүлдү: {0}. Аны ачсаңыз, аккаунтуңуз даяр болот.', clean)); setFollow('resend');
            } else {
                await sendPasswordReset(clean);
                setNotice(t('Сыр сөздү жаңылоо шилтемеси {0} дарегине жөнөтүлдү.', clean));
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : '';
            const code = (err as { code?: string })?.code;
            if (step === 'up' && (code === 'user_already_exists' || /already registered|already been registered|already exists/i.test(message))) {
                // They have an account already: to signing in, the address kept.
                go('in'); setIdent(clean);
                setNotice(t('Бул email менен аккаунтуңуз мурдатан бар. Сыр сөзүңүз менен кириңиз. Google менен ачкан болсоңуз, Google баскычын басыңыз; сыр сөздү унутсаңыз, жаңысын коюңуз.'));
            } else {
                setError(failText(err, false));
                if (/email not confirmed/i.test(message)) setFollow('resend');
            }
        }
        setLoading(false);
    };
    const resend = async () => {
        setLoading(true); setError('');
        try { await resendConfirmation(cleanEmail(ident)); setNotice(t('Шилтеме кайра жөнөтүлдү: {0}. Спам папкасын да караңыз.', cleanEmail(ident))); setFollow(''); }
        catch (err) { setError(failText(err, false)); }
        setLoading(false);
    };
    const google = () => { setLoading(true); signInWithGoogle().catch(err => { setLoading(false); setError(t('Кирүү мүмкүн болгон жок: {0}', err instanceof Error ? err.message : String(err))); }); };

    const heading = step === 'in' ? t('Кирүү') : step === 'up' ? t('Каттоо') : t('Жаңы сыр сөз');
    const lead = step === 'forgot' ? t('Email дарегиңизге шилтеме жөнөтөбүз.') : '';

    const G = <svg className="gsi-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>;

    return (
        <main className="lgn">
            {/* One page, one sky: the name rises in it and the card sits beneath,
                on a phone and on a wide screen alike. At night the stars, and the Kyrgyz constellations
                (Үркөр, Жетиген) among them. */}
            <div className="lgn-sky hero login-sky" aria-hidden="true">
                <SkyLayer phase={sky.phase} progress={sky.progress} />
                <StarField count={110} rich />
                {/* On a wide screen, two great medallions turning very slowly at
                    the sides, half in view: the page framed, never empty. */}
                <span className="lgn-side is-l"><Medallion size={720} className="spin-slow" /></span>
                <span className="lgn-side is-r"><Medallion size={720} className="spin-slow" /></span>
            </div>
            <header className="lgn-brand animate-fade-up">
                {/* A great medallion turning very slowly behind the mark, and a soft light. */}
                <span className="lgn-halo" aria-hidden="true"><Medallion size={420} className="spin-slow" /></span>
                <span className="hero-glow lgn-glow" aria-hidden="true" />
                <Mark size={52} className="lgn-mark pop-in" style={{ color: 'var(--gold)' }} />
                <div className="lgn-name font-display gold-sheen">tdJamaat</div>
                <span className="lgn-rule" aria-hidden="true"><i /><b /><i /></span>
                {/* The Bismillah, as the Qur'an page has it: the first verse of al-Fatiha in the
                    King Fahd Complex's text (stored as received), in its own typeface. */}
                <p dir="rtl" lang="ar" className="lgn-basmala quran-text">{basmala || '\u00a0'}</p>
            </header>

            <div className="lgn-bar">
                <LangSwitch className="lgn-icon lgn-lang" />
                <button onClick={onToggleTheme} aria-label={theme === 'dark' ? t('Жарык тема') : t('Караңгы тема')} className="lgn-icon">
                    {theme === 'dark' ? <Sun className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.5} /> : <Moon className="w-[1.05rem] h-[1.05rem]" strokeWidth={1.5} />}
                </button>
            </div>

            <section className="lgn-pane" aria-labelledby="lg-h">
                <div className="lgn-box">
                    <Corners inset={6} size={22} />
                    <span className="lgn-hem" aria-hidden="true"><HornBand /></span>
                    <span className="lgn-water" aria-hidden="true"><Medallion size={420} /></span>
                    <span className="lgn-sweep" aria-hidden="true" />
                    <header className="lgn-head">
                        {step !== 'in' && <button type="button" className="lgn-back" onClick={() => go('in')}><ArrowLeft className="w-4 h-4" />{t('Кирүү')}</button>}
                        <h1 id="lg-h" className="font-display">{heading}</h1>
                        {lead && <p>{lead}</p>}
                    </header>

                    <form key={step} onSubmit={submit} noValidate className="lgn-form">
                        {step !== 'forgot' && webview && (
                            <div className="lg-webview" role="note">
                                <p>{t('Бул бет Telegram, WhatsApp же Instagram\'дын ичинде ачылып турат: Google бул жерде кирүүгө уруксат бербейт. Сайтты {0}\'де ачыңыз (⋯ меню → «{1}»), же төмөндө email менен кириңиз.', isIos() ? 'Safari' : 'Chrome', isIos() ? 'Open in Safari' : 'Open in Chrome')}</p>
                                <button type="button" onClick={() => { navigator.clipboard?.writeText(window.location.origin).then(() => setLinkCopied(true)).catch(() => undefined); }}>{linkCopied ? t('Көчүрүлдү') : t('Шилтемени көчүрүү')}</button>
                            </div>
                        )}
                        {step !== 'forgot' && (<>
                            <button type="button" onClick={google} disabled={loading} className="lgn-gsi">{G}<span>{t('Google менен улантуу')}</span></button>
                            <div className="lg-or" aria-hidden="true"><span>{t('же')}</span></div>
                        </>)}
                        {step === 'up' && (
                            <label className="lg-field"><span>{t('Атыңыз')}</span><input type="text" autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={40} /></label>
                        )}
                        <label className="lg-field">
                            <span>{step === 'in' ? t('Email же логин') : 'Email'}</span>
                            <input type={step === 'in' ? 'text' : 'email'} inputMode="email" autoComplete={step === 'up' ? 'email' : 'username'} autoCapitalize="none" spellCheck={false}
                                value={ident} onChange={e => { setIdent(e.target.value); setError(''); setFix(''); }} placeholder="siz@gmail.com"
                                aria-invalid={!!error || undefined} aria-describedby={error ? 'login-error' : undefined} />
                        </label>
                        {step !== 'forgot' && (
                            <div className="lg-field">
                                <span>
                                    <label htmlFor="lgn-pw">{t('Сыр сөз')}</label>
                                    {step === 'up' ? <em>{t('кеминде 8 белги')}</em> : <button type="button" className="lg-forgot" onClick={() => go('forgot')}>{t('Унуттуңузбу?')}</button>}
                                </span>
                                <span className="relative block">
                                    <input id="lgn-pw" type={showPassword ? 'text' : 'password'} autoComplete={step === 'up' ? 'new-password' : 'current-password'} enterKeyHint="go" value={password}
                                        onChange={e => { setPassword(e.target.value); setError(''); }} aria-invalid={!!error || undefined} aria-describedby={error ? 'login-error' : undefined} />
                                    <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? t('Сыр сөздү жашыруу') : t('Сыр сөздү көрсөтүү')} aria-pressed={showPassword} className="lg-eye">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                                </span>
                            </div>
                        )}
                        {error && <p id="login-error" role="alert" className="lg-error">{error}{fix && <button type="button" className="lg-fix" onClick={() => { setIdent(fix); setFix(''); setError(''); }}>{fix}</button>}</p>}
                        {notice && <p role="status" className="lg-notice"><Check className="w-4 h-4 flex-shrink-0" />{notice}</p>}
                        {follow === 'resend' && <button type="button" className="lg-resend" onClick={resend} disabled={loading}>{t('Шилтеме келген жокпу? Кайра жөнөтүү')}</button>}
                        <button type="submit" disabled={loading} className="btn btn-primary w-full lgn-go">
                            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                            {step === 'in' ? (loading ? t('Кирүүдө…') : t('Кирүү')) : step === 'up' ? t('Аккаунт ачуу') : t('Шилтеме жөнөтүү')}
                        </button>
                    </form>
                    {step !== 'forgot' && (
                        <p className="lgn-switch">
                            {step === 'in'
                                ? <>{t('Аккаунтуңуз жокпу?')} <button type="button" onClick={() => go('up')}>{t('Каттоо')}</button></>
                                : <>{t('Аккаунтуңуз барбы?')} <button type="button" onClick={() => go('in')}>{t('Кирүү')}</button></>}
                        </p>
                    )}
                </div>
                {/* Signing in is never required: the everyday pages work without it. */}
                <a href="#/today" className="lgn-skip">{t('Азырынча аккаунтсуз улантуу')}<ArrowRight className="w-3.5 h-3.5" /></a>
            </section>
        </main>
    );
};
