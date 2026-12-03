// For a staff account still on the site's own address (mester@…internal):
// link a real email, and optionally choose a new password, so that next time
// the person signs in with their own email like everywhere else.
import React, { useEffect, useState } from 'react';
import { AtSign, Check, Loader2 } from 'lucide-react';
import { t } from '../i18n';
import { supabase } from '../lib/supabase';
import { linkOwnEmail, usesInternalEmail } from '../services/authService';

export const EmailLink: React.FC = () => {
    const [email, setEmail] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState('');
    const [pass, setPass] = useState('');
    const [busy, setBusy] = useState(false);
    const [state, setState] = useState<'' | 'sent'>('');
    const [err, setErr] = useState('');
    useEffect(() => { supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null)).catch(() => undefined); }, []);
    if (!usesInternalEmail(email)) return null;
    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true); setErr('');
        try { await linkOwnEmail(value, pass.length >= 6 ? pass : undefined); setState('sent'); }
        catch (x) { const m = x instanceof Error ? x.message : String(x); setErr(m === 'email' ? t('Email туура эмес') : /registered|already/i.test(m) ? t('Бул email башка аккаунтта колдонулуп жатат') : m); }
        finally { setBusy(false); }
    };
    if (state === 'sent') return (
        <div className="email-link is-sent"><Check className="w-4 h-4 flex-shrink-0" /><span>{t('{0} дарегине кат жөнөтүлдү. Каттагы шилтемени басыңыз, андан кийин ошол email менен кирсеңиз болот.', value)}</span></div>
    );
    return (
        <div className="email-link">
            {!open ? (
                <button type="button" onClick={() => setOpen(true)}>
                    <AtSign className="w-4 h-4 flex-shrink-0" />
                    <span className="min-w-0 flex-1"><b>{t('Өз email\'иңизди байлаңыз')}</b><small>{t('кийинки жолу ошол email менен киресиз')}</small></span>
                </button>
            ) : (
                <form onSubmit={save}>
                    <label><span>{t('Email')}</span><input type="email" autoComplete="email" required value={value} onChange={e => setValue(e.target.value)} placeholder="siz@gmail.com" /></label>
                    <label><span>{t('Жаңы сыр сөз (милдеттүү эмес)')}</span><input type="password" autoComplete="new-password" minLength={6} value={pass} onChange={e => setPass(e.target.value)} placeholder={t('эң аз 6 белги')} /></label>
                    {err && <p className="email-link-err" role="alert">{err}</p>}
                    <button type="submit" className="btn btn-primary" disabled={busy || !value}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{t('Байлоо')}</button>
                </form>
            )}
        </div>
    );
};
