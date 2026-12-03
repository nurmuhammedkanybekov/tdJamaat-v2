// How many private messages wait unread for this account (0 until the SQL
// has run, or for an account with none).
import { useEffect, useState } from 'react';
import { countDmUnread, watchDms } from '../services/dmService';
import { myUserId } from '../services/jamaatChatService';

export const useDmUnread = (on: boolean) => {
    const [n, setN] = useState(0);
    useEffect(() => {
        if (!on) return;
        let alive = true;
        let stop = () => {};
        myUserId().then(me => {
            if (!alive || !me) return;
            const run = () => { countDmUnread(me).then(x => { if (alive) setN(x); }).catch(() => undefined); };
            run();
            // Only my own letters: no reload for others' conversations.
            stop = watchDms(run, me);
            window.addEventListener('tdjamaat-dm-read', run);
            const off = stop; stop = () => { off(); window.removeEventListener('tdjamaat-dm-read', run); };
        }).catch(() => undefined);
        return () => { alive = false; stop(); };
    }, [on]);
    return n;
};
