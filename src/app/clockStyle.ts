// Which clock My Day shows (src/app/DayClocks.tsx), on this device.
import { useEffect, useState } from 'react';
import { t } from '../i18n';

export type ClockStyle = 'ring' | 'horizon' | 'numbers' | 'list';
export const CLOCK_STYLES: Array<{ id: ClockStyle; name: () => string }> = [
    { id: 'ring', name: () => t('Шакек') },
    { id: 'horizon', name: () => t('Асман') },
    { id: 'numbers', name: () => t('Сандар') },
    { id: 'list', name: () => t('Тизме') }
];
const KEY = 'tdjamaat-clock-style';
const read = (): ClockStyle => { try { const v = localStorage.getItem(KEY) as ClockStyle | null; return v && CLOCK_STYLES.some(s => s.id === v) ? v : 'ring'; } catch { return 'ring'; } };
export const useClockStyle = (): [ClockStyle, (s: ClockStyle) => void] => {
    const [s, setS] = useState(read);
    useEffect(() => {
        const on = () => setS(read());
        window.addEventListener('tdjamaat-clock-style', on);
        return () => window.removeEventListener('tdjamaat-clock-style', on);
    }, []);
    return [s, (v: ClockStyle) => { try { localStorage.setItem(KEY, v); } catch { /* not critical */ } window.dispatchEvent(new Event('tdjamaat-clock-style')); }];
};

