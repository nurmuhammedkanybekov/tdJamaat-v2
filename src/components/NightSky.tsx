// The sky behind a page of remembrance (the dhikr counter, the Tasbihat):
// fine stars over the whole screen, a few four-pointed ones that breathe
// slowly, a deep blue high up at night; by day, warm gold dust. `clear` keeps
// an ellipse empty (the counter's ring); `quiet` dims it under text to read.
import React, { useMemo } from 'react';

const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export const NightSky: React.FC<{ clear?: { x: number; y: number; rx: number; ry: number }; quiet?: boolean; glow?: boolean; count?: number }> = ({ clear, quiet, glow = true, count = 130 }) => {
    const stars = useMemo(() => Array.from({ length: count * 2 }, (_, i) => ({ x: rnd(i) * 100, y: rnd(i + 999) * 100, k: rnd(i + 77), d: 3 + rnd(i + 31) * 6, delay: rnd(i + 53) * 8 }))
        .filter(st => !clear || ((st.x - clear.x) / clear.rx) ** 2 + ((st.y - clear.y) / clear.ry) ** 2 > 1)
        .slice(0, count), [clear, count]);
    return (
        <>
            {glow && <div className="zsky-glow" aria-hidden="true" />}
            <div className="zsky" data-quiet={quiet || undefined} aria-hidden="true">
                {stars.map((st, i) => (
                    <i key={i} className={st.k > 0.93 ? 'is-spark' : st.k > 0.7 ? 'is-mid' : ''}
                        style={{ left: `${st.x.toFixed(2)}%`, top: `${st.y.toFixed(2)}%`, ['--d' as string]: `${st.d.toFixed(2)}s`, ['--delay' as string]: `${st.delay.toFixed(2)}s` }} />
                ))}
            </div>
        </>
    );
};
