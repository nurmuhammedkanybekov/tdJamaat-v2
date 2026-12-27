import React from 'react';
import { NotebookPen } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { SalahDay } from './SalahDay';
import { useSalah } from './salahStore';
import type { City } from '../utils/prayer';
import { gaps, salahDay } from '../utils/salah';
import { dayKey } from '../utils/zikr';

/** The prayers of today, in the first screen: when they are and whether they are done. */
export const TodaySalah: React.FC<{ now: Date; city: City }> = ({ now, city }) => {
    const day = salahDay(city, now);
    return <SalahDay key={dayKey(day)} day={day} now={now} city={city} />;
};

/** The way to the prayer journal. The number is how many past prayers are still without a mark. */
export const JournalTool: React.FC<{ now: Date; city: City }> = ({ now, city }) => {
    const [store] = useSalah();
    const open = gaps(store, salahDay(city, now)), left = open.length;
    return (
        <button type="button" onClick={() => go(left ? `#/salah/${dayKey(open[0].d)}` : '#/salah')} aria-label={left ? `${t('Күндөлүк')}, ${t('{0} намаз белгиленген жок', left)}` : undefined}>
            <NotebookPen strokeWidth={1.4} /><span>{t('Күндөлүк')}</span>{left > 0 && <i className="tabular">{left}</i>}
        </button>
    );
};
