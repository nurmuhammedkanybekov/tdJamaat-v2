// What someone sees on "My house" or "Jamaat" before they belong to the
// jamaat: the way in, as three steps on a gold thread. It says nothing about
// how the jamaat is run (houses, captains), only that the part is for members.
import React, { useContext, useState } from 'react';
import { shareText } from '../utils/shareText';
import { Check, Copy, RefreshCw, Share2 } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { AppContext } from './context';
import { linkMember } from '../services/memberService';
import { Mark } from '../components/Ornament';
import { roman } from '../utils/roman';

const toLogin = (mode: 'member') => { try { localStorage.setItem('tdjamaat-login-mode', mode); } catch { /* not critical */ } go('#/overview'); };

export const JoinJamaat: React.FC<{ what: 'house' | 'jamaat' }> = () => {
    const { member } = useContext(AppContext);
    const signedIn = member?.status === 'unlinked';
    const email = member?.status === 'unlinked' ? member.email : '';
    const [copied, setCopied] = useState(false);
    const [checking, setChecking] = useState<'' | 'busy' | 'not-yet'>('');
    const copy = async () => {
        try { await navigator.clipboard.writeText(email); setCopied(true); window.setTimeout(() => setCopied(false), 2200); } catch { /* the address is on screen to copy by hand */ }
    };
    const share = async () => {
        const r = await shareText(t('Ассалому алейкум! Менин tdJamaat дарегим: {0}. Жамаатка кошуп коюңузчу.', email));
        if (r === 'copied') { setCopied(true); window.setTimeout(() => setCopied(false), 2200); }
    };
    const check = async () => {
        setChecking('busy');
        const link = await linkMember().catch(() => null);
        if (link) { window.location.reload(); return; }
        setChecking('not-yet');
    };
    const steps = [
        { label: t('Аккаунтка кириңиз'), done: signedIn },
        { label: t('Дарегиңизди жамаатыңызга бериңиз'), done: false },
        { label: t('Бул бөлүм ачылат'), done: false }
    ];
    const at = signedIn ? 1 : 0;

    return (
        <section className="jj">
            <span className="jj-mark" aria-hidden="true"><Mark size={46} /></span>
            <h2 className="font-display">{t('Жамааттын мүчөлөрү үчүн')}</h2>
            <p className="jj-lead">{t('Бул бөлүм жамааттын мүчөлөрүнө гана ачык. Мүчө болсоңуз, аккаунтуңуз менен кириңиз.')}</p>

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
                    <button type="button" className="btn btn-primary" onClick={() => toLogin('member')}>{t('Кирүү')}</button>
                </div>
            ) : (
                <div className="jj-act">
                    <span className="eyebrow">{t('Жамаатыңызга ушул даректи бериңиз')}</span>
                    <div className="jj-addr">
                        <span className="tabular">{email}</span>
                        <button type="button" onClick={copy} aria-label={t('Көчүрүү')} title={t('Көчүрүү')}>{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}</button>
                        <button type="button" onClick={share} aria-label={t('Бөлүшүү')} title={t('Бөлүшүү')}><Share2 className="w-4 h-4" /></button>
                    </div>
                    {copied && <p className="jj-small" role="status">{t('Көчүрүлдү')}</p>}
                    <button type="button" className="jj-check" onClick={check} disabled={checking === 'busy'}>
                        <RefreshCw className={`w-4 h-4 ${checking === 'busy' ? 'animate-spin' : ''}`} />{t('Кошулдумбу? Текшерүү')}
                    </button>
                    {checking === 'not-yet' && <p className="jj-small" role="status">{t('Азырынча бул дарек кошула элек. Так ушул дарек берилгенин текшериңиз.')}</p>}
                </div>
            )}
        </section>
    );
};
