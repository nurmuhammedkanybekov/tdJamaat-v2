import { useEffect, useState } from 'react';

export const useNow = (ms = 30_000) => {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => { const id = window.setInterval(() => setNow(new Date()), ms); return () => window.clearInterval(id); }, [ms]);
    return now;
};

const dayOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export const useToday = () => {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const check = () => setNow(prev => { const n = new Date(); return dayOf(n) === dayOf(prev) ? prev : n; });
        const id = window.setInterval(check, 60_000);
        const onShow = () => { if (document.visibilityState === 'visible') check(); };
        document.addEventListener('visibilitychange', onShow); window.addEventListener('focus', check);
        return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onShow); window.removeEventListener('focus', check); };
    }, []);
    return now;
};
