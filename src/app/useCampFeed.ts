// The camp, kept in step for the whole app: once signed in, the current camp
// and one's place in it are known (kept 10 minutes; anything left waiting
// from last time goes up then); what is done in the app
// while the camp counts goes to it; the queue goes up when the app is put away.
import { useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { DID_EVENT, type Did } from '../utils/did';
import { campDid, flushCamp, loadCamp } from '../services/campService';

export const useCampFeed = () => {
    useEffect(() => {
        let alive = true;
        // Joining is each person's own choice, on the camp's page (or the
        // invitation on My Day); here the camp and one's place in it are kept known.
        const check = () => { supabase.auth.getSession().then(({ data }) => { if (alive && data.session) void loadCamp().then(() => flushCamp()).catch(() => undefined); }).catch(() => undefined); };
        check();
        const { data: sub } = supabase.auth.onAuthStateChange(e => { if (e === 'SIGNED_IN') check(); });
        const onDid = (e: Event) => { for (const d of (e as CustomEvent<Did[]>).detail ?? []) campDid(d.kind, d.amount, d.days); };
        const onHide = () => { if (document.visibilityState === 'hidden') void flushCamp(); else check(); };
        window.addEventListener(DID_EVENT, onDid);
        document.addEventListener('visibilitychange', onHide);
        return () => { alive = false; sub.subscription.unsubscribe(); window.removeEventListener(DID_EVENT, onDid); document.removeEventListener('visibilitychange', onHide); };
    }, []);
};
