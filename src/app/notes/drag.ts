// Moving notes by hand. With a mouse: press and pull. With a finger or a
// pencil: hold for a moment (the page lets go of scrolling), then pull. Drop
// on the upper or lower edge of a note to put it before or after; drop on its
// middle to put it inside (a folder or a page). Anything carrying
// data-drop-parent ("All notes", a crumb) takes it in at its end.
//
// Every element that can be moved carries data-doc-id, data-doc-kind and
// data-doc-axis ('y' for rows, 'x' for cards in a grid).
import { useEffect, useRef } from 'react';

export type Zone = 'before' | 'after' | 'into';
export interface DropAt { id: string; target: string | null; zone: Zone }

const HOLD_MS = 380;
const SLOP = 8;

const zoneOf = (el: HTMLElement, x: number, y: number): Zone => {
    const r = el.getBoundingClientRect();
    const axis = el.dataset.docAxis === 'x' ? 'x' : 'y';
    const f = axis === 'x' ? (x - r.left) / r.width : (y - r.top) / r.height;
    const canHold = el.dataset.docKind !== 'ink';
    const edge = canHold ? 0.28 : 0.5;
    if (f < edge) return 'before';
    if (f > 1 - edge) return 'after';
    return 'into';
};

/** Attach to a container; returns nothing — it listens for presses inside it. */
export const useDocDrag = (root: React.RefObject<HTMLElement | null>, onDrop: (d: DropAt) => void) => {
    const dropRef = useRef(onDrop);
    useEffect(() => { dropRef.current = onDrop; }, [onDrop]);
    useEffect(() => {
        const host = root.current;
        if (!host) return;
        let press: { id: string; el: HTMLElement; x: number; y: number; pointer: number; touch: boolean; timer: number } | null = null;
        let drag: { id: string; ghost: HTMLElement; mark: HTMLElement | null; zone: Zone | null; target: string | null; x: number; y: number; raf: number } | null = null;
        let swallow = false;

        const clearMark = () => { if (drag?.mark) { delete drag.mark.dataset.drop; drag.mark = null; } };
        const start = () => {
            if (!press) return;
            const label = press.el.querySelector('[data-doc-label]')?.textContent?.trim() || press.el.textContent?.trim().slice(0, 40) || '';
            const ghost = document.createElement('div');
            ghost.className = 'nd-ghost';
            ghost.textContent = label;
            document.body.appendChild(ghost);
            press.el.dataset.dragging = '';
            document.documentElement.classList.add('is-dragging-doc');
            drag = { id: press.id, ghost, mark: null, zone: null, target: null, x: press.x, y: press.y, raf: 0 };
            if (press.touch) navigator.vibrate?.(12);
            place(press.x, press.y);
            const tick = () => {
                if (!drag) return;
                const edge = 70, h = window.innerHeight;
                if (drag.y < edge) window.scrollBy(0, -Math.ceil((edge - drag.y) / 6));
                else if (drag.y > h - edge) window.scrollBy(0, Math.ceil((drag.y - (h - edge)) / 6));
                drag.raf = requestAnimationFrame(tick);
            };
            drag.raf = requestAnimationFrame(tick);
        };
        const place = (x: number, y: number) => {
            if (!drag) return;
            drag.x = x; drag.y = y;
            drag.ghost.style.transform = `translate(${x + 14}px, ${y + 10}px)`;
            const under = document.elementFromPoint(x, y) as HTMLElement | null;
            const item = under?.closest<HTMLElement>('[data-doc-id]');
            const bin = under?.closest<HTMLElement>('[data-drop-parent]');
            clearMark();
            drag.zone = null; drag.target = null;
            if (item && item.dataset.docId !== drag.id && !item.closest('[data-dragging]')) {
                drag.zone = zoneOf(item, x, y);
                drag.target = item.dataset.docId!;
                item.dataset.drop = drag.zone;
                drag.mark = item;
            } else if (bin && !item) {
                drag.zone = 'into';
                drag.target = bin.dataset.dropParent || null;
                bin.dataset.drop = 'into';
                drag.mark = bin;
            }
        };
        const finish = (commit: boolean) => {
            if (press) { clearTimeout(press.timer); delete press.el.dataset.dragging; delete press.el.dataset.holding; }
            if (drag) {
                cancelAnimationFrame(drag.raf);
                drag.ghost.remove();
                document.documentElement.classList.remove('is-dragging-doc');
                const { id, zone, target } = drag;
                clearMark();
                drag = null;
                swallow = true;
                setTimeout(() => { swallow = false; }, 350);
                if (commit && zone) dropRef.current({ id, target, zone });
            }
            press = null;
        };

        const down = (e: PointerEvent) => {
            if (e.button !== 0 || press || drag) return;
            const el = (e.target as HTMLElement).closest<HTMLElement>('[data-doc-id]');
            if (!el || !host.contains(el) || (e.target as HTMLElement).closest('input, textarea, [data-no-drag]')) return;
            const touch = e.pointerType !== 'mouse';
            press = { id: el.dataset.docId!, el, x: e.clientX, y: e.clientY, pointer: e.pointerId, touch, timer: 0 };
            if (touch) press.timer = window.setTimeout(() => { if (press) { press.el.dataset.holding = ''; start(); } }, HOLD_MS);
        };
        const move = (e: PointerEvent) => {
            if (!press || e.pointerId !== press.pointer) return;
            if (drag) { place(e.clientX, e.clientY); return; }
            const far = Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP;
            if (!far) return;
            if (press.touch) { clearTimeout(press.timer); press = null; return; } // a scroll, not a hold
            start();
            place(e.clientX, e.clientY);
        };
        const up = (e: PointerEvent) => { if (press && e.pointerId === press.pointer) finish(true); };
        const cancel = (e: PointerEvent) => {
            // A finger that has picked a note up keeps it even if the browser
            // tries to turn the gesture into a scroll.
            if (press && e.pointerId === press.pointer && !drag) { clearTimeout(press.timer); press = null; }
        };
        const touchMove = (e: TouchEvent) => {
            if (drag) { e.preventDefault(); const t = e.touches[0]; if (t) place(t.clientX, t.clientY); }
        };
        const touchEnd = () => { if (drag) finish(true); };
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && drag) finish(false); };
        const click = (e: MouseEvent) => { if (swallow) { e.preventDefault(); e.stopPropagation(); swallow = false; } };
        const menu = (e: Event) => { if (press?.touch || drag) e.preventDefault(); };

        host.addEventListener('pointerdown', down);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
        window.addEventListener('touchmove', touchMove, { passive: false });
        window.addEventListener('touchend', touchEnd);
        window.addEventListener('keydown', key);
        host.addEventListener('click', click, true);
        host.addEventListener('contextmenu', menu);
        return () => {
            finish(false);
            host.removeEventListener('pointerdown', down);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', cancel);
            window.removeEventListener('touchmove', touchMove);
            window.removeEventListener('touchend', touchEnd);
            window.removeEventListener('keydown', key);
            host.removeEventListener('click', click, true);
            host.removeEventListener('contextmenu', menu);
        };
    }, [root]);
};
