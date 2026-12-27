import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Crown, RotateCcw } from 'lucide-react';
import { figure, t } from '../i18n';
import { CountUp } from '../components/motion';
import { Corners, Medallion } from '../components/Ornament';
import { useModal } from '../hooks/useModal';
import { useBackCloses } from '../hooks/useBackCloses';

/** The podium and its evening, shared by the camp and the season. */
const MEDAL = ['gold', 'silver', 'bronze'] as const;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export interface Winner { id: string; name: string; sub?: string; score: number; place: number; made?: Array<[string, string]> }
const show = (n: number, decimals: number) => (decimals ? n.toFixed(decimals) : figure(Math.round(n)));

const Laurel: React.FC<{ className?: string }> = ({ className }) => (
    <svg viewBox="0 0 60 120" className={className} fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden="true">
        <path d="M52 114C22 104 8 78 12 40 13 28 17 17 24 8" />
        {[[38, 106, -28], [26, 95, -8], [17, 81, 10], [12, 65, 24], [11, 48, 36], [14, 31, 48], [20, 16, 62]].map(([x, y, a], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
                <path d="M0 0c-9-1-14-6-15-13 8 0 14 5 15 13z" fill="currentColor" fillOpacity=".16" />
                <path d="M0 0c1-8 6-13 13-15 1 8-4 14-13 15z" fill="currentColor" fillOpacity=".16" />
            </g>
        ))}
    </svg>
);

export const WinnerSteps: React.FC<{ top: Winner[]; final?: boolean; still?: boolean; decimals?: number; unit?: string; onOpen?: (id: string) => void }> = ({ top, final, still, decimals = 0, unit, onOpen }) => (
    <section className="camp-podium" data-final={final || undefined} aria-label={t('Алдыңкы үчөө')}>
        {[top[1], top[0], top[2]].map((r, i) => {
            const n = i === 1 ? 0 : i === 0 ? 1 : 2;
            if (!r) return <div key={n} className="cp-step is-empty" data-medal={MEDAL[n]} />;
            return (
                <div key={r.id} className="cp-step" data-medal={MEDAL[n]}>
                    {n === 0 && <span className="cp-rays" aria-hidden="true" />}
                    <div className="cp-seal">
                        {n === 0 && !final && <span className="cp-orn" aria-hidden="true"><Medallion size={150} className="spin-slow" /></span>}
                        {n === 0 && final && <><Crown className="cp-crown" strokeWidth={1.2} aria-hidden="true" /><Laurel className="cp-laurel" /><Laurel className="cp-laurel is-r" /></>}
                        <span className="cp-ring"><b className="font-display">{ROMAN[r.place - 1] ?? r.place}</b></span>
                    </div>
                    {onOpen ? <button type="button" className="cp-name font-display" onClick={() => onOpen(r.id)}>{r.name}</button> : <b className="cp-name font-display">{r.name}</b>}
                    {final && <span className="cp-house">{r.sub}</span>}
                    <span className="cp-score font-display tabular">{still ? show(r.score, decimals) : <CountUp value={r.score} decimals={decimals} group={!decimals} />}</span>
                    <small>{unit ?? t('упай')}</small>
                    <div className="cp-plinth"><Corners inset={3} size={12} />{!!r.made?.length && <dl className="cp-made">{r.made.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="tabular">{v}</dd></div>)}</dl>}</div>
                </div>
            );
        })}
    </section>
);
export const WinnersFinal: React.FC<{ title: string; children: React.ReactNode; onReplay?: () => void }> = ({ title, children, onReplay }) => (
    <div className="cp-final">
        <h2 className="cp-final-t font-display">{title}</h2>
        {children}
        {onReplay && <button type="button" className="cp-again" onClick={onReplay}><RotateCcw className="w-3.5 h-3.5" />{t('Кайра көрсөтүү')}</button>}
    </div>
);

export const Evening: React.FC<{ kicker: string; title: string; top: Winner[]; me?: { place: number; total: number; score?: number; won: boolean } | null; decimals?: number; unit?: string; go: string; onDone: () => void }> = ({ kicker, title, top, me, decimals = 0, unit, go, onDone }) => {
    const [all, setAll] = useState(false);
    const stage = useRef<HTMLDivElement>(null);
    useModal(onDone);
    useBackCloses(onDone);
    useEffect(() => { document.documentElement.classList.add('cv-on'); return () => document.documentElement.classList.remove('cv-on'); }, []);
    useEffect(() => { const id = window.setTimeout(() => setAll(true), 7000); return () => window.clearTimeout(id); }, []);
    const skip = () => {
        for (const a of stage.current?.getAnimations?.({ subtree: true }) ?? []) { try { if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish(); } catch {} }
        setAll(true);
    };
    return createPortal(
        <div ref={stage} className="cv-stage" role="dialog" aria-modal="true" aria-label={title}>
            <span className="cp-dust" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ left: `${(i * 41 + 5) % 100}%`, animationDelay: `${5 + ((i * 1.7) % 8)}s`, animationDuration: `${9 + (i % 4)}s` }} />)}</span>
            <button type="button" className="cv-skip" data-gone={all || undefined} disabled={all} onClick={skip}>{t('Өткөрүү')}</button>
            <div className="cv-in">
                <span className="eyebrow cv-k">{kicker}</span>
                <h2 className="cv-t font-display">{title}</h2>
                <WinnerSteps top={top} final still decimals={decimals} unit={unit} />
                {me && (
                    <div className="cv-me">
                        {me.won ? <p className="font-display">{t('Куттуктайбыз! Сиз {0}-орунду алдыңыз.', me.place)}</p>
                            : <><span><b className="font-display tabular">{me.place}<small>/{me.total}</small></b><small>{t('сиздин ордуңуз')}</small></span>{me.score !== undefined && <span><b className="font-display tabular">{show(me.score, decimals)}</b><small>{t('сиздин упайыңыз')}</small></span>}</>}
                    </div>
                )}
                <button type="button" className="btn btn-primary cv-go" onClick={onDone}>{go}</button>
            </div>
        </div>, document.body);
};
