// The camp, kept in step for the whole app: once signed in, the current camp
// and one's place in it are known (kept 10 minutes); what is done in the app
// while the camp counts goes to it; the queue goes up when the app is put away.
import { useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { DID_EVENT, type Did } from '../utils/did';
import { campDid, flushCamp, joinCamp, loadCamp } from '../services/campService';
import { cachedLink } from '../services/memberService';
import { phaseOf } from '../utils/camp';

export const useCampFeed = () => {
    useEffect(() => {
        let alive = true;
        // A member of the jamaat is in the camp without asking: the first time
        // the app sees a camp they are not in yet, it joins them (the database
        // lets members straight in; anyone else must ask on the camp's page).
        const check = () => {
            supabase.auth.getSession().then(async ({ data }) => {
                if (!alive || !data.session) return;
                const k = await loadCamp();
                const link = cachedLink();
                if (k.camp && k.status === 'out' && link && phaseOf(k.camp) !== 'over') await joinCamp(k.camp.id, link.name);
            }).catch(() => undefined);
        };
        check();
        const { data: sub } = supabase.auth.onAuthStateChange(e => { if (e === 'SIGNED_IN') check(); });
        const onDid = (e: Event) => { for (const d of (e as CustomEvent<Did[]>).detail ?? []) campDid(d.kind, d.amount); };
        const onHide = () => { if (document.visibilityState === 'hidden') void flushCamp(); else check(); };
        window.addEventListener(DID_EVENT, onDid);
        document.addEventListener('visibilitychange', onHide);
        return () => { alive = false; sub.subscription.unsubscribe(); window.removeEventListener(DID_EVENT, onDid); document.removeEventListener('visibilitychange', onHide); };
    }, []);
};
