// The scoring formula, explained by doing: a calculator to try a plan and a
// fact on any metric, the curve that softens going over the plan, the
// weights side by side, and what a house's rating is made of.
import React, { useMemo, useState } from 'react';
import { Minus, Plus, ChevronDown } from 'lucide-react';
import { MINI_CARD_POINTS, creditedPercentage, weights } from '../utils/scoring';
import { TAZALYK_MAX } from '../utils/tazalyk';
import { PLAN_SCORE } from '../utils/insights';
import { Sheet } from './ui';
import { t } from '../i18n';
import { metricLabel, metricName } from '../utils/metrics';
import type { MetricValues } from '../types';

type Key = keyof MetricValues;
const KEYS = Object.keys(weights) as Key[];
const r1 = (x: number) => Math.round(x * 10) / 10;

const Stepper: React.FC<{ label: string; value: number; onChange: (v: number) => void; max?: number }> = ({ label, value, onChange, max = 200 }) => (
    <label className="fx-step">
        <span className="eyebrow">{label}</span>
        <span className="fx-step-in">
            <button type="button" onClick={() => onChange(Math.max(0, value - 1))} aria-label="−"><Minus className="w-4 h-4" /></button>
            <input type="number" inputMode="numeric" min={0} max={max} value={value} onChange={e => onChange(Math.max(0, Math.min(max, Number(e.target.value) || 0)))} className="font-display tabular" />
            <button type="button" onClick={() => onChange(Math.min(max, value + 1))} aria-label="+"><Plus className="w-4 h-4" /></button>
        </span>
    </label>
);

/** done % (0–800) against credited % — straight to 100, then bending. */
const Curve: React.FC<{ pct: number }> = ({ pct }) => {
    const W = 320, H = 150, maxX = 800, maxY = creditedPercentage(maxX);
    const x = (v: number) => 28 + (v / maxX) * (W - 40);
    const y = (v: number) => H - 22 - (v / maxY) * (H - 36);
    const pts = Array.from({ length: 81 }, (_, i) => i * 10).map(v => `${x(v)},${y(creditedPercentage(v))}`).join(' ');
    const p = Math.min(pct, maxX);
    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="fx-curve" role="img" aria-label={t('Пландан ашканы: ар бир кошумча 100% азыраак упай берет')}>
            {[100, 200, 400, 800].map(v => <g key={v}><line x1={x(v)} x2={x(v)} y1={y(0)} y2={8} className="fx-grid" /><text x={x(v)} y={H - 6} textAnchor="middle" className="fx-ax">{v}%</text></g>)}
            {[100, 200, 300].map(v => <g key={v}><line x1={28} x2={W - 12} y1={y(v)} y2={y(v)} className="fx-grid" /><text x={22} y={y(v) + 3} textAnchor="end" className="fx-ax">{v}</text></g>)}
            <polyline points={`${x(0)},${y(0)} ${x(maxX)},${y(maxX * (maxY / maxX))}`} className="fx-line-plain" />
            <polyline points={pts} className="fx-line" />
            <line x1={x(p)} x2={x(p)} y1={y(0)} y2={y(creditedPercentage(p))} className="fx-drop" />
            <circle cx={x(p)} cy={y(creditedPercentage(p))} r={5} className="fx-dot" />
        </svg>
    );
};

