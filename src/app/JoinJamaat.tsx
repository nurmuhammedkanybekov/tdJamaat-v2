// What someone sees on "My house" or "Jamaat" before they belong to a house:
// the way in, as three steps on a gold thread (sign in · give your address
// to your captain · your house opens). It knows where the person is on it:
// not signed in, signed in but not yet written in by a captain, or waiting.
import React, { useContext, useState } from 'react';
import { Check, Copy, RefreshCw, Share2 } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { AppContext } from './context';
import { linkMember } from '../services/memberService';
import { Mark } from '../components/Ornament';
import { roman } from '../utils/roman';

const toLogin = (mode: 'member' | 'staff') => { try { localStorage.setItem('tdjamaat-login-mode', mode); } catch { /* not critical */ } go('#/overview'); };

export const JoinJamaat: React.FC<{ what: 'house' | 'jamaat' }> = ({ what }) => {
    const { member } = useContext(AppContext);
    const signedIn = member?.status === 'unlinked';
    const email = member?.status === 'unlinked' ? member.email : '';
    const [copied, setCopied] = useState(false);
    const [checking, setChecking] = useState<'' | 'busy' | 'not-yet'>('');
    const copy = async () => {
        try { await navigator.clipboard.writeText(email); setCopied(true); window.setTimeout(() => setCopied(false), 2200); } catch { /* the address is on screen to copy by hand */ }
    };
    const share = () => { navigator.share?.({ text: t('Ассалому алейкум! Менин tdJamaat дарегим: {0}. Үйгө кошуп коюңузчу.', email) }).catch(() => undefined); };
    const check = async () => {
        setChecking('busy');
        const link = await linkMember().catch(() => null);
        if (link) { window.location.reload(); return; }
        setChecking('not-yet');
    };
    const steps = [
        { label: t('Аккаунтка кириңиз'), done: signedIn },
        { label: t('Дарегиңизди капитанга бериңиз'), done: false },
        { label: what === 'house' ? t('Үйүңүз ушул жерде ачылат') : t('Жамааттын жыйынтыгы ачылат'), done: false }
    ];
    const at = signedIn ? 1 : 0;

    return (
        <section className="jj">
            <span className="jj-mark" aria-hidden="true"><Mark size={46} /></span>
            <h2 className="font-display">{what === 'house' ? t('Үйүңүз сизди күтүп турат') : t('Жамаатка кошулуңуз')}</h2>
            <p className="jj-lead">{what === 'house'
                ? t('Үйүңүздүн рейтинги, адамдары, чаты жана сиздин жыйынтыктарыңыз: баары капитаныңыз сизди үйгө жазгандан кийин ачылат.')
                : t('Бул сезондо жамаат бирге эмне кылганы, үйлөрдүн жарышы, аптанын абалы: жамааттын мүчөлөрү үчүн.')}</p>

            <ol className="jj-steps">
                {steps.map((s, i) => (
                    <li key={i} data-done={s.done || undefined} data-on={i === at || undefined}>
                        <i aria-hidden="true">{s.done ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <b className="font-display">{roman(i + 1)}</b>}</i>
                        <span>{s.label}</span>
                    </li>
                ))}
            </ol>

            {!signedIn ? (
                <div className="jj-act">
                    <button type="button" className="btn btn-primary" onClick={() => toLogin('member')}>{t('Кирүү же аккаунт ачуу')}</button>
                    <p className="jj-small">{t('Google же email менен. Капитан болсоңуз:')} <button type="button" onClick={() => toLogin('staff')}>{t('капитандар үчүн кирүү')}</button></p>
                </div>
            ) : (
                <div className="jj-act">
                    <span className="eyebrow">{t('Капитаныңызга ушул даректи бериңиз')}</span>
                    <div className="jj-addr">
                        <span className="tabular">{email}</span>
                        <button type="button" onClick={copy} aria-label={t('Көчүрүү')} title={t('Көчүрүү')}>{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}</button>
                        {typeof navigator !== 'undefined' && 'share' in navigator && <button type="button" onClick={share} aria-label={t('Бөлүшүү')} title={t('Бөлүшүү')}><Share2 className="w-4 h-4" /></button>}
                    </div>
                    {copied && <p className="jj-small" role="status">{t('Көчүрүлдү')}</p>}
                    <button type="button" className="jj-check" onClick={check} disabled={checking === 'busy'}>
                        <RefreshCw className={`w-4 h-4 ${checking === 'busy' ? 'animate-spin' : ''}`} />{t('Капитан жазып койду, текшерүү')}
                    </button>
                    {checking === 'not-yet' && <p className="jj-small" role="status">{t('Азырынча бул дарек эч бир үйгө жазыла элек. Капитаныңыз так ушул даректи жазганын текшериңиз.')}</p>}
                    <p className="jj-small">{t('Капитан башка даректи жазган болсо, ошол дарек менен кириңиз.')}</p>
                </div>
            )}
        </section>
    );
};
