import type { MetricValues } from '../types';
import { t } from '../i18n';

export const METRIC_UNIT: Partial<Record<keyof MetricValues, () => string>> = {
    'К-К': () => t('бет Куран'), 'СВТ': () => t('салават'), 'КТП': () => t('бет китеп'), 'ТХЖ': () => t('тахажжуд'),
    'ДТА': () => t('күн орозо'), 'ИСТГ': () => t('истигфар, зикир'), 'НФ': () => t('нафил намаз'), 'ТСП': () => t('тасбихат')
};
