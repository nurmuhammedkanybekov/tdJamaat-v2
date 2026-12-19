// Whoever signed in with Google, if anyone: a member of the jamaat (linked:
// a captain wrote their address) or a personal account (unlinked). Either
// way the app's own data is saved with the account (cloudStore); while
// linked, the counts also go to the captain.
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
        const check = async () => {
            const g = await googleSession().catch(() => null);
            if (!alive) return;
            if (!g) { setState({ status: 'none' }); return; }
            const link = await linkMember().catch(() => null);
            if (!alive) return;
            setState(link ? { status: 'linked', link } : { status: 'unlinked', ...g });
            // The ?code=… of the Google return has done its job.
            if (new URLSearchParams(window.location.search).has('code')) window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
        };
        check();
        const { data } = supabase.auth.onAuthStateChange(event => { if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') check(); });
        // Signed in but not linked yet: the captain may write the address
        // while the app sits in the background. Ask again on coming back
        // (at most once a minute), so the member gets in without a restart.
        let asked = Date.now();
        const onShow = () => {
            if (document.visibilityState !== 'visible' || Date.now() - asked < 60000) return;
            if (statusRef.current !== 'unlinked') return;
            asked = Date.now(); void check();
        };
        document.addEventListener('visibilitychange', onShow);
        return () => { alive = false; data.subscription.unsubscribe(); document.removeEventListener('visibilitychange', onShow); };
    }, []);

    usePracticeSync(state.status === 'linked' ? state.link.memberId : null);
    useTahajjudSync(state.status === 'linked' ? state.link.memberId : null);
    useCloudSync(state.status === 'linked' || state.status === 'unlinked');
    return state;
};

/** Keep the personal account's copy current: at once, a little after each
 *  change, when the app comes back (another device may have saved), and
 *  when it is put away. */
export const useCloudSync = (on: boolean) => {
    const timer = useRef(0);
    useEffect(() => {
        if (!on) return;
        // Each sync is a logged request: 30 s after the last change (counting
        // dhikr in bursts is one sync, not one per pause); when hidden, at once if something is waiting;
        // when shown again, only after a couple of minutes away.
        let dirty = false, last = 0;
        const now = () => { window.clearTimeout(timer.current); dirty = false; last = Date.now(); syncCloud().catch(() => undefined); };
        const soon = () => { dirty = true; window.clearTimeout(timer.current); timer.current = window.setTimeout(now, 30000); };
        // Coming back (another tab, the laptop window next to the phone): what the
        // other devices counted meanwhile is fetched if 45 s have passed.
        const onShow = () => {
            if (document.visibilityState === 'hidden') { if (dirty) now(); }
            else if (Date.now() - last > 45000) now();
        };
        now();
        window.addEventListener(LOCAL_EVENT, soon);
        document.addEventListener('visibilitychange', onShow);
        window.addEventListener('focus', onShow);
        return () => { window.clearTimeout(timer.current); window.removeEventListener(LOCAL_EVENT, soon); document.removeEventListener('visibilitychange', onShow); window.removeEventListener('focus', onShow); };
    }, [on]);
};

/** A member's Tahajjud rounds to the jamaat's table (for the captains' board):
 *  only when they changed, a little after the last change. */
export const useTahajjudSync = (memberId: string | null) => {
    useEffect(() => {
        if (!memberId) return;
        let timer = 0;
        const KEY = 'tdjamaat-tahajjud-sent';
        const send = () => {
            const s = cleanTahajjud(loadZikr().tahajjud);
            if (!s.rounds.length) return;
            const sig = JSON.stringify([memberId, s.rounds.map(r => r.start), s.nights.slice(-70)]);
            try { if (localStorage.getItem(KEY) === sig) return; } catch { /* send anyway */ }
            pushRounds(memberId, s).then(() => { try { localStorage.setItem(KEY, sig); } catch { /* not critical */ } }).catch(() => undefined);
        };
        const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(send, 5000); };
        send();
        window.addEventListener('tdjamaat-zikr', soon);
        return () => { window.clearTimeout(timer); window.removeEventListener('tdjamaat-zikr', soon); };
    }, [memberId]);
};

/** Send this person's app counts: now, a little after each change, and when the app is put away. */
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
