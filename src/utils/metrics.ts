import type { MetricValues, MiniCard } from '../types';
import { isEnglish, isRussian } from '../i18n';

const METRIC_KY: Record<keyof MetricValues, string> = {
    'К-К': 'Курани-Карим окуу',
    'СВТ': 'Салават',
    'КТП': 'Китеп окуу',
    'ТХЖ': 'Тахажжуд намазы',
    'ДТА': 'Орозо',
    'ИСТГ': 'Истигфар, зикир',
    'НФ': 'Нафил намаздар',
    'ТСП': 'Тасбихат'
};

const METRIC_EN: Record<keyof MetricValues, { code: string; name: string }> = {
    'К-К': { code: 'QUR', name: 'Quran reading' },
    'СВТ': { code: 'SLW', name: 'Salawat' },
    'КТП': { code: 'BOOK', name: 'Book reading' },
    'ТХЖ': { code: 'THJ', name: 'Tahajjud prayer' },
    'ДТА': { code: 'FAST', name: 'Fasting' },
    'ИСТГ': { code: 'ISTG', name: 'Istighfar & dhikr' },
    'НФ': { code: 'NFL', name: 'Nafl prayers' },
    'ТСП': { code: 'TSB', name: 'Tasbihat' }
};

const METRIC_RU: Record<keyof MetricValues, string> = {
    'К-К': 'Чтение Корана',
    'СВТ': 'Салават',
    'КТП': 'Чтение книг',
    'ТХЖ': 'Тахаджуд-намаз',
    'ДТА': 'Пост',
    'ИСТГ': 'Истигфар и зикр',
    'НФ': 'Нафиль-намазы',
    'ТСП': 'Тасбихат'
};

const CARD_KY: Record<keyof MiniCard, string> = {
    'БГМДТ': 'Багымдат намазы',
    'КПТ': 'Куптан намазы',
    'И-Н.2': '«Ислам негиздери» китеби',
    'КИТЕП': 'Китеп',
    'СПОРТ': 'Спорт',
    'ТСПХ': 'Тасбихат',
    'БАБХ': '«Бир аят, бир хадис»'
};

const CARD_EN: Record<keyof MiniCard, { code: string; name: string }> = {
    'БГМДТ': { code: 'FAJR', name: 'Fajr prayer' },
    'КПТ': { code: 'ISHA', name: 'Isha prayer' },
    'И-Н.2': { code: 'IN-2', name: '“Islam Negizderi” book' },
    'КИТЕП': { code: 'BOOK', name: 'Book' },
    'СПОРТ': { code: 'SPORT', name: 'Sport' },
    'ТСПХ': { code: 'TSB', name: 'Tasbihat' },
    'БАБХ': { code: '1A1H', name: '“One Ayah, One Hadith”' }
};

const CARD_RU: Record<keyof MiniCard, string> = {
    'БГМДТ': 'Намаз фаджр',
    'КПТ': 'Намаз иша',
    'И-Н.2': 'Книга «Ислам негиздери»',
    'КИТЕП': 'Книга',
    'СПОРТ': 'Спорт',
    'ТСПХ': 'Тасбихат',
    'БАБХ': '«Один аят, один хадис»'
};

export const metricLabel = (k: keyof MetricValues): string => (isEnglish() ? METRIC_EN[k]?.code ?? k : k);
export const metricName = (k: keyof MetricValues): string => (isEnglish() ? METRIC_EN[k]?.name : isRussian() ? METRIC_RU[k] : METRIC_KY[k]) ?? k;
export const cardLabel = (k: keyof MiniCard): string => (isEnglish() ? CARD_EN[k]?.code ?? k : k);
export const cardName = (k: keyof MiniCard): string => (isEnglish() ? CARD_EN[k]?.name : isRussian() ? CARD_RU[k] : CARD_KY[k]) ?? k;
