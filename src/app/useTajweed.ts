// Whether the Quran reader shows the tajweed rules in colour.
import { useEffect, useState } from 'react';

const KEY = 'tdjamaat-quran-tajweed';
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
/** Whether the reader shows the rules in colour (one switch for every view). */
export const useTajweed = (): [boolean, (v: boolean) => void] => {
    const [on, setOn] = useState(read);
    useEffect(() => {
        const sync = () => setOn(read());
        window.addEventListener('tdjamaat-tajweed', sync);
        return () => window.removeEventListener('tdjamaat-tajweed', sync);
    }, []);
    const set = (v: boolean) => { try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* not critical */ } window.dispatchEvent(new Event('tdjamaat-tajweed')); };
    return [on, set];
};

