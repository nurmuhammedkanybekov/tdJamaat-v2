import type { PlanEmblem } from '../components/BadgeMedal';
// The game in the plans: what has been memorized (heard) and read gives
// light (нур), light gives a level, and some steps unlock seals. Only what
// a captain has heard counts for memorization, as elsewhere.
import { t } from '../i18n';
import type { JattooGoal, JattooRecord } from './jattoo';
import type { StudyEntry } from './plans';
import { planView } from './plans';

export interface Seal { id: string; name: () => string; rule: () => string; have: number; need: number; open: boolean; mark: string; tier: 'bronze' | 'silver' | 'gold'; emblem: PlanEmblem }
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
    const EMBLEM: Record<string, PlanEmblem> = { first: 'sprout', heard: 'heard', ayah10: 'ayah', ayah100: 'ayah', ayah300: 'ayah', hadith5: 'lamp', hadith40: 'lamp', dua5: 'dua', dua20: 'dua', names: 'names', pages100: 'mushaf', pages300: 'mushaf', khatm: 'khatm', khatm2: 'khatm', book: 'book', books3: 'book', ontime: 'hourglass', ontime3: 'hourglass', steady: 'lattice', steady12: 'lattice', steady26: 'lattice' };
    const seal = (id: string, mark: string, name: () => string, rule: () => string, have: number, need: number, tier: Seal['tier'] = 'bronze'): Seal => ({ id, mark, name, rule, have: Math.min(have, need), need, open: have >= need, tier, emblem: EMBLEM[id] ?? 'sprout' });
    const seals = [
        seal('first', 'I', () => t('Биринчи кадам'), () => t('Биринчи планды коюу'), goals.length, 1),
        seal('heard', '✓', () => t('Биринчи угулду'), () => t('Жаттаганыңызды капитанга айтып берүү'), heard.length, 1),
        seal('ayah10', '10', () => t('Он аят'), () => t('10 аят жаттоо (угулган)'), sum('quran'), 10),
        seal('ayah100', '100', () => t('Жүз аят'), () => t('100 аят жаттоо (угулган)'), sum('quran'), 100, 'silver'),
        seal('ayah300', '300', () => t('Үч жүз аят'), () => t('300 аят жаттоо (угулган)'), sum('quran'), 300, 'gold'),
        seal('hadith5', 'H', () => t('Беш хадис'), () => t('5 хадис жаттоо'), sum('hadith'), 5),
        seal('hadith40', '40', () => t('Кырк хадис'), () => t('40 хадис жаттоо: Нававинин кыркы сыяктуу'), sum('hadith'), 40, 'gold'),
        seal('dua5', 'D', () => t('Беш дуба'), () => t('5 дуба жаттоо'), sum('dua'), 5),
        seal('dua20', '20', () => t('Дубалар китеби'), () => t('20 дуба жаттоо'), sum('dua'), 20, 'silver'),
        seal('names', '99', () => t('Асмаул Хусна'), () => t('Аллахтын 99 ысымын жаттоо'), sum('names'), 99, 'gold'),
        seal('pages100', '100', () => t('Жүз бет'), () => t('Куранды 100 бет окуу'), readPages, 100),
        seal('pages300', '300', () => t('Үч жүз бет'), () => t('Куранды 300 бет окуу'), readPages, 300, 'silver'),
        seal('khatm', '604', () => t('Хатм'), () => t('Куранды башынан аягына чейин окуу'), readPages, 604, 'gold'),
        seal('khatm2', 'II', () => t('Экинчи хатм'), () => t('Куранды эки жолу толук окуу'), readPages, 1208, 'gold'),
        seal('book', 'K', () => t('Биринчи китеп'), () => t('Бир китепти бүтүрүү'), done.filter(v => v.track === 'book').length, 1),
        seal('books3', 'III', () => t('Китеп сүйөр'), () => t('Үч китепти бүтүрүү'), done.filter(v => v.track === 'book').length, 3, 'silver'),
        seal('ontime', '◆', () => t('Убадага бек'), () => t('Планды мөөнөтүндө бүтүрүү'), onTime, 1),
        seal('ontime3', '◆◆', () => t('Сөзүнө туруктуу'), () => t('Үч планды мөөнөтүндө бүтүрүү'), onTime, 3, 'silver'),
        seal('steady', '4', () => t('Туруктуу'), () => t('4 башка жумада жылыш болуу'), weeks, 4),
        seal('steady12', '12', () => t('Талыкпас'), () => t('12 башка жумада жылыш болуу'), weeks, 12, 'silver'),
        seal('steady26', '26', () => t('Жарым жыл'), () => t('26 башка жумада жылыш болуу'), weeks, 26, 'gold')
    ];
    const next = seals.filter(s => !s.open).sort((a, b) => b.have / b.need - a.have / a.need)[0] ?? null;
    return { xp, level, title: titles[Math.min(level, titles.length) - 1], from: levelAt(level), to: levelAt(level + 1), seals, next, weeks };
};
