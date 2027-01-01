import type React from 'react';
import { AwardsIcon, HousesIcon, JamaatIcon, SeasonIcon, WeekIcon } from './TabIcons';
import { t } from '../i18n';

export type ActiveView = 'overview' | 'teams' | 'season' | 'awards' | 'community';

export const TABS: { key: ActiveView; label: string; short: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number; full?: boolean }> }[] = [
    { key: 'overview', label: t('Апта'), short: t('Апта'), icon: WeekIcon },
    { key: 'teams', label: t('Үйлөр'), short: t('Үйлөр'), icon: HousesIcon },
    { key: 'season', label: t('Сезон'), short: t('Сезон'), icon: SeasonIcon },
    { key: 'awards', label: t('Сыйлыктар'), short: t('Сыйлык'), icon: AwardsIcon },
    { key: 'community', label: t('Жамаат'), short: t('Жамаат'), icon: JamaatIcon }
];

export const LEGACY_VIEWS: Record<string, ActiveView> = { progress: 'season', reports: 'season' };
