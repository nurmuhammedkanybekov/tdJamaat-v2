import { useEffect, useRef } from 'react';

const open: string[] = [];

export const useBackCloses = (onClose: () => void) => {
    const onCloseRef = useRef(onClose);
    useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
    useEffect(() => {
        const key = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        open.push(key);
        try { window.history.pushState({ ...(window.history.state ?? {}), tdModal: key }, '', window.location.href); } catch { /* not critical */ }
        let closedByBack = false;
        const onPop = () => {
            if (open[open.length - 1] !== key || (window.history.state as { tdModal?: string } | null)?.tdModal === key) return;
            closedByBack = true;
            onCloseRef.current();
        };
        window.addEventListener('popstate', onPop);
        return () => {
            window.removeEventListener('popstate', onPop);
            open.splice(open.indexOf(key), 1);
            if (!closedByBack && (window.history.state as { tdModal?: string } | null)?.tdModal === key) {
                try { window.history.back(); } catch { /* not critical */ }
            }
        };
    }, []);
};
