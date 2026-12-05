// One way to stay current with few requests. Supabase writes a log line for
// every request, and the free plan keeps only 1 GB of them a month: a phone
// left open that asks every few seconds fills that alone. So the live
// channel (Realtime) does the work; asking again happens only when the
// channel is not connected (every 30 s), when the phone wakes or the tab
// comes back, and as a slow safety net (every 5 min). Bursts of live events
// (a reaction, then a vote) become one reload.
import { supabase } from '../lib/supabase';

type Channel = ReturnType<typeof supabase.channel>;
/** One live change as Realtime sends it (only what is read here). */
export interface LiveEvent { table: string; eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new: Record<string, unknown>; old: Record<string, unknown> }
const SLOW = 5 * 60_000, FAST = 30_000, WAKE_GAP = 20_000;

/** `onChange` gets the live events gathered in the burst; an empty list means
 *  "nothing known, look again" (the safety net, a wake, a reconnect). */
export const liveWatch = (name: string, setup: ((ch: Channel, fire: (e?: unknown) => void) => Channel) | null, onChange: (events: LiveEvent[]) => void, slow = SLOW): (() => void) => {
    let live = false, dropped = false, last = Date.now(), soon = 0;
    let batch: LiveEvent[] | null = [];
    const fire = (e?: unknown) => {
        const ev = e as Partial<LiveEvent> | undefined;
        // An event of a shape not understood turns the burst into a plain reload.
        if (batch && ev && typeof ev.table === 'string' && ev.eventType) batch.push({ table: ev.table, eventType: ev.eventType, new: (ev.new ?? {}) as Record<string, unknown>, old: (ev.old ?? {}) as Record<string, unknown> });
        else batch = null;
        window.clearTimeout(soon);
        soon = window.setTimeout(() => { last = Date.now(); const b = batch ?? []; batch = []; onChange(b); }, 400);
    };
    const reload = () => { window.clearTimeout(soon); batch = []; last = Date.now(); onChange([]); };
    let channel: Channel | null = null;
    if (setup) {
        try {
            channel = setup(supabase.channel(`${name}-${Math.random().toString(36).slice(2, 8)}`), fire).subscribe(s => {
                const now = s === 'SUBSCRIBED';
                // Back after a drop: what happened meanwhile was not heard, so look once.
                if (now && dropped) reload();
                if (live && !now) dropped = true;
                if (now) dropped = false;
                live = now;
            });
        } catch { channel = null; }
    }
    // Only a clock check here: no request unless one is due.
    const timer = window.setInterval(() => {
        if (document.visibilityState !== 'visible') return;
        if (Date.now() - last >= (live ? slow : FAST)) reload();
    }, 10_000);
    const wake = () => { if (document.visibilityState === 'visible' && Date.now() - last > WAKE_GAP) reload(); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
        window.clearInterval(timer); window.clearTimeout(soon);
        document.removeEventListener('visibilitychange', wake);
        window.removeEventListener('online', wake);
        if (channel) supabase.removeChannel(channel).catch(() => undefined);
    };
};
