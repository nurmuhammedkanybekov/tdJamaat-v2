import { t } from '../i18n';

/** The constellations that light up in turn over Ala-Too. */
export const SIGNS: Record<string, () => string> = {
    UMa: () => t('Жетиген'), Tau: () => t('Торпок'), Ori: () => t('Орион'), Cas: () => t('Кассиопея'), Cyg: () => t('Ак куу'), Lyr: () => t('Лира'),
    Gem: () => t('Эгиздер'), Leo: () => t('Арстан'), Aql: () => t('Бүркүт'), Peg: () => t('Пегас')
};
export const SEVEN_SISTERS = () => t('Үркөр');
