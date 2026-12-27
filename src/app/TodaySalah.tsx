import React from 'react';
import { t } from '../i18n';
import { Section } from './AppFrame';
import { go } from './route';
import { SalahDay } from './SalahDay';
import { TodayKaza } from './TodayKaza';
import { useSalah } from './salahStore';
import type { City } from '../utils/prayer';
import { currentSalah, gaps, salahDay } from '../utils/salah';
import { dayKey } from '../utils/zikr';

export const TodaySalah: React.FC<{ now: Date; city: City; children?: React.ReactNode }> = ({ now, city, children }) => {
    const [store] = useSalah();
    const day = salahDay(city, now), open = gaps(store, day), left = open.length;
    return (
        <Section eyebrow={t('Намаздарым')} action={<button type="button" className="eyebrow hit sd-book" style={{ color: 'var(--gold)' }} onClick={() => go(left ? `#/salah/${dayKey(open[0].d)}` : '#/salah')} aria-label={left ? `${t('Күндөлүк')}, ${t('{0} намаз белгиленген жок', left)}` : undefined}>{t('Күндөлүк')}{left > 0 && <i className="tabular">{left}</i>}</button>}>
            <SalahDay key={dayKey(day)} day={day} now={now} city={city} />
            {children}
            <TodayKaza now={now} prayer={currentSalah(city, now)} />
        </Section>
    );
};
