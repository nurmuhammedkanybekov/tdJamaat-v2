import React from 'react';
import { ChevronRight } from 'lucide-react';
import { t } from '../i18n';
import { Section } from './AppFrame';
import { go } from './route';
import { SalahDay } from './SalahDay';
import { TodayKaza } from './TodayKaza';
import { useSalah } from './salahStore';
import type { City } from '../utils/prayer';
import { currentSalah, gaps, salahDay } from '../utils/salah';
import { dayKey } from '../utils/zikr';

export const TodaySalah: React.FC<{ now: Date; city: City }> = ({ now, city }) => {
    const [store] = useSalah();
    const day = salahDay(city, now), open = gaps(store, day), left = open.length;
    return (
        <Section eyebrow={t('Намаздарым')} action={<button type="button" className="eyebrow hit" style={{ color: 'var(--gold)' }} onClick={() => go('#/salah')}>{t('Күндөлүк')}</button>}>
            <SalahDay key={dayKey(day)} day={day} now={now} city={city} />
            {left > 0 && <button type="button" className="sd-gap" onClick={() => go(`#/salah/${dayKey(open[0].d)}`)}>{t('Акыркы күндөрдөн {0} намаз белгиленген жок', left)}<ChevronRight className="w-4 h-4" /></button>}
            <TodayKaza now={now} prayer={currentSalah(city, now)} />
        </Section>
    );
};
