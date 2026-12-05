// Whether the Quran reader shows each verse's transcription in Latin letters.
import { useEffect, useState } from 'react';

const KEY = 'tdjamaat-quran-translit';
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const useTranslit = (): [boolean, (v: boolean) => void] => {
    const [on, setOn] = useState(read);
    useEffect(() => {
        const sync = () => setOn(read());
        window.addEventListener('tdjamaat-translit', sync);
        return () => window.removeEventListener('tdjamaat-translit', sync);
    }, []);
    const set = (v: boolean) => { try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* not critical */ } window.dispatchEvent(new Event('tdjamaat-translit')); };
    return [on, set];
};
