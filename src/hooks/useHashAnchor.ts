// "#/house/me?jattoo" opens the page at its section #jattoo, whether the
// page was already open or not: on every change of the address, the named
// section is scrolled to as soon as it is on the page (it may still be loading).
import { useEffect } from 'react';

export const useHashAnchor = (ids: string[]) => {
    const key = ids.join(',');
    useEffect(() => {
        let timer = 0;
        const go = () => {
            window.clearTimeout(timer);
            const q = window.location.hash.split('?')[1] ?? '';
            const id = key.split(',').find(x => q.split('&').some(p => p.split('=')[0] === x));
            if (!id) return;
            let tries = 0;
            const look = () => {
                const el = document.getElementById(id);
                if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
                if (++tries < 40) timer = window.setTimeout(look, 150);
            };
            timer = window.setTimeout(look, 80);
        };
        go();
        window.addEventListener('hashchange', go);
        return () => { window.clearTimeout(timer); window.removeEventListener('hashchange', go); };
    }, [key]);
};
