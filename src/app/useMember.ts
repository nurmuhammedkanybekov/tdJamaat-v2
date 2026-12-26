import { pushRounds } from '../services/tahajjudService';
import { cleanTahajjud } from '../utils/tahajjud';
import { loadZikr } from '../utils/zikr';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { GoogleUser, MemberLink } from '../services/memberService';
import { cachedLink, googleSession, linkMember, syncPractice } from '../services/memberService';
import { syncCloud } from '../services/cloudStore';
import { LOCAL_EVENT } from '../utils/localEvent';

export type MemberState =
    | { status: 'none' }
    | { status: 'checking' }
    | { status: 'linked'; link: MemberLink }
    | ({ status: 'unlinked' } & GoogleUser);

export const useMember = (): MemberState => {
    const [state, setState] = useState<MemberState>(() => { const c = cachedLink(); return c ? { status: 'linked', link: c } : { status: 'checking' }; });
    const statusRef = useRef(state.status);
    useEffect(() => { statusRef.current = state.status; }, [state.status]);
    useEffect(() => {
        let alive = true;
        let asked = 0, uid: string | null = null;
        const check = async () => {
            asked = Date.now();
            const g = await googleSession().catch(() => null);
            if (!alive) return;
            if (!g) { setState({ status: 'none' }); return; }
            const link = await linkMember().catch(() => null);
            if (!alive) return;
            setState(link ? { status: 'linked', link } : { status: 'unlinked', ...g });
            if (new URLSearchParams(window.location.search).has('code')) window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
        };
        check();
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
            // 'SIGNED_IN' also comes at every return to the app, so only a new person counts as a sign-in
            const id = session?.user.id ?? null, other = id !== uid;
            uid = id;
            if (event === 'SIGNED_OUT' || (event === 'SIGNED_IN' && other)) void check();
        });
        const onShow = () => {
            if (document.visibilityState !== 'visible') return;
            const gap = statusRef.current === 'unlinked' ? 15 * 60000 : statusRef.current === 'linked' ? 6 * 3600000 : Infinity;
            if (Date.now() - asked > gap) void check();
        };
        document.addEventListener('visibilitychange', onShow);
        return () => { alive = false; data.subscription.unsubscribe(); document.removeEventListener('visibilitychange', onShow); };
    }, []);

    usePracticeSync(state.status === 'linked' ? state.link.memberId : null);
    useTahajjudSync(state.status === 'linked' ? state.link.memberId : null);
    useCloudSync(state.status === 'linked' || state.status === 'unlinked');
    return state;
};

export const useCloudSync = (on: boolean) => {
    const timer = useRef(0);
    useEffect(() => {
        if (!on) return;
        let dirty = false, last = 0;
        const now = () => { window.clearTimeout(timer.current); dirty = false; last = Date.now(); syncCloud().catch(() => undefined); };
        const soon = () => { dirty = true; window.clearTimeout(timer.current); timer.current = window.setTimeout(now, 90000); };
        const onShow = () => {
            if (document.visibilityState === 'hidden') { if (dirty) now(); }
            else if (Date.now() - last > 10 * 60000) now();
        };
        now();
        window.addEventListener(LOCAL_EVENT, soon);
        document.addEventListener('visibilitychange', onShow);
        window.addEventListener('focus', onShow);
        return () => { window.clearTimeout(timer.current); window.removeEventListener(LOCAL_EVENT, soon); document.removeEventListener('visibilitychange', onShow); window.removeEventListener('focus', onShow); };
    }, [on]);
};

export const useTahajjudSync = (memberId: string | null) => {
    useEffect(() => {
        if (!memberId) return;
        let timer = 0;
        const KEY = 'tdjamaat-tahajjud-sent';
        const send = () => {
            const s = cleanTahajjud(loadZikr().tahajjud);
            if (!s.rounds.length) return;
            const sig = JSON.stringify([memberId, s.rounds.map(r => r.start), s.nights.slice(-70)]);
            try { if (localStorage.getItem(KEY) === sig) return; } catch {}
            pushRounds(memberId, s).then(() => { try { localStorage.setItem(KEY, sig); } catch {} }).catch(() => undefined);
        };
        const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(send, 5000); };
        send();
        window.addEventListener('tdjamaat-zikr', soon);
        return () => { window.clearTimeout(timer); window.removeEventListener('tdjamaat-zikr', soon); };
    }, [memberId]);
};

export const usePracticeSync = (memberId: string | null) => {
    const timer = useRef(0);
    useEffect(() => {
        if (!memberId) return;
        let dirty = false;
        const send = () => { window.clearTimeout(timer.current); dirty = false; syncPractice(memberId).catch(() => undefined); };
        const soon = () => { dirty = true; window.clearTimeout(timer.current); timer.current = window.setTimeout(send, 15000); };
        const onHide = () => { if (document.visibilityState === 'hidden' && dirty) send(); };
        send();
        window.addEventListener('tdjamaat-practice', soon);
        document.addEventListener('visibilitychange', onHide);
        return () => { window.clearTimeout(timer.current); window.removeEventListener('tdjamaat-practice', soon); document.removeEventListener('visibilitychange', onHide); };
    }, [memberId]);
};
