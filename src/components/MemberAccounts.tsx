// Мүчөлөрдүн кирүүсү: the captain writes each person's Gmail address; the
// person then signs in with Google and sees their own results, and the app's
// counts reach the captain's form. The admin can do it for every house.
import React, { useEffect, useMemo, useState } from 'react';
import { shareText } from '../utils/shareText';
import { Check, Loader2, Send } from 'lucide-react';
import type { DataFile } from '../types';
import type { AccountState, MemberAccount } from '../services/memberService';
import { checkEmail, cleanEmail, sameMailbox } from '../utils/email';
import { fetchMemberAccounts, saveMemberAccount } from '../services/memberService';
import { Sheet } from './ui';
import { t } from '../i18n';

/** Why a written address has not let the person in yet, in plain words. */
const WHY: Record<AccountState, () => string> = {
    'no-account': () => t('бул дарек менен аккаунт али ачыла элек'),
    unconfirmed: () => t('аккаунт ачылган, бирок почтасы ырастала элек'),
    staff: () => t('бул жамааттын логини, жеке дарек жазыңыз'),
    'other-member': () => t('бул аккаунт башка мүчөгө байланган'),
    ready: () => t('аккаунт даяр, сайтты ачканда кошулат')
};

const Row: React.FC<{ name: string; account?: MemberAccount; ownerOf: (email: string) => string | null; onSave: (email: string) => Promise<void> }> = ({ name, account, ownerOf, onSave }) => {
    const [email, setEmail] = useState(account?.email ?? '');
    const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const [message, setMessage] = useState('');
    useEffect(() => { setEmail(account?.email ?? ''); }, [account?.email]);
    const changed = cleanEmail(email) !== (account?.email ?? '');
    const check = email.trim() ? checkEmail(email) : null;
    const valid = !check || check.ok;
    // Said as soon as it is typed: the wrong alphabet, or gmail misspelt.
    const hint = check && !check.ok && changed && email.includes('@')
        ? check.reason === 'letters' ? t('Дарек латын тамгалары менен жазылат') : check.reason === 'typo' ? t('Ушуну айткансызбы:') : ''
        : '';
    const fix = check && !check.ok && changed ? check.fix : undefined;
    const save = async () => {
        setState('saving'); setMessage('');
        try { await onSave(email); setState('saved'); }
        catch (e) {
            setState('error');
            const who = ownerOf(email);
            setMessage(/duplicate|unique/i.test(String((e as Error)?.message)) ? (who ? t('Бул дарек {0} үчүн жазылган', who) : t('Бул дарек башка адамга жазылган')) : (e as Error)?.message ?? '');
        }
    };
    const status = account?.linked ? 'in' : account ? 'wait' : 'none';
    // An invitation the captain can send as it is: where to go and with which address.
    const invite = () => {
        const text = t('Ассалому алейкум, {0}! tdJamaat: {1} — шилтемени Safari же Chrome\'до ачып, «Жеке» эшигинен ушул дарек менен кириңиз (Google же email): {2}', name, window.location.origin, account?.email ?? cleanEmail(email));
        shareText(text).then(r => { if (r === 'copied') setMessage(t('Чакыруу көчүрүлдү')); }).catch(() => undefined);
    };
    return (
        <li className="account-row" data-status={status}>
            <div className="account-who">
                <i aria-hidden="true" />
                <span className="min-w-0">
                    <b className="font-display">{name}</b>
                    <small>{status === 'in' ? t('кирди') : status === 'wait' ? (account?.state ? WHY[account.state]() : t('дарек жазылды, али кире элек')) : t('дарек жок')}</small>
                </span>
                {status === 'wait' && !changed && <button type="button" className="account-invite" onClick={invite} title={t('Чакыруу жөнөтүү')} aria-label={t('Чакыруу жөнөтүү')}><Send className="w-4 h-4" /></button>}
            </div>
            <form className="account-field" onSubmit={e => { e.preventDefault(); if (changed && valid) save(); }}>
                <input type="email" inputMode="email" autoComplete="off" value={email} onChange={e => { setEmail(e.target.value); setState('idle'); setMessage(''); }} placeholder="name@gmail.com" aria-label={t('{0}: email дареги', name)} aria-invalid={!valid || undefined} />
                {(changed || state === 'saving') && <button type="submit" disabled={!valid || state === 'saving'} aria-label={t('Сактоо')}>{state === 'saving' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}</button>}
                {state === 'saved' && !changed && <span className="account-ok"><Check className="w-3.5 h-3.5" />{t('Сакталды')}</span>}
            </form>
            {hint && <p className="account-error">{hint}{fix && <button type="button" className="account-fix" onClick={() => setEmail(fix)}>{fix}</button>}</p>}
            {!hint && (state === 'error' || message) && <p className="account-error" data-ok={state !== 'error' || undefined}>{message}</p>}
        </li>
    );
};

