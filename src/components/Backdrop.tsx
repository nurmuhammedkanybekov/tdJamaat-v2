import React, { useEffect, useRef } from 'react';
import { NightSky } from './NightSky';
import { Moon } from './motion';
import { Skyline } from './Skyline';

export type Sky = 'night' | 'cosmos' | 'nur' | 'lattice' | 'moon' | 'dawn' | 'hearth' | 'none';

const rnd = (n: number) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };

const Nur: React.FC = () => (
    <div className="bd bd-nur" aria-hidden="true">
        <span className="bd-nur-glow" /><span className="bd-nur-rays" />
        {Array.from({ length: 22 }, (_, i) => (
            <i key={i} style={{ left: `${(8 + rnd(i) * 84).toFixed(1)}%`, top: `${(25 + rnd(i + 40) * 70).toFixed(1)}%`, ['--d' as string]: `${(14 + rnd(i + 9) * 14).toFixed(1)}s`, ['--delay' as string]: `${(-rnd(i + 3) * 20).toFixed(1)}s`, ['--s' as string]: `${(1.5 + rnd(i + 7) * 2).toFixed(1)}px` }} />
        ))}
    </div>
);

const Lattice: React.FC = () => (
    <div className="bd bd-lattice" aria-hidden="true">
        <span className="bd-nur-glow" />
        <svg width="100%" height="100%">
            <defs>
                <pattern id="bd-khatam" width="56" height="56" patternUnits="userSpaceOnUse">
                    <g fill="none" stroke="currentColor" strokeWidth=".7">
                        <rect x="16" y="16" width="24" height="24" />
                        <rect x="16" y="16" width="24" height="24" transform="rotate(45 28 28)" />
                        <circle cx="28" cy="28" r="4" />
                        <path d="M0 28h11M45 28h11M28 0v11M28 45v11" />
                    </g>
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#bd-khatam)" />
        </svg>
    </div>
);

const MoonSky: React.FC = () => {
    const moon = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        let raf = 0;
        const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (moon.current) moon.current.style.opacity = String(Math.max(0, 1 - window.scrollY / 220)); }); };
        on();
        window.addEventListener('scroll', on, { passive: true });
        return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); };
    }, []);
    return (
    <div className="bd bd-moon" aria-hidden="true">
        <NightSky quiet count={60} glow={false} clear={{ x: 86, y: 30, rx: 14, ry: 8 }} />
        <span className="bd-day-sky" /><span className="bd-cloud is-a" /><span className="bd-cloud is-b" />
        <span className="bd-moon-wrap" ref={moon}><span className="bd-moon-body"><Moon /></span></span>
    </div>
    );
};

const Dawn: React.FC = () => (
    <div className="bd bd-dawn" aria-hidden="true">
        <span className="bd-dawn-sky" />
        <div className="bd-dawn-stars"><NightSky quiet count={50} glow={false} /></div>
        <Skyline phase="dawn" mosque={false} />
    </div>
);

const BackdropIn: React.FC<{ sky: Sky; reading?: boolean }> = ({ sky, reading }) => {
    if (sky === 'none') return null;
    return <div className="bd-wrap" data-reading={reading || undefined}><SkyOf sky={sky} /></div>;
};
const SkyOf: React.FC<{ sky: Sky }> = ({ sky }) => {
    if (sky === 'night') return <div className="bd" aria-hidden="true"><NightSky quiet count={90} /></div>;
    if (sky === 'cosmos') return <div className="bd bd-cosmos" aria-hidden="true"><span className="bd-neb is-a" /><span className="bd-neb is-b" /><span className="bd-neb is-c" /><NightSky count={190} glow={false} /></div>;
    if (sky === 'nur') return <Nur />;
    if (sky === 'lattice') return <Lattice />;
    if (sky === 'moon') return <MoonSky />;
    if (sky === 'hearth') return <div className="bd bd-hearth" aria-hidden="true"><span className="bd-hearth-lamp" /></div>;
    return <Dawn />;
};

export const Backdrop = React.memo(BackdropIn);
