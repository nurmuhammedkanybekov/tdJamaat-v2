import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { go } from './route';

const C = 100, polar = (r: number, turn: number) => { const a = (turn - 0.25) * 2 * Math.PI; return [C + r * Math.cos(a), C + r * Math.sin(a)] as const; };
const arc = (r: number, a: number, b: number) => {
    const [x1, y1] = polar(r, a), [x2, y2] = polar(r, b);
    return `M${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${b - a > 0.5 ? 1 : 0} 1 ${x2.toFixed(2)},${y2.toFixed(2)}`;
};

export interface SealPart { f: number; now?: boolean }

export const Seal: React.FC<{ to: string; name: string; line: string; fig: React.ReactNode; unit?: string; parts: SealPart[]; on: boolean; icon: LucideIcon }> = ({ to, name, line, fig, unit, parts, on, icon: Icon }) => {
    const n = parts.length, fine = n > 40, step = 1 / n, gap = fine ? 0 : Math.min(step * 0.22, 0.008);
    return (
        <button type="button" className="seal" data-on={on || undefined} onClick={() => go(to)}>
            <span className="seal-ring">
                <svg viewBox="0 0 200 200" aria-hidden="true">
                    <circle cx={C} cy={C} r="97" className="seal-rim" />
                    <circle cx={C} cy={C} r="70" className="seal-rim" />
                    {parts.map((p, i) => {
                        if (fine) {
                            const [x1, y1] = polar(p.f > 0 ? 76 : 79, (i + 0.5) * step), [x2, y2] = polar(p.f > 0 ? 91 : 88, (i + 0.5) * step);
                            return <line key={i} x1={x1.toFixed(2)} y1={y1.toFixed(2)} x2={x2.toFixed(2)} y2={y2.toFixed(2)} className={p.f > 0 ? 'seal-tick is-full' : 'seal-tick'} data-now={p.now || undefined} />;
                        }
                        const a = i * step + gap, b = (i + 1) * step - gap;
                        return <g key={i}><path d={arc(83.5, a, b)} className="seal-seg" data-now={p.now || undefined} />{p.f > 0 && <path d={arc(83.5, a, a + (b - a) * Math.min(1, p.f))} className="seal-seg is-full" />}</g>;
                    })}
                </svg>
                <span className="seal-in">
                    <Icon className="seal-ic" strokeWidth={1.3} aria-hidden="true" />
                    <b className="font-display tabular">{fig}</b>
                    {unit && <small>{unit}</small>}
                </span>
            </span>
            <span className="seal-name font-display">{name}</span>
            <span className="seal-line">{line}</span>
        </button>
    );
};
