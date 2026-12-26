import { useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { DID_EVENT, type Did } from '../utils/did';
import { campDid, flushCamp, loadCamp } from '../services/campService';

export const useCampFeed = () => {
    useEffect(() => {
        let alive = true, who: string | null = null;
        const check = () => { supabase.auth.getSession().then(({ data }) => { if (alive && data.session) void loadCamp().then(() => flushCamp()).catch(() => undefined); }).catch(() => undefined); };
        check();
        const { data: sub } = supabase.auth.onAuthStateChange((e, session) => { const id = session?.user.id ?? null; if (e === 'SIGNED_IN' && id !== who) check(); who = id; });
        const onDid = (e: Event) => { for (const d of (e as CustomEvent<Did[]>).detail ?? []) campDid(d.kind, d.amount, d.days); };
        const onHide = () => { if (document.visibilityState === 'hidden') void flushCamp(); else check(); };
        window.addEventListener(DID_EVENT, onDid);
        document.addEventListener('visibilitychange', onHide);
        return () => { alive = false; sub.subscription.unsubscribe(); window.removeEventListener(DID_EVENT, onDid); document.removeEventListener('visibilitychange', onHide); };
    }, []);
};