export const FormulaSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const [key, setKey] = useState<Key>('К-К');
    const [plan, setPlan] = useState(7);
    const [fact, setFact] = useState(10);
    const [more, setMore] = useState(false);
    const [trying, setTrying] = useState(false);
    const done = plan > 0 ? (fact / plan) * 100 : 0;
    const credited = creditedPercentage(done);
    const points = (credited / 100) * weights[key];
    const sorted = useMemo(() => [...KEYS].sort((a, b) => weights[b] - weights[a]), []);
    const maxW = weights[sorted[0]];
    const house = [
        { k: 'm', label: t('Мүчөлөрдүн орточо упайы'), v: PLAN_SCORE, note: t('100% планда') },
        { k: 'c', label: t('Мини-карта'), v: MINI_CARD_POINTS * 7, note: t('7 иш × {0}', MINI_CARD_POINTS) },
        { k: 't', label: t('Тазалык'), v: TAZALYK_MAX, note: t('күйгүзүлгөн апталарда') }
    ];
    const houseMax = house.reduce((s, x) => s + x.v, 0);

    return (
        <Sheet title={t('Упай эсептөө формуласы')} onClose={onClose} width="44rem">
            <div className="fx px-4 sm:px-6 pb-8">
                <p className="fx-intro">{t('Ар бир адамдын упайы анын жумасы планга канчалык жеткенинен турат. Ар бир иштин планы бар; аткарылганы пайыз менен эсептелет, иштин маанисине жараша салмак кошулат. Үйдүн рейтинги анын адамдарынын орточосу, мини-карта жана тазалык.')}</p>
                {/* The whole road in one line. */}
                <ol className="fx-road" aria-label={t('Упай кантип эсептелет')}>
                    <li><b>{t('Факт ÷ План')}</b><span>{t('аткаруу %')}</span></li>
                    <li><b>{t('Ашыгы жумшарат')}</b><span>{t('эсептелген %')}</span></li>
                    <li><b>{t('× Салмак')}</b><span>{t('көрсөткүч упайы')}</span></li>
                    <li><b>Σ</b><span>{t('мүчөнүн упайы')}</span></li>
                    <li className="is-end"><b>{t('Үйдүн рейтинги')}</b><span>{t('орточо + карта + тазалык')}</span></li>
                </ol>

                {/* The weights. */}
                <section className="fx-card">
                    <div className="fx-h"><span className="fx-n">I</span><h3 className="font-display">{t('Салмактар')}</h3></div>
                    <ul className="fx-weights">
                        {sorted.map(k => (
                            <li key={k}>
                                <span className="fx-w-name"><b>{metricLabel(k)}</b><small>{metricName(k)}</small></span>
                                <span className="fx-w-bar"><i style={{ width: `${(weights[k] / maxW) * 100}%` }} /></span>
                                <span className="fx-w-v font-display tabular">{weights[k]}</span>
                            </li>
                        ))}
                    </ul>
                    <p className="fx-small">{t('Бардык планды так 100% аткарган адам')} <b>{PLAN_SCORE}</b> {t('упай алат.')} {t('Ар кимдин планы ролуна жараша коюлат, ошондуктан упай адилеттүү.')}</p>
                </section>

                {/* A house. */}
                <section className="fx-card">
                    <div className="fx-h"><span className="fx-n">II</span><h3 className="font-display">{t('Үйлөрдүн рейтинги')}</h3></div>
                    <div className="fx-stack" aria-hidden="true">
                        {house.map(x => <i key={x.k} data-k={x.k} style={{ flexGrow: x.v }} />)}
                    </div>
                    <ul className="fx-legend">
                        {house.map(x => (
                            <li key={x.k} data-k={x.k}><i /><span><b>{x.label}</b><small>{x.note}</small></span><span className="font-display tabular">{x.k === 'm' ? `~${x.v}` : x.v}</span></li>
                        ))}
                    </ul>
                    <p className="fx-small">{t('Үйлөрдө адам саны ар башка, ошондуктан жалпы эмес,')} <b>{t('орточо')}</b> {t('упай алынат.')} {t('Толук аткарган үй болжол менен {0} упай алат.', Math.round(houseMax))}</p>
                    <button type="button" className="fx-more" aria-expanded={more} onClick={() => setMore(m => !m)}>{t('Кененирээк эрежелер')}<ChevronDown className="w-4 h-4" style={{ transform: more ? 'rotate(180deg)' : undefined }} /></button>
                    {more && (
                        <div className="fx-rules">
                            <p className="fx-formula font-display">{t('Мини-карта = Σ (Факт ÷ План, эң көп 100%) × {0}', MINI_CARD_POINTS)}</p>
                            <p>{t('7 иштин ар бири толук аткарылса {0} упай берет, баары {1} упай. Ар бир иш 100% менен чектелет. Мисалы, СПОРТ планы 1 болсо, 7 жолу кылганда да 100% эсептелет.', MINI_CARD_POINTS, MINI_CARD_POINTS * 7)}</p>
                            <p className="fx-formula font-display">{t('Тазалык = (пункттардын баасы ÷ (5 × пункт саны)) × {0}', TAZALYK_MAX)}</p>
                            <p>{t('Тазалык админ күйгүзгөн апталарда гана кошулат: ар бир пункт 0–5 менен бааланат, үй эң көп {0} упай алат. Бааланбаган үй ал аптада 0 алат.', TAZALYK_MAX)}</p>
                            <p>{t('Үй ал аптанын маалыматын киргизе элек болсо, апта ачык турганда «—» көрсөтүлөт жана эсепке кирбейт. Админ аптаны кулпулагандан кийин, киргизбеген үй ал апта үчүн 0 алат.')}</p>
                        </div>
                    )}
                </section>

                {/* Try it. */}
                <section className="fx-card fx-try">
                    <button type="button" className="fx-try-open" aria-expanded={trying} onClick={() => setTrying(v => !v)}><span className="fx-n">✦</span><span className="font-display">{t('Өзүңүз эсептеп көрүңүз')}</span><ChevronDown className="w-4 h-4" style={{ transform: trying ? 'rotate(180deg)' : undefined }} /></button>
                    {trying && <>
                    <div className="fx-chips" role="radiogroup" aria-label={t('Көрсөткүч')}>
                        {KEYS.map(k => <button key={k} type="button" role="radio" aria-checked={key === k} data-on={key === k || undefined} onClick={() => setKey(k)} title={metricName(k)}>{metricLabel(k)}</button>)}
                    </div>
                    <p className="fx-metric">{metricName(key)} · {t('салмагы')} <b>{weights[key]}</b></p>
                    <div className="fx-calc">
                        <Stepper label={t('План')} value={plan} onChange={setPlan} />
                        <Stepper label={t('Факт')} value={fact} onChange={setFact} />
                    </div>
                    <div className="fx-result">
                        <div><span className="eyebrow">{t('аткаруу %')}</span><b className="font-display tabular">{plan > 0 ? `${Math.round(done)}%` : '0%'}</b></div>
                        <div><span className="eyebrow">{t('эсептелген %')}</span><b className="font-display tabular" data-soft={done > 100 || undefined}>{Math.round(credited)}%</b></div>
                        <div className="is-main"><span className="eyebrow">{t('упай')}</span><b className="font-display tabular">{r1(points)}</b></div>
                    </div>
                    <p className="fx-say">
                        {plan === 0 ? t('План коюлбаса (0), ал көрсөткүч 0% болот.')
                            : done <= 100 ? t('{0}% аткарылды: упай ошол пайыз менен эсептелет.', Math.round(done))
                                : t('Пландан {0} эсе көп. Ашыгы жумшарып эсептелет: {1}% эмес, {2}%.', r1(done / 100), Math.round(done), Math.round(credited))}
                    </p>
                    <Curve pct={done} />
                    <p className="fx-small">{t('Көп аткаруу дайыма көбүрөөк упай берет, бирок бир эле көрсөткүчтү 8 эсе ашыруу бүт аптаны көтөрүп кетпейт. Эмгек эки эсе көбөйгөн сайын +69% кошулат:')}</p>
                    <div className="fx-steps tabular">
                        {[100, 200, 400, 800, 1600].map(x => <div key={x}><span>{x}%</span><b className="font-display">{Math.round(creditedPercentage(x))}%</b></div>)}
                    </div>
                    </>}
                </section>

                {/* Three people, worked out. */}
                <section className="fx-card is-plain">
                    <div className="eyebrow mb-3" style={{ color: 'var(--gold)' }}>{t('Мисал')}</div>
                    <div className="fx-examples">
                        <p><b>{t('Капитан:')}</b> {t('{0}: план 20, факт 15 → 75% → 0.75 × {1} =', metricLabel('К-К'), weights['К-К'])} <b>{t('{0} упай', Math.round(0.75 * weights['К-К'] * 100) / 100)}</b></p>
                        <p><b>{t('Мүчө:')}</b> {t('{0}: план 7, факт 7 → 100% → 1.0 × {1} =', metricLabel('К-К'), weights['К-К'])} <b>{t('{0} упай', weights['К-К'])}</b></p>
                        <p><b>{t('Мүчө:')}</b> {t('{0}: план 7, факт 28 → 400% → эсептелгени {1}% → {2} × {3} =', metricLabel('К-К'), Math.round(creditedPercentage(400)), (creditedPercentage(400) / 100).toFixed(2), weights['К-К'])} <b>{t('{0} упай', Math.round(creditedPercentage(400) / 100 * weights['К-К'] * 10) / 10)}</b> {t('(мурда {0} болчу)', 4 * weights['К-К'])}</p>
                    </div>
                </section>
            </div>
        </Sheet>
    );
};
