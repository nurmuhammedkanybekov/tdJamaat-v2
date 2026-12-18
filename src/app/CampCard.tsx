// The camp at the head of the Challenges page: its name, when it starts (or
// which day it is on), its days as diamonds on a line, and where one stands
// (registered, asked, or not yet in). Shown while a camp is near, on or just
// over, to those signed in. Reads only what the phone already knows, then
// asks the database at most every ten minutes.
import React, { useEffect, useState } from 'react';
import { Check, ChevronRight, Radio } from 'lucide-react';
import { CAMP_EVENT, keptCamp, loadCamp } from '../services/campService';
import { dayOf, phaseOf } from '../utils/camp';
import { dayKey } from '../utils/zikr';
import { dateLocale, t } from '../i18n';
import { go } from './route';
import { Medallion } from '../components/Ornament';

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const toDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const dm = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`);
const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export const CampCard: React.FC = () => {
    const [kept, setKept] = useState(keptCamp);
    useEffect(() => {
        const on = () => setKept(keptCamp());
        window.addEventListener(CAMP_EVENT, on);
        loadCamp().then(k => setKept(k)).catch(() => undefined);
        return () => window.removeEventListener(CAMP_EVENT, on);
    }, []);
    const camp = kept?.camp;
    if (!camp || !kept?.uid) return null;

    const phase = phaseOf(camp);
    const WD = [t('Жк'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];
    const first = toDate(camp.firstDay), last = toDate(camp.lastDay);
    const days: Date[] = [];
    for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) days.push(new Date(d));
    const { day } = dayOf(camp, dayKey(new Date()));
    const start = new Date(camp.startsAt);
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const when = phase === 'soon'
        ? (start.toDateString() === new Date().toDateString() ? t('Бүгүн саат {0} башталат', hm(start))
            : start.toDateString() === tomorrow.toDateString() ? t('Эртең саат {0} башталат', hm(start))
                : t('{0}, саат {1} башталат', dm(start), hm(start)))
        : phase === 'on' ? t('Жүрүп жатат · {0}-күн', day) : t('Мелдеш бүттү. Аллах кабыл кылсын.');
    const range = first.getMonth() === last.getMonth() ? `${first.getDate()}–${dm(last)}` : `${dm(first)} – ${dm(last)}`;

    return (
        <button type="button" className="cmh" data-phase={phase} onClick={() => go('#/challenges/camp')}>
            <span className="cmh-orn" aria-hidden="true"><Medallion size={300} className="spin-slow" /></span>
            <span className="eyebrow">{t('Мелдеш')} · {range}</span>
            <b className="font-display">{camp.name}</b>
            <span className="cmh-when">{phase === 'on' && <Radio className="w-3.5 h-3.5" />}{when}</span>
            <span className="cmh-days" aria-hidden="true">
                {days.map((d, i) => (
                    <span key={i} data-done={phase === 'over' || (phase === 'on' && i + 1 < day) || undefined} data-now={(phase === 'on' && i + 1 === day) || undefined}>
                        <i /><small>{WD[d.getDay()]}</small><b className="tabular">{d.getDate()}</b>
                    </span>
                ))}
            </span>
            <span className="cmh-foot">
                {kept.status === 'in' ? <span className="is-in"><Check className="w-3.5 h-3.5" />{t('Катталдыңыз')}</span>
                    : kept.status === 'asked' ? <span>{t('Сурамыңыз күтүүдө')}</span>
                        : phase === 'over' ? <span /> : <span className="is-in">{t('Катышуу үчүн басыңыз')}</span>}
                <span className="cmh-go">{phase === 'over' ? t('Жыйынтык') : t('Тизме')}<ChevronRight className="w-3.5 h-3.5" /></span>
            </span>
        </button>
    );
};
