// The plans as a journey: the level and its light, the next seal to open,
// and the seals themselves, open or still locked.
import React, { useMemo, useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import type { DataFile } from '../types';
import { t } from '../i18n';
import { journeyOf } from '../utils/planGame';
import { isoDay } from '../utils/weekDates';

export const PlanJourney: React.FC<{ data: DataFile; memberId: string }> = ({ data, memberId }) => {
    const j = useMemo(() => journeyOf(data.jattoo, memberId, isoDay(new Date())), [data.jattoo, memberId]);
    const [all, setAll] = useState(false);
    const part = Math.min(1, (j.xp - j.from) / Math.max(1, j.to - j.from));
    const opened = j.seals.filter(s => s.open).length;
    const list = all ? j.seals : [...j.seals.filter(s => s.open), ...j.seals.filter(s => !s.open)].slice(0, 6);
    return (
        <section className="pj" aria-label={t('Жолуңуз')}>
            <div className="pj-top">
                <div className="pj-medal" style={{ ['--p' as string]: `${part * 360}deg` }}>
                    <span className="pj-star" aria-hidden="true" />
                    <b className="font-display tabular">{j.level}</b>
                </div>
                <div className="min-w-0 flex-1">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('{0}-деңгээл', j.level)}</div>
                    <div className="pj-title font-display">{j.title}</div>
                    <div className="pj-bar"><i style={{ width: `${part * 100}%` }} /></div>
                    <div className="pj-xp tabular">{t('{0} нур', j.xp)} · {t('кийинки деңгээлге {0}', Math.max(0, j.to - j.xp))}</div>
                </div>
            </div>
            {j.next && (
                <div className="pj-next">
                    <span className="pj-seal is-next" aria-hidden="true"><b>{j.next.mark}</b></span>
                    <span className="min-w-0 flex-1"><small>{t('Кийинки мөөр')}</small><b>{j.next.name()}</b><em>{j.next.rule()}</em></span>
                    <span className="pj-next-n tabular">{j.next.have}/{j.next.need}</span>
                </div>
            )}
            <div className="pj-seals-h"><span className="eyebrow">{t('Мөөрлөр')}</span><span className="tabular">{opened}/{j.seals.length}</span></div>
            <ul className="pj-seals">
                {list.map(s => (
                    <li key={s.id} data-open={s.open || undefined} data-tier={s.tier} title={s.rule()}>
                        <span className="pj-seal" aria-hidden="true">{s.open ? <b>{s.mark}</b> : <Lock className="w-3.5 h-3.5" />}</span>
                        <b>{s.name()}</b>
                        <small>{s.open ? t('ачылды') : `${s.have}/${s.need}`}</small>
                        {!s.open && <span className="pj-mini"><i style={{ width: `${(s.have / s.need) * 100}%` }} /></span>}
                    </li>
                ))}
            </ul>
            {j.seals.length > 6 && <button type="button" className="pj-all" onClick={() => setAll(a => !a)} aria-expanded={all}>{all ? t('Азыраак') : t('Бардык мөөрлөр')}<ChevronDown className="w-4 h-4" style={{ transform: all ? 'rotate(180deg)' : undefined }} /></button>}
            <p className="pj-how">{t('Нур: угулган ар бир аят 3, хадис 15, дуба 10; окулган ар бир бет 1; бүткөн план 50.')}</p>
        </section>
    );
};
