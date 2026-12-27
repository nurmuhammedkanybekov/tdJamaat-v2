import React, { useEffect, useState } from 'react';
import { BookOpen, CircleDot, Library, MoonStar, ShieldCheck, TrendingUp } from 'lucide-react';
import { figure, t } from '../i18n';
import { Evening, WinnerSteps, WinnersFinal } from '../app/Winners';
import type { Light, LightKind, SeasonResult } from '../utils/seasonStars';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const LIGHT: Record<LightKind, { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; name: () => string; line: (n: number) => string }> = {
    'К-К': { icon: BookOpen, name: () => t('Куран'), line: n => t('{0} бет окуду', figure(Math.round(n))) },
    'СВТ': { icon: CircleDot, name: () => t('Салават'), line: n => t('{0} салават айтты', figure(Math.round(n))) },
    'КТП': { icon: Library, name: () => t('Китеп'), line: n => t('{0} бет окуду', figure(Math.round(n))) },
    'ТХЖ': { icon: MoonStar, name: () => t('Тахажжуд'), line: n => t('{0} жолу турду', figure(Math.round(n))) },
    steady: { icon: ShieldCheck, name: () => t('Туруктуулук'), line: n => t('{0} апта планы толук', n) },
    growth: { icon: TrendingUp, name: () => t('Өсүш'), line: n => t('орточосу +{0} упай', n.toFixed(1)) }
};
const seasonTitle = (r: SeasonResult) => t('{0} сезондун жылдыздары', ROMAN[r.no - 1] ?? r.no);
const SEEN = 'tdjamaat-season-seen';
const seen = (r: SeasonResult) => { try { return localStorage.getItem(SEEN) === `${r.no}|${r.name}`; } catch { return true; } };
const saw = (r: SeasonResult) => { try { localStorage.setItem(SEEN, `${r.no}|${r.name}`); } catch {} };

const LightCell: React.FC<{ l: Light; onOpen?: (id: string) => void }> = ({ l, onOpen }) => {
    const Icon = LIGHT[l.k].icon;
    return (
        <div className="chg-cell">
            <span className="chg-name chp-name"><i className="chp-ic" aria-hidden="true"><Icon className="w-3.5 h-3.5" strokeWidth={1.5} /></i>{LIGHT[l.k].name()}</span>
            {onOpen ? <button type="button" className="cld-who font-display text-left" onClick={() => onOpen(l.id)}>{l.name}</button> : <b className="cld-who font-display">{l.name}</b>}
            <small className="chg-line tabular">{LIGHT[l.k].line(l.n)}</small>
        </div>
    );
};

/** The three best people, the houses, and those who led in one thing. `final` is a closed season; without it the season is still running. */
export const SeasonStars: React.FC<{ r: SeasonResult; final: boolean; me?: string | null; show?: boolean; onOpen?: (id: string) => void }> = ({ r, final, me, show, onOpen }) => {
    const [evening, setEvening] = useState(false);
    const top = r.stars.map(s => ({ id: s.id, name: s.name, sub: s.house, score: s.avg, place: s.place, made: final ? [[t('апта'), String(s.weeks)]] as Array<[string, string]> : undefined }));
    const ready = final && !!show && top.length > 0;
    useEffect(() => { if (!ready || seen(r)) return; const id = window.setTimeout(() => setEvening(true), 400); return () => window.clearTimeout(id); }, [ready, r]);
    if (!top.length) return null;
    const place = me ? r.places[me] : undefined;
    const steps = <WinnerSteps top={top} final={final} decimals={1} unit={t('орточо упай')} onOpen={onOpen} />;
    return (
        <section className="ss" aria-label={seasonTitle(r)}>
            {final ? <WinnersFinal title={seasonTitle(r)} onReplay={show ? () => setEvening(true) : undefined}>{steps}</WinnersFinal>
                : <><h2 className="chg-h font-display">{t('Сезондо азыр алдыда')}<small className="tabular">{t('{0} апта', r.weeks)}</small></h2>{steps}</>}
            {place && place > 3 && <p className="ss-me">{t('Сиз {1} кишинин ичинен {0}-орундасыз.', place, r.of)}</p>}
            {final && r.houses.length > 0 && (
                <ol className="ss-houses" aria-label={t('Үйлөр')}>
                    {r.houses.map(h => <li key={h.id}><span className="font-display">{ROMAN[h.place - 1] ?? h.place}</span><b className="font-display">{h.name}</b><em className="font-display tabular">{h.avg.toFixed(1)}</em></li>)}
                </ol>
            )}
            {r.lights.length > 1 && (<>
                <h3 className="chg-h font-display ss-h">{t('Дагы жылдыздар')}</h3>
                <div className="chg cld cl-grid">{r.lights.map(l => <LightCell key={l.k} l={l} onOpen={onOpen} />)}</div>
            </>)}
            {evening && <Evening kicker={t('Сезон {0} · {1} апта', r.name, r.weeks)} title={seasonTitle(r)} top={top} decimals={1} unit={t('орточо упай')} go={t('Жыйынтыкты көрүү')}
                me={place ? { place, total: r.of, won: r.stars.some(s => s.id === me) } : null} onDone={() => { saw(r); setEvening(false); }} />}
        </section>
    );
};
