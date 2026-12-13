// The sky behind a page of remembrance (the dhikr counter, the Tasbihat):
// fine stars over the whole screen, a few four-pointed ones that breathe
// slowly, a deep blue high up at night; by day, warm gold dust. `clear` keeps
// an ellipse empty (the counter's ring); `quiet` dims it under text to read.
import React, { useMemo } from 'react';

const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const BOKEH = Array.from({ length: 9 }, (_, i) => ({ x: Math.round(rnd(i + 300) * 90), y: Math.round(rnd(i + 400) * 85), s: +(3 + rnd(i + 500) * 6).toFixed(1), d: Math.round(26 + rnd(i + 600) * 24), delay: -Math.round(rnd(i + 700) * 30) }));

const Sky: React.FC<{ clear?: { x: number; y: number; rx: number; ry: number }; quiet?: boolean; glow?: boolean; count?: number }> = ({ clear, quiet, glow = true, count = 130 }) => {
    const stars = useMemo(() => Array.from({ length: count * 2 }, (_, i) => ({ x: rnd(i) * 100, y: rnd(i + 999) * 100, k: rnd(i + 77), d: 3 + rnd(i + 31) * 6, delay: rnd(i + 53) * 8 }))
        .filter(st => !clear || ((st.x - clear.x) / clear.rx) ** 2 + ((st.y - clear.y) / clear.ry) ** 2 > 1)
        .slice(0, count), [clear, count]);
    return (
        <>
            {glow && <div className="zsky-glow" aria-hidden="true" />}
            {/* By day: morning light through a window, soft circles drifting in it. */}
            <div className="zsky-day" data-quiet={quiet || undefined} aria-hidden="true">
                <span className="zsky-sun" />
                {BOKEH.map((b, i) => <b key={i} style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.s}rem`, height: `${b.s}rem`, ['--d' as string]: `${b.d}s`, ['--delay' as string]: `${b.delay}s` }} />)}
            </div>
            <div className="zsky" data-quiet={quiet || undefined} aria-hidden="true">
                {stars.map((st, i) => (
                    <i key={i} className={st.k > 0.93 ? 'is-spark' : st.k > 0.7 ? 'is-mid' : ''}
                        style={{ left: `${st.x.toFixed(2)}%`, top: `${st.y.toFixed(2)}%`, ['--d' as string]: `${st.d.toFixed(2)}s`, ['--delay' as string]: `${st.delay.toFixed(2)}s` }} />
                ))}
            </div>
        </>
    );
};

/** Drawn once: a tap on the counter (or any change of the page) does not draw the sky again. */
export const NightSky = React.memo(Sky, (a, b) => a.quiet === b.quiet && a.glow === b.glow && a.count === b.count && JSON.stringify(a.clear) === JSON.stringify(b.clear));
