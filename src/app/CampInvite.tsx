// The camp's invitation on My Day: shown to someone who has not registered
// (or asked) yet, until they register, say no, or the camp has run a day.
// Then never again for that camp. Reads what the phone already knows.
import { campName } from '../utils/personName';
import React, { useContext, useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { CAMP_EVENT, joinCamp, keptCamp, loadCamp } from '../services/campService';
import { dayOf, phaseOf, type Camp } from '../utils/camp';
import { AppContext } from './context';
import { t } from '../i18n';
import { go } from './route';
import { Corners, Medallion } from '../components/Ornament';

const seenKey = (c: Camp) => `tdjamaat-camp-invite-${c.id}`;
const dm = (iso: string) => { const d = new Date(`${iso}T12:00:00`); return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`; };

export const CampInvite: React.FC = () => {
    const ctx = useContext(AppContext);
    const [kept, setKept] = useState(keptCamp);
    const [gone, setGone] = useState(false);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        const on = () => setKept(keptCamp());
        window.addEventListener(CAMP_EVENT, on);
        loadCamp().then(setKept).catch(() => undefined);
        return () => window.removeEventListener(CAMP_EVENT, on);
    }, []);
    const person = ctx.member?.status === 'linked' || ctx.member?.status === 'unlinked';
    const camp = kept?.camp;
    if (!camp || !kept?.uid || !person || gone || kept.status !== 'out') return null;
    const phase = phaseOf(camp);
    if (phase === 'over' || (phase === 'on' && Date.now() - new Date(camp.startsAt).getTime() > 864e5)) return null;
    try { if (localStorage.getItem(seenKey(camp))) return null; } catch { /* show it */ }

    const close = () => { try { localStorage.setItem(seenKey(camp), String(Date.now())); } catch { /* not critical */ } setGone(true); };
    const member = ctx.member?.status === 'linked';
    const days = dayOf(camp, camp.lastDay).of;
    const join = async () => {
        setBusy(true);
        try {
            const name = ctx.member?.status === 'linked' ? ctx.member.link.name : ctx.member?.status === 'unlinked' ? ctx.member.name : '';
            await joinCamp(camp.id, name || t('Конок'));
            close();
            go('#/challenges/camp');
        } catch { setBusy(false); go('#/challenges/camp'); }
    };
    return (
        <section className="camp-invite" aria-label={campName(camp.name)}>
            <Corners inset={6} size={18} />
            <span className="ci-orn" aria-hidden="true"><Medallion size={260} className="spin-slow" /></span>
            <button type="button" className="ci-x" onClick={close} aria-label={t('Жабуу')}><X className="w-4 h-4" /></button>
            <span className="eyebrow ci-k">{t('Чакыруу')} · {dm(camp.firstDay)} – {dm(camp.lastDay)}</span>
            <b className="font-display ci-name">{campName(camp.name)}</b>
            <p className="ci-lead">{t('{0} күн бою Куран, Жевшен, китеп, салават жана каза намаз. Эң көп аткарган үч кишиге белек бар.', days)}</p>
            <div className="ci-acts">
                <button type="button" className="btn btn-primary" disabled={busy} onClick={join}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{member ? t('Катталуу') : t('Катышууга сурануу')}</button>
                <button type="button" className="ci-no" onClick={close}>{t('Жок, рахмат')}</button>
            </div>
        </section>
    );
};
