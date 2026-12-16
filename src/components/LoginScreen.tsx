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

    const heading = step === 'in' ? t('Кош келиңиз') : step === 'up' ? t('Аккаунт ачуу') : t('Сыр сөздү калыбына келтирүү');
    const lead = step === 'in' ? t('Зикириңиз, Куран окууңуз жана пландарыңыз ар бир түзмөктө бирдей болот.')
        : step === 'up' ? t('Бир мүнөттө. Google менен же email менен.')
            : t('Email дарегиңизди жазыңыз: жаңы сыр сөз коюу үчүн шилтеме жөнөтөбүз.');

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
                <span className="flex-1" />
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

                    <section className="relative card card-pad login-card lg-card" style={{ boxShadow: 'var(--shadow-lift)' }} aria-labelledby="lg-h">
                        <Corners inset={6} size={22} />
                        <span className="lg-hem" aria-hidden="true"><HornBand /></span>
                        <span className="lg-water" aria-hidden="true"><Medallion size={420} /></span>
                        <span className="lg-sweep" aria-hidden="true" />
                        <header className="lg-head">
                            {step !== 'in' && <button type="button" className="lg-backstep" onClick={() => go('in')} aria-label={t('Кирүүгө кайтуу')}><ArrowLeft className="w-4 h-4" /></button>}
                            <h1 id="lg-h" className="font-display">{heading}</h1>
                            <p>{lead}</p>
                        </header>

                        <form key={step} onSubmit={submit} noValidate className="lg-form">
                            {step !== 'forgot' && webview && (
                                <div className="lg-webview" role="note">
                                    <p>{t('Бул бет Telegram, WhatsApp же Instagram\'дын ичинде ачылып турат: Google бул жерде кирүүгө уруксат бербейт. Сайтты {0}\'де ачыңыз (⋯ меню → «{1}»), же төмөндө email менен кириңиз.', isIos() ? 'Safari' : 'Chrome', isIos() ? 'Open in Safari' : 'Open in Chrome')}</p>
                                    <button type="button" onClick={() => { navigator.clipboard?.writeText(window.location.origin).then(() => setLinkCopied(true)).catch(() => undefined); }}>{linkCopied ? t('Көчүрүлдү') : t('Шилтемени көчүрүү')}</button>
                                </div>
                            )}
                            {step !== 'forgot' && (<>
                                <button type="button" onClick={google} disabled={loading} className="btn gsi-btn">
                                    <svg className="gsi-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
                                    <span>{t('Google менен улантуу')}</span>
                                </button>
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
                                <label className="lg-field">
                                    <span>
                                        {t('Сыр сөз')}
                                        {step === 'up' ? <em>{t('кеминде 8 белги')}</em> : <button type="button" className="lg-forgot" onClick={e => { e.preventDefault(); go('forgot'); }}>{t('Унуттуңузбу?')}</button>}
                                    </span>
                                    <span className="relative block">
                                        <input type={showPassword ? 'text' : 'password'} autoComplete={step === 'up' ? 'new-password' : 'current-password'} enterKeyHint="go" value={password}
                                            onChange={e => { setPassword(e.target.value); setError(''); }} aria-invalid={!!error || undefined} aria-describedby={error ? 'login-error' : undefined} />
                                        <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? t('Сыр сөздү жашыруу') : t('Сыр сөздү көрсөтүү')} aria-pressed={showPassword} className="lg-eye">{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                                    </span>
                                </label>
                            )}
                            {error && <p id="login-error" role="alert" className="lg-error">{error}{fix && <button type="button" className="lg-fix" onClick={() => { setIdent(fix); setFix(''); setError(''); }}>{fix}</button>}</p>}
                            {notice && <p role="status" className="lg-notice"><Check className="w-4 h-4 flex-shrink-0" />{notice}</p>}
                            {follow === 'resend' && <button type="button" className="lg-resend" onClick={resend} disabled={loading}>{t('Шилтеме келген жокпу? Кайра жөнөтүү')}</button>}
                            <button type="submit" disabled={loading} className="btn btn-primary w-full lg-submit">
                                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                                {step === 'in' ? (loading ? t('Кирүүдө…') : t('Кирүү')) : step === 'up' ? t('Аккаунт ачуу') : t('Шилтеме жөнөтүү')}
                            </button>
                        </form>
                        <p className="lg-switch">
                            {step === 'in'
                                ? <>{t('Аккаунтуңуз жокпу?')} <button type="button" onClick={() => go('up')}>{t('Каттоо')}</button></>
                                : <>{t('Аккаунтуңуз барбы?')} <button type="button" onClick={() => go('in')}>{t('Кирүү')}</button></>}
                        </p>
                    </section>

                    {/* Signing in is never required: the everyday pages work without it. */}
                    <a href="#/today" className="lg-skip">{t('Азырынча аккаунтсуз улантуу')}<ArrowRight className="w-3.5 h-3.5" /></a>
                </div>
            </div>
        </main>
    );
};
