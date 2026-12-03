// One way to stay current with few requests. Supabase writes a log line for
// every request, and the free plan keeps only 1 GB of them a month: a phone
// left open that asks every few seconds fills that alone. So the live
// channel (Realtime) does the work; asking again happens only when the
// channel is not connected (every 30 s), when the phone wakes or the tab
// comes back, and as a slow safety net (every 5 min). Bursts of live events
// (a reaction, then a vote) become one reload.
import { supabase } from '../lib/supabase';

type Channel = ReturnType<typeof supabase.channel>;
const SLOW = 5 * 60_000, FAST = 30_000, WAKE_GAP = 20_000;

export const liveWatch = (name: string, setup: ((ch: Channel, fire: () => void) => Channel) | null, onChange: () => void, slow = SLOW): (() => void) => {
    let live = false, last = Date.now(), soon = 0;
    const fire = () => { window.clearTimeout(soon); soon = window.setTimeout(() => { last = Date.now(); onChange(); }, 400); };
    let channel: Channel | null = null;
    if (setup) {
        try { channel = setup(supabase.channel(`${name}-${Math.random().toString(36).slice(2, 8)}`), fire).subscribe(s => { live = s === 'SUBSCRIBED'; }); } catch { channel = null; }
    }
    // Only a clock check here: no request unless one is due.
    const timer = window.setInterval(() => {
        if (document.visibilityState !== 'visible') return;
        if (Date.now() - last >= (live ? slow : FAST)) { last = Date.now(); onChange(); }
    }, 10_000);
    const wake = () => { if (document.visibilityState === 'visible' && Date.now() - last > WAKE_GAP) { last = Date.now(); onChange(); } };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
        window.clearInterval(timer); window.clearTimeout(soon);
        document.removeEventListener('visibilitychange', wake);
        window.removeEventListener('online', wake);
        if (channel) supabase.removeChannel(channel).catch(() => undefined);
    };
};
