import { useEffect, useRef } from 'react';

const stack: symbol[] = [];
let savedOverflow = '';

export const useModal = (onClose: () => void) => {
    const onCloseRef = useRef(onClose);
    useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

    useEffect(() => {
        const id = Symbol('modal');
        if (stack.length === 0) savedOverflow = document.body.style.overflow;
        stack.push(id);
        document.body.style.overflow = 'hidden';
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && stack[stack.length - 1] === id) onCloseRef.current();
        };
        window.addEventListener('keydown', onKey);
        return () => {
            stack.splice(stack.indexOf(id), 1);
            if (stack.length === 0) document.body.style.overflow = savedOverflow;
            window.removeEventListener('keydown', onKey);
        };
    }, []);
};
