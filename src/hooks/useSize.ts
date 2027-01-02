import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** The size of an element, kept up to date. */
export const useSize = (first: [number, number] = [0, 0]): [RefObject<HTMLDivElement | null>, number, number] => {
    const ref = useRef<HTMLDivElement>(null), [[w, h], set] = useState(first);
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const read = () => set(s => (s[0] === el.clientWidth && s[1] === el.clientHeight ? s : [el.clientWidth, el.clientHeight]));
        read();
        const ro = new ResizeObserver(read);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return [ref, w, h];
};
