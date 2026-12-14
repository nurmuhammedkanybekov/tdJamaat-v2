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


const OFF_KEY = 'tdjamaat-quran-tajweed-off';
const readOff = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(OFF_KEY) ?? '[]') as string[]); } catch { return new Set(); } };
/** The rule groups the reader turned off (to practise one rule at a time). */
export const useTajweedOff = (): [Set<string>, (group: string) => void] => {
    const [off, setOff] = useState(readOff);
    useEffect(() => {
        const sync = () => setOff(readOff());
        window.addEventListener('tdjamaat-tajweed', sync);
        return () => window.removeEventListener('tdjamaat-tajweed', sync);
    }, []);
    const toggle = (group: string) => {
        const next = readOff();
        if (next.has(group)) next.delete(group); else next.add(group);
        try { if (next.size) localStorage.setItem(OFF_KEY, JSON.stringify([...next])); else localStorage.removeItem(OFF_KEY); } catch { /* not critical */ }
        window.dispatchEvent(new Event('tdjamaat-tajweed'));
    };
    return [off, toggle];
};
