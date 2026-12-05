// The cleanliness checklist's items are names the admin types (in Kyrgyz).
// The usual rooms of a house are shown in the reader's language; a name not
// known here is shown as it was typed.
import { t } from '../i18n';

const NAMES: Record<string, () => string> = {
    'ашкана': () => t('Ашкана'),
    'ажаткана жана ванна': () => t('Ажаткана жана ванна'),
    'ажаткана': () => t('Ажаткана'),
    'ванна': () => t('Ванна'),
    'жуунуучу бөлмө': () => t('Ванна'),
    'бөлмөлөр': () => t('Бөлмөлөр'),
    'бөлмө': () => t('Бөлмө'),
    'уктоочу бөлмөлөр': () => t('Уктоочу бөлмөлөр'),
    'коридор жана кире бериш': () => t('Коридор жана кире бериш'),
    'коридор': () => t('Коридор'),
    'кире бериш': () => t('Кире бериш'),
    'жалпы тартип': () => t('Жалпы тартип'),
    'зал': () => t('Зал'),
    'конок бөлмө': () => t('Конок бөлмө'),
    'намазкана': () => t('Намазкана'),
    'балкон': () => t('Балкон'),
    'короо': () => t('Короо'),
    'кир жуучу жай': () => t('Кир жуучу жай'),
    'шкафтар': () => t('Шкафтар'),
    'бут кийим': () => t('Бут кийим'),
    'таштанды': () => t('Таштанды'),
    'муздаткыч': () => t('Муздаткыч')
};

const key = (item: string) => item.trim().toLocaleLowerCase('ky').replace(/\s+/g, ' ');
export const tazName = (item: string): string => NAMES[key(item)]?.() ?? item;
/** Whether the room's name is shown in English and Russian too. */
export const tazKnown = (item: string): boolean => key(item) in NAMES;
