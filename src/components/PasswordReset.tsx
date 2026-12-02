// Back from "forgot my password": the link signs the person in for a moment;
// here they choose the new password.
import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { setNewPassword } from '../services/authService';
import { Sheet } from './ui';
import { t } from '../i18n';

export const PasswordReset: React.FC = () => {
    const [open, setOpen] = useState(() => { try { return new URLSearchParams(window.location.search).get('reset') === '1'; } catch { return false; } });
    const [pw, setPw] = useState('');
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange(event => { if (event === 'PASSWORD_RECOVERY') setOpen(true); });
        return () => data.subscription.unsubscribe();
    }, []);
    if (!open) return null;
    const close = () => {
        setOpen(false);
        try { const u = new URL(window.location.href); u.searchParams.delete('reset'); window.history.replaceState(null, '', u.pathname + u.search + u.hash); } catch { /* not critical */ }
    };
    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (pw.length < 8) { setError(t('Сыр сөз кеминде 8 белги болсун')); return; }
        setBusy(true); setError('');
        try { await setNewPassword(pw); setDone(true); } catch (err) { setError(err instanceof Error ? err.message : String(err)); }
        setBusy(false);
    };
    return (
        <Sheet title={t('Жаңы сыр сөз')} onClose={close} width="26rem">
            <form onSubmit={save} className="px-5 sm:px-7 py-6 space-y-4">
                {done ? (
                    <p className="text-center py-4" style={{ color: 'var(--text-secondary)' }}><Check className="w-5 h-5 inline -mt-1 mr-1" style={{ color: 'var(--success)' }} />{t('Сыр сөз өзгөрдү. Мындан ары ушул сыр сөз менен киресиз.')}</p>
                ) : (<>
                    <label className="lg-field">
                        <span>{t('Жаңы сыр сөз')}</span>
                        <input type="password" autoComplete="new-password" value={pw} onChange={e => { setPw(e.target.value); setError(''); }} autoFocus />
                    </label>
                    {error && <p role="alert" className="lg-error">{error}</p>}
                    <button type="submit" disabled={busy} className="btn btn-primary w-full" style={{ minHeight: '3rem' }}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}{t('Сактоо')}</button>
                </>)}
                {done && <button type="button" onClick={close} className="btn btn-ghost w-full">{t('Жабуу')}</button>}
            </form>
        </Sheet>
    );
};
