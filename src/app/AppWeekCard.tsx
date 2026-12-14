// On a member's own page: what the app has counted this jamaat week, which
// is what the captain sees beside the paper sheet (src/components/AppMarks).
// From this phone alone: no request. Says the one rule both sides keep: the
// paper holds the week's whole number; the larger of the two is taken.
import React, { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { t } from '../i18n';
import { weekTotals, loadPractice } from './practice';
import { loadZikr } from '../utils/zikr';
import { cleanTahajjud } from '../utils/tahajjud';
import { appWeekOf, APP_METRICS } from '../utils/appWeek';
import { metricLabel, metricName } from '../utils/metrics';
import { formatWeekRange } from '../utils/weekDates';

export const AppWeekCard: React.FC = () => {
    const [, bump] = useState(0);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        ['tdjamaat-zikr', 'tdjamaat-practice'].forEach(e => window.addEventListener(e, on));
        return () => ['tdjamaat-zikr', 'tdjamaat-practice'].forEach(e => window.removeEventListener(e, on));
    }, []);
    const zikr = loadZikr();
    const w = weekTotals(zikr, loadPractice());
    // Tahajjud reaches the captain only within a forty-night round (as there).
    const th = cleanTahajjud(zikr.tahajjud);
    const rounds = th.rounds.map(r => ({ start: r.start, nights: th.nights }));
    const app = appWeekOf([{ day: w.start, salawat: w.salawat, zikr: w.zikr, tasbihat: w.tasbihat, pages: w.pages }], rounds, w.start, w.end, true);
    const known = APP_METRICS.filter(k => app[k] !== undefined);
    return (
        <section className="awc" aria-label={t('Бул аптада колдонмо санады')}>
            <div className="awc-head">
                <span className="eyebrow"><Smartphone className="w-3.5 h-3.5" />{t('Бул аптада колдонмо санады')}</span>
                <span className="awc-range tabular">{formatWeekRange(w.start, w.end)}</span>
            </div>
            <dl className="awc-grid">
                {known.map(k => (
                    <div key={k}>
                        <dt title={metricName(k)}>{metricLabel(k)}</dt>
                        <dd className="font-display tabular">{app[k]}</dd>
                    </div>
                ))}
            </dl>
            <p className="awc-note">{t('Капитаныңыз ушул сандарды кагаздын жанында көрөт. Кагазга аптанын жалпы санын жазыңыз (колдонмодогусу менен кошо): капитан экөөнүн чоңун алат, кошпойт. Китеп, орозо жана нафил намаздар кагаздан гана.')}</p>
        </section>
    );
};
