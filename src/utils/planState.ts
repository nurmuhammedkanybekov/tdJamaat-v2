// How a plan stands, in words and colour (plans page and profiles).
import { t } from '../i18n';
import type { PlanState } from './plans';

export const PLAN_STATE: Record<PlanState, { label: () => string; tone: string }> = {
    done: { label: () => t('Бүттү'), tone: 'var(--success)' },
    ontrack: { label: () => t('Пландагыдай'), tone: 'var(--gold)' },
    behind: { label: () => t('Артта калды'), tone: 'var(--danger)' },
    overdue: { label: () => t('Мөөнөтү өттү'), tone: 'var(--danger)' },
    open: { label: () => t('Мөөнөтсүз'), tone: 'var(--text-muted)' },
    paused: { label: () => t('Тындырылган'), tone: 'var(--text-muted)' },
    dropped: { label: () => t('Ташталган'), tone: 'var(--text-muted)' },
    stalled: { label: () => t('Үч жумадан бери жылыш жок'), tone: 'var(--danger)' }
};