export const MemberAccountsSheet: React.FC<{ data: DataFile; houseId: string | null; onClose: () => void }> = ({ data, houseId, onClose }) => {
    const latest = data.weeks[data.weeks.length - 1];
    const teams = useMemo(() => (latest?.teams ?? []).filter(tm => !houseId || tm.id === houseId), [latest, houseId]);
    const [pick, setPick] = useState(teams[0]?.id ?? '');
    const [accounts, setAccounts] = useState<MemberAccount[] | null | undefined>(undefined);
    const load = () => fetchMemberAccounts().then(setAccounts).catch(() => setAccounts(null));
    useEffect(() => { load(); }, []);
    const team = teams.find(tm => tm.id === pick) ?? teams[0];
    const byMember = new Map((accounts ?? []).map(a => [a.memberId, a]));
    // Whose the address already is (a mistake: two people, one address).
    const nameOf = useMemo(() => new Map(teams.flatMap(tm => tm.members.map(m => [m.id, m.name] as const))), [teams]);
    const ownerOf = (email: string) => { const a = (accounts ?? []).find(x => sameMailbox(x.email, email)); return a ? nameOf.get(a.memberId) ?? null : null; };
    return (
        <Sheet title={t('Мүчөлөрдүн кирүүсү')} onClose={onClose} width="34rem">
            <div className="px-5 sm:px-7 py-6">
                <p className="text-[0.92rem] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {t('Адамдын email дарегин жазыңыз. Ал ошол дарек менен кирип, өз жыйынтыгын көрөт.')}
                </p>
                {!houseId && teams.length > 1 && (
                    <div className="chip-row mt-5" role="tablist">
                        {teams.map(tm => {
                            const inside = tm.members.filter(m => byMember.get(m.id)?.linked).length;
                            return <button key={tm.id} role="tab" aria-selected={tm.id === team?.id} className={`chip ${tm.id === team?.id ? 'is-active' : ''}`} onClick={() => setPick(tm.id)}>{tm.name}{accounts && <small className="tabular account-chip-n">{inside}/{tm.members.length}</small>}</button>;
                        })}
                    </div>
                )}
                {accounts && team && (() => {
                    const all = team.members.map(m => byMember.get(m.id));
                    const inN = all.filter(a => a?.linked).length, waitN = all.filter(a => a && !a.linked).length, noneN = all.length - inN - waitN;
                    return (
                        <div className="account-sum" aria-label={t('Кирүү абалы')}>
                            <span className="account-bar" aria-hidden="true">
                                <i data-s="in" style={{ flexGrow: inN }} /><i data-s="wait" style={{ flexGrow: waitN }} /><i data-s="none" style={{ flexGrow: noneN }} />
                            </span>
                            <span className="account-legend">
                                <span data-s="in"><b className="tabular">{inN}</b> {t('кирди')}</span>
                                <span data-s="wait"><b className="tabular">{waitN}</b> {t('күтүүдө')}</span>
                                <span data-s="none"><b className="tabular">{noneN}</b> {t('дарек жок')}</span>
                            </span>
                        </div>
                    );
                })()}
                {accounts === undefined && <div className="py-10 flex justify-center"><div className="skeleton h-1 w-24" /></div>}
                {accounts === null && (
                    <p className="mt-6 px-4 py-3 text-[0.9rem]" style={{ borderLeft: '2px solid var(--gold)', color: 'var(--text-secondary)' }}>
                        {t('Бул үчүн админ supabase/members-2026-11.sql файлын иштетиши керек (SETUP.md).')}
                    </p>
                )}
                {accounts && team && (
                    <ul className="mt-4">
                        {team.members.map(m => (
                            <Row key={m.id} name={m.name} account={byMember.get(m.id)} ownerOf={ownerOf} onSave={async email => { await saveMemberAccount(m.id, email); await load(); }} />
                        ))}
                    </ul>
                )}
            </div>
        </Sheet>
    );
};
