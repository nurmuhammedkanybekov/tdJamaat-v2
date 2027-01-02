import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { World, type Scene } from './world';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** The canvas of the world. It moves only while it is on the screen, gently, and stands still for people who ask for less motion. */
export const WorldView: React.FC<{ scene: Omit<Scene, 'w' | 'h'> | null; w: number; h: number; className?: string; style?: React.CSSProperties }> = ({ scene, w, h, className = '', style }) => {
    const el = useRef<HTMLCanvasElement>(null), world = useRef<World | null>(null), calm = useRef(false);
    useLayoutEffect(() => {
        if (!el.current || !scene || w < 2 || h < 2) return;
        world.current ??= new World(el.current);
        calm.current = scene.look.day;
        world.current.set({ ...scene, w, h });
        world.current.onReady = () => world.current?.draw(performance.now(), reduced());
        world.current.draw(performance.now(), reduced());
    }, [scene, w, h]);
    useEffect(() => {
        const c = el.current;
        if (!c || reduced()) return;
        let raf = 0, last = 0, seen = true;
        const step = (ms: number) => { raf = requestAnimationFrame(step); if (ms - last < (calm.current ? 62 : 40)) return; last = ms; world.current?.draw(ms); };
        const run = () => { cancelAnimationFrame(raf); if (seen && !document.hidden) raf = requestAnimationFrame(step); };
        const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
        io.observe(c); document.addEventListener('visibilitychange', run); run();
        return () => { cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', run); };
    }, []);
    return <canvas ref={el} className={className} style={{ width: w, height: h, ...style }} aria-hidden="true" />;
};
