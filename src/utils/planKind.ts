// The kinds of plans and notes (see components/PlanKind.tsx): each with its
// sign, its name and its unit, the same on every page.
import { BookOpen, BookOpenText, Brain, CircleDot, HandHeart, Library, ScrollText, Sparkles } from 'lucide-react';
import type React from 'react';
import { t } from '../i18n';
import type { JattooCategory, JattooGoal, JattooRecord } from './jattoo';

export type PlanKind = JattooCategory | 'reading' | 'book';

export const KINDS: Record<PlanKind, { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: () => string; unit: (n: number) => string }> = {
    quran: { icon: BookOpenText, label: () => t('Куран жаттоо'), unit: n => t('{0} аят', n) },
    hadith: { icon: ScrollText, label: () => t('Хадис жаттоо'), unit: n => t('{0} хадис', n) },
    dua: { icon: HandHeart, label: () => t('Дуба жаттоо'), unit: n => t('{0} дуба', n) },
    zikr: { icon: CircleDot, label: () => t('Зикир жаттоо'), unit: n => t('{0} зикир', n) },
    names: { icon: Sparkles, label: () => t('99 ысым'), unit: n => t('{0} ысым', n) },
    other: { icon: Brain, label: () => t('Башка жаттоо'), unit: n => t('{0} бөлүм', n) },
    reading: { icon: BookOpen, label: () => t('Куран окуу'), unit: n => t('{0} бет', n) },
    book: { icon: Library, label: () => t('Китеп окуу'), unit: n => t('{0} бет', n) }
};

/** A plan's kind: its track first (reading, book), else what is memorized. */
export const kindOfGoal = (g: Pick<JattooGoal, 'track' | 'category'>): PlanKind => (g.track === 'reading' ? 'reading' : g.track === 'book' ? 'book' : g.category);
export const kindOfRecord = (r: Pick<JattooRecord, 'category'>): PlanKind => r.category;
export const kindLabel = (k: PlanKind) => KINDS[k].label();
/** "12 аят", "40 бет": the unit of the kind. */
export const kindUnit = (k: PlanKind, n: number) => KINDS[k].unit(n);

