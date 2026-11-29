// The game in the plans: what has been memorized (heard) and read gives
// light (нур), light gives a level, and some steps unlock seals. Only what
// a captain has heard counts for memorization, as elsewhere.
import { t } from '../i18n';
import type { JattooGoal, JattooRecord } from './jattoo';
import type { StudyEntry } from './plans';
import { planView } from './plans';

export interface Seal { id: string; name: () => string; rule: () => string; have: number; need: number; open: boolean; mark: string }
export interface Journey { xp: number; level: number; title: string; from: number; to: number; seals: Seal[]; next: Seal | null; weeks: number }

const PER: Record<JattooRecord['category'], number> = { quran: 3, hadith: 15, dua: 10, zikr: 8, names: 4, other: 10 };
/** Light needed to reach level n (1-based): 0, 100, 300, 600, 1000, 1500, … */
export const levelAt = (n: number) => 50 * (n - 1) * n;
const TITLES = () => [t('Башталыш'), t('Талапкер'), t('Шакирт'), t('Тырышчаак'), t('Талыкпас'), t('Билим издөөчү'), t('Жаттоо жолунда'), t('Устаттын жолунда')];

const weekOf = (day: string) => { const d = new Date(`${day.slice(0, 10)}T12:00:00Z`); const on = (d.getUTCDay() + 3) % 7; d.setUTCDate(d.getUTCDate() - on); return d.toISOString().slice(0, 10); };

export const journeyOf = (j: { goals: JattooGoal[]; records: JattooRecord[]; log?: StudyEntry[] } | undefined, memberId: string, today: string): Journey => {
    const goals = (j?.goals ?? []).filter(g => g.memberId === memberId);
    const heard = (j?.records ?? []).filter(r => r.memberId === memberId && r.verified !== false);
    const log = (j?.log ?? []).filter(e => e.memberId === memberId);
    const views = goals.map(g => planView(g, j?.records ?? [], j?.log ?? [], today));
    const sum = (c: JattooRecord['category']) => heard.filter(r => r.category === c).reduce((s, r) => s + (r.amount || 0), 0);
    const readPages = log.filter(e => e.track === 'reading').reduce((s, e) => s + (e.amount || 0), 0);
    const bookPages = log.filter(e => e.track === 'book').reduce((s, e) => s + (e.amount || 0), 0);
    const done = views.filter(v => v.state === 'done');
    const onTime = done.filter(v => !v.plan.dueDate || (v.lastDay ?? today) <= v.plan.dueDate).length;
    const weeks = new Set([...heard.map(r => weekOf(r.recitedOn)), ...log.map(e => weekOf(e.onDay))]).size;
    const xp = Math.round(heard.reduce((s, r) => s + (r.amount || 0) * PER[r.category], 0) + readPages + bookPages * 0.5 + done.length * 50);
    let level = 1;
    while (xp >= levelAt(level + 1)) level++;
    const titles = TITLES();
    const seal = (id: string, mark: string, name: () => string, rule: () => string, have: number, need: number): Seal => ({ id, mark, name, rule, have: Math.min(have, need), need, open: have >= need });
    const seals = [
        seal('first', 'I', () => t('Биринчи кадам'), () => t('Биринчи планды коюу'), goals.length, 1),
        seal('heard', '✓', () => t('Биринчи угулду'), () => t('Жаттаганыңызды капитанга айтып берүү'), heard.length, 1),
        seal('ayah10', '10', () => t('Он аят'), () => t('10 аят жаттоо (угулган)'), sum('quran'), 10),
        seal('ayah100', '100', () => t('Жүз аят'), () => t('100 аят жаттоо (угулган)'), sum('quran'), 100),
        seal('hadith5', 'H', () => t('Беш хадис'), () => t('5 хадис жаттоо'), sum('hadith'), 5),
        seal('dua5', 'D', () => t('Беш дуба'), () => t('5 дуба жаттоо'), sum('dua'), 5),
        seal('pages100', '100', () => t('Жүз бет'), () => t('Куранды 100 бет окуу'), readPages, 100),
        seal('khatm', '604', () => t('Хатм'), () => t('Куранды башынан аягына чейин окуу'), readPages, 604),
        seal('book', 'K', () => t('Биринчи китеп'), () => t('Бир китепти бүтүрүү'), done.filter(v => v.track === 'book').length, 1),
        seal('ontime', '◆', () => t('Убадага бек'), () => t('Планды мөөнөтүндө бүтүрүү'), onTime, 1),
        seal('steady', '4', () => t('Туруктуу'), () => t('4 башка жумада жылыш болуу'), weeks, 4),
        seal('steady12', '12', () => t('Талыкпас'), () => t('12 башка жумада жылыш болуу'), weeks, 12)
    ];
    const next = seals.filter(s => !s.open).sort((a, b) => b.have / b.need - a.have / a.need)[0] ?? null;
    return { xp, level, title: titles[Math.min(level, titles.length) - 1], from: levelAt(level), to: levelAt(level + 1), seals, next, weeks };
};
