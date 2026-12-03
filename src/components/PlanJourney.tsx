// The plans as a journey: the level and its light, the next seal to open,
// and the seals themselves, open or still locked.
import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { BadgeMedal, PlanEmblemArt } from './BadgeMedal';
import type { Seal } from '../utils/planGame';
import { SEAL_PATHS, STATIONS } from '../utils/planGame';
import { TIER_LABEL } from '../utils/badges';
import type { DataFile } from '../types';
import { t } from '../i18n';
import { journeyOf } from '../utils/planGame';
import { isoDay } from '../utils/weekDates';

/** One seal as a struck medal, in the season awards' hand: its own emblem,
 *  its name on the rim, its metal under it; a locked one muted, with a gold
 *  arc on the rim for how far it is. */
const SealMedal: React.FC<{ s: Seal; size: number }> = ({ s, size }) => (
    <BadgeMedal icon="star" tier={s.tier} size={size} label={s.name()} under={TIER_LABEL[s.tier]} locked={!s.open} progress={s.open ? undefined : s.have / s.need}
        title={`${s.name()} — ${s.rule()}`}
        ornate emblem={<PlanEmblemArt kind={s.emblem} n={s.emblem === 'khatm' || s.need <= 1 ? undefined : String(s.need)} />} />
);

/** `show`: 'head' (the level and the next seal) above the plans, 'seals' (the paths) after them. */
export const PlanJourney: React.FC<{ data: DataFile; memberId: string; show?: 'head' | 'seals' }> = ({ data, memberId, show }) => {
    const j = useMemo(() => journeyOf(data.jattoo, memberId, isoDay(new Date())), [data.jattoo, memberId]);
    const part = Math.min(1, (j.xp - j.from) / Math.max(1, j.to - j.from));
    const [ladder, setLadder] = useState(false);
    const opened = j.seals.filter(s => s.open).length;
    return (
        <section className={`pj ${show ? `is-${show}` : ''}`} aria-label={show === 'seals' ? t('Мөөрлөр') : t('Жолуңуз')}>
            {show !== 'seals' && <>
            <div className="pj-top">
                <span className="pj-lv-medal" aria-hidden="true">
                    <BadgeMedal icon="star" tier={j.station.tier} size={108} label={j.station.name()} under={t('{0}-деңгээл', j.level)} ornate
                        emblem={<PlanEmblemArt kind={j.station.emblem} />} />
                </span>
                <div className="min-w-0 flex-1">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('{0}-деңгээл', j.level)} · {j.level} / {STATIONS.length}</div>
                    <div className="pj-title font-display">{j.title}</div>
                    <p className="pj-meaning">{j.station.meaning()}</p>
                    {j.nextStation && <div className="pj-bar"><i style={{ width: `${part * 100}%` }} /></div>}
                    <div className="pj-xp tabular">{j.nextStation
                        ? <>{t('{0} нур', j.xp)} · {t('кийинки: {0}, дагы {1} нур', j.nextStation.name(), Math.max(0, j.to - j.xp))}</>
                        : t('{0} нур · жолдун эң бийик бекети', j.xp)}</div>
                </div>
            </div>
            <button type="button" className="pj-ladder-b" onClick={() => setLadder(v => !v)} aria-expanded={ladder}>{ladder ? t('Деңгээлдерди жабуу') : t('Бардык деңгээлдер')}<ChevronDown className="w-4 h-4" style={{ transform: ladder ? 'rotate(180deg)' : undefined }} /></button>
            {ladder && (
                <ol className="pj-ladder">
                    {STATIONS.map(st => (
                        <li key={st.n} data-here={st.n === j.level || undefined} data-past={st.n < j.level || undefined}>
                            <BadgeMedal icon="star" tier={st.tier} size={56} locked={st.n > j.level} emblem={<PlanEmblemArt kind={st.emblem} />} />
                            <span className="min-w-0 flex-1">
                                <b>{st.n}. {st.name()}</b>
                                <small>{st.meaning()}</small>
                            </span>
                            <span className="pj-ladder-at tabular">{st.at ? t('{0} нур', st.at) : t('башталыш')}</span>
                        </li>
                    ))}
                </ol>
            )}
            {j.next && (
                <div className="pj-next">
                    <span className="pj-next-medal" aria-hidden="true"><SealMedal s={j.next} size={64} /></span>
                    <span className="min-w-0 flex-1"><small>{t('Кийинки мөөр')}</small><b>{j.next.name()}</b><em>{j.next.rule()}</em></span>
                    <span className="pj-next-n tabular">{j.next.have}/{j.next.need}</span>
                </div>
            )}
            </>}
            {show !== 'head' && <>
            <div className="pj-seals-h"><span className="eyebrow">{t('Мөөрлөр')}</span><span className="tabular">{opened}/{j.seals.length}</span></div>
            {/* Each path: its medals from bronze to gold on one line, gold up to the last one opened. */}
            <ol className="pj-paths">
                {SEAL_PATHS.map(p => {
                    const row = j.seals.filter(x => x.path === p.id);
                    if (!row.length) return null;
                    const got = row.filter(x => x.open).length;
                    return (
                        <li key={p.id} className="pj-path" data-got={got || undefined}>
                            <div className="pj-path-h"><span>{p.name()}</span><span className="tabular">{got} / {row.length}</span></div>
                            <ul className="pj-path-row" style={{ ['--n' as string]: row.length, ['--got' as string]: got }}>
                                <span className="pj-path-line" aria-hidden="true"><i /></span>
                                {row.map(x => (
                                    <li key={x.id} data-open={x.open || undefined} title={`${x.name()} — ${x.rule()}`}>
                                        <span className="pj-medal-s" aria-hidden="true"><SealMedal s={x} size={92} /></span>
                                        <b>{x.name()}</b>
                                        <small className="tabular">{x.open ? t('ачылды') : `${x.have} / ${x.need}`}</small>
                                    </li>
                                ))}
                            </ul>
                        </li>
                    );
                })}
            </ol>
            <p className="pj-how">{t('Нур: угулган ар бир аят 3, хадис 15, дуба 10; окулган ар бир бет 1; бүткөн план 50.')}</p>
            </>}
        </section>
    );
};
