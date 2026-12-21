import React, { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { t } from '../i18n';
import { SALAWAT_IDS, weekTotals, loadPractice, pagesCount } from './practice';
import { dayKey, loadZikr } from '../utils/zikr';
import type { MetricValues } from '../types';
import { cleanTahajjud } from '../utils/tahajjud';
import { appWeekOf, APP_METRICS } from '../utils/appWeek';
import { metricLabel, metricName } from '../utils/metrics';
import { formatWeekRange } from '../utils/weekDates';

const addDays = (k: string, n: number) => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };

const countsFor = (start: string, end: string) => {
    const zikr = loadZikr(), practice = loadPractice();
    let salawat = 0, other = 0, tasbihat = 0, pages = 0;
    for (let k = start, i = 0; k <= end && i < 14; k = addDays(k, 1), i++) {
        for (const [id, n] of Object.entries(zikr.days[k] ?? {})) { if (SALAWAT_IDS.has(id)) salawat += n; else other += n; }
        tasbihat += (practice.tasbihat[k] ?? []).length;
        pages += pagesCount(practice, k);
    }
    const th = cleanTahajjud(zikr.tahajjud);
    const rounds = th.rounds.map(r => ({ start: r.start, nights: th.nights }));
    return appWeekOf([{ day: start, salawat, zikr: other, tasbihat, pages }], rounds, start, end, true);
};

export const AppWeekCard: React.FC<{ weekNumber: number; start?: string | null; end?: string | null; entered?: MetricValues | null }> = ({ weekNumber, start, end, entered }) => {
    const [, bump] = useState(0);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        ['tdjamaat-zikr', 'tdjamaat-practice'].forEach(e => window.addEventListener(e, on));
        return () => ['tdjamaat-zikr', 'tdjamaat-practice'].forEach(e => window.removeEventListener(e, on));
    }, []);
    const today = dayKey(new Date());
    const wk = start && end ? { start, end } : (() => { const w = weekTotals(loadZikr(), loadPractice()); return { start: w.start, end: w.end }; })();
    if (!start && !entered && wk.end < today) return null;
    const now = wk.start <= today && today <= wk.end;
    const future = wk.start > today;
    if (future) return null;
    const app = countsFor(wk.start, wk.end);
    const known = APP_METRICS.filter(k => app[k] !== undefined);
    const empty = known.every(k => !app[k]);
    const title = now ? t('Бул аптада колдонмо санады') : t('{0}-аптада колдонмо санады', weekNumber);
    return (
        <section className="awc" aria-label={title}>
            <div className="awc-head">
                <span className="eyebrow"><Smartphone className="w-3.5 h-3.5" />{title}</span>
                <span className="awc-range tabular">{formatWeekRange(wk.start, wk.end)}</span>
            </div>
            {empty && !now && !entered ? <p className="awc-empty">{t('Бул аптада колдонмодо эч нерсе саналган эмес.')}</p> : (
                <dl className="awc-grid">
                    {known.map(k => (
                        <div key={k}>
                            <dt title={metricName(k)}>{metricLabel(k)}</dt>
                            <dd className="font-display tabular">{app[k]}</dd>
                            {entered && <dd className="awc-entered tabular" title={t('Жыйынтыкка кирген сан')} data-more={(entered[k] ?? 0) > (app[k] ?? 0) || undefined}>{t('жыйынтыкта {0}', entered[k] ?? 0)}</dd>}
                        </div>
                    ))}
                </dl>
            )}
            <p className="awc-note">{entered
                ? t('Үстүндө колдонмо санаганы, астында капитан жыйынтыкка киргизген сан (кагаз менен колдонмонун чоңу).')
                : now
                    ? t('Капитаныңыз ушул сандарды кагаздын жанында көрөт. Кагазга аптанын жалпы санын жазыңыз (колдонмодогусу менен кошо): капитан экөөнүн чоңун алат, кошпойт. Китеп, орозо жана нафил намаздар кагаздан гана.')
                    : t('Бул апта азырынча жыйынтыкка киргизиле элек. Капитан ушул сандарды кагаздын жанында көрөт.')}</p>
        </section>
    );
};
