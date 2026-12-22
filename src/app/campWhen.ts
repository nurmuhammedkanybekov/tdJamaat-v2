import { dayOf, endsAt, phaseOf, type Camp } from '../utils/camp';
import { dayKey } from '../utils/zikr';
import { dateLocale, t } from '../i18n';

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
export const toDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const dm = (d: Date) => (dateLocale() ? d.toLocaleDateString(dateLocale()!, { day: 'numeric', month: 'long' }) : `${d.getDate()}-${KY_MONTHS[d.getMonth()]}`);
export const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

const seenKey = (c: Camp) => `tdjamaat-camp-seen-${c.id}-${endsAt(c).getTime()}`;
export const resultSeen = (c: Camp) => { try { return localStorage.getItem(seenKey(c)) !== null; } catch { return true; } };
export const sawResult = (c: Camp) => { try { localStorage.setItem(seenKey(c), '1'); } catch {} };

export const campRange = (camp: Camp) => {
    const first = toDate(camp.firstDay), last = toDate(camp.lastDay);
    return first.getMonth() === last.getMonth() ? `${first.getDate()}–${dm(last)}` : `${dm(first)} – ${dm(last)}`;
};

export const campWhen = (camp: Camp, now = new Date()) => {
    const phase = phaseOf(camp, now);
    const start = new Date(camp.startsAt);
    const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
    if (phase === 'soon') return start.toDateString() === now.toDateString() ? t('Бүгүн саат {0} башталат', hm(start))
        : start.toDateString() === tomorrow.toDateString() ? t('Эртең саат {0} башталат', hm(start))
            : t('{0}, саат {1} башталат', dm(start), hm(start));
    if (phase === 'on' && camp.closedAt) { const end = new Date(camp.closedAt); return t('Жүрүп жатат · {0} саат {1} бүтөт', end.toDateString() === now.toDateString() ? t('бүгүн') : dm(end), hm(end)); }
    return phase === 'on' ? t('Жүрүп жатат · {0}-күн', dayOf(camp, dayKey(now)).day) : t('Мелдеш бүттү. Аллах кабыл кылсын.');
};
