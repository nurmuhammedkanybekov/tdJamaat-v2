// Each part of the app under its own sky, in one language (fine light, gold,
// quiet): the night of remembrance for the dhikr, the light from above for
// the Qur'an, the woven armour of the Jawshan, the moon the calendar runs on,
// the dawn of the challenges. Work pages (the house, chats, notes) stay plain.
import React, { useEffect, useRef } from 'react';
import { NightSky } from './NightSky';
import { Moon } from './motion';

export type Sky = 'night' | 'cosmos' | 'nur' | 'lattice' | 'moon' | 'dawn' | 'hearth' | 'none';

const rnd = (n: number) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };

/** The Qur'an: light falling from above, a few motes rising slowly through it. */
const Nur: React.FC = () => (
    <div className="bd bd-nur" aria-hidden="true">
        <span className="bd-nur-glow" /><span className="bd-nur-rays" />
        {Array.from({ length: 22 }, (_, i) => (
            <i key={i} style={{ left: `${(8 + rnd(i) * 84).toFixed(1)}%`, top: `${(25 + rnd(i + 40) * 70).toFixed(1)}%`, ['--d' as string]: `${(14 + rnd(i + 9) * 14).toFixed(1)}s`, ['--delay' as string]: `${(-rnd(i + 3) * 20).toFixed(1)}s`, ['--s' as string]: `${(1.5 + rnd(i + 7) * 2).toFixed(1)}px` }} />
        ))}
    </div>
);

/** The Jawshan ("armour"): eight-pointed stars woven as mail, fading toward the text. */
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

/** The calendar: tonight's moon (its true phase), a quiet sky around it.
 *  The moon stays in the sky at the top of the page and fades as the page
 *  scrolls, so it never sits behind the text being read. */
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
        {/* by day: a pale sky, two thin clouds passing */}
        <span className="bd-day-sky" /><span className="bd-cloud is-a" /><span className="bd-cloud is-b" />
        <span className="bd-moon-wrap" ref={moon}><span className="bd-moon-body"><Moon /></span></span>
    </div>
    );
};

/** The challenges: a dawn rising from the horizon, the last stars fading above. */
const Dawn: React.FC = () => (
    <div className="bd bd-dawn" aria-hidden="true">
        <span className="bd-dawn-sky" /><span className="bd-dawn-arc" />
        <div className="bd-dawn-stars"><NightSky quiet count={50} glow={false} /></div>
    </div>
);

/** `reading`: a page read at length (the Quran, the Jawshan): the sky stays quieter behind the text. */
const BackdropIn: React.FC<{ sky: Sky; reading?: boolean }> = ({ sky, reading }) => {
    if (sky === 'none') return null;
    return <div className="bd-wrap" data-reading={reading || undefined}><SkyOf sky={sky} /></div>;
};
const SkyOf: React.FC<{ sky: Sky }> = ({ sky }) => {
    if (sky === 'night') return <div className="bd" aria-hidden="true"><NightSky quiet count={90} /></div>;
    // My Day at night: the full sky, stars of every brightness and a few of colour,
    // deep blue clouds of light at the edges (never across the middle).
    if (sky === 'cosmos') return <div className="bd bd-cosmos" aria-hidden="true"><span className="bd-neb is-a" /><span className="bd-neb is-b" /><span className="bd-neb is-c" /><NightSky count={190} glow={false} /></div>;
    if (sky === 'nur') return <Nur />;
    if (sky === 'lattice') return <Lattice />;
    if (sky === 'moon') return <MoonSky />;
    // The jamaat's own pages: lamplight in the room where it gathers.
    if (sky === 'hearth') return <div className="bd bd-hearth" aria-hidden="true"><span className="bd-hearth-lamp" /></div>;
    return <Dawn />;
};

/** Drawn once per sky: the page's own changes (the clock each minute) do not draw it again. */
export const Backdrop = React.memo(BackdropIn);
