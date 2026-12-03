import type { PlanEmblem } from '../components/BadgeMedal';
// The game in the plans: what has been memorized (heard) and read gives
// light (нур), light gives a level, and some steps unlock seals. Only what
// a captain has heard counts for memorization, as elsewhere.
import { t } from '../i18n';
import type { JattooGoal, JattooRecord } from './jattoo';
import type { StudyEntry } from './plans';
import { planView } from './plans';
import { summarize } from './jattoo';

export type SealPath = 'hifz' | 'hadith' | 'dua' | 'reading' | 'books' | 'word' | 'steady' | 'special';
export interface Seal { path: SealPath; id: string; name: () => string; rule: () => string; have: number; need: number; open: boolean; mark: string; tier: 'bronze' | 'silver' | 'gold'; emblem: PlanEmblem }
export interface Journey { xp: number; level: number; title: string; station: Station; nextStation: Station | null; from: number; to: number; seals: Seal[]; next: Seal | null; weeks: number }

const PER: Record<JattooRecord['category'], number> = { quran: 3, hadith: 15, dua: 10, zikr: 8, names: 4, other: 10 };
/** The levels: eight stations on the path of knowledge, each with what it
 *  means and the light (нур) it takes. Light comes only from real work: an
 *  ayah heard 3, a hadith 15, a dua 10, a page of the Quran read 1, a page of
 *  a book ½, a plan finished 50. So Juz 'Amma heard (564 ayahs) is about the
 *  fourth station, a thousand ayahs the fifth. */
export interface Station { n: number; at: number; name: () => string; meaning: () => string; emblem: PlanEmblem; tier: 'bronze' | 'silver' | 'gold' }
export const STATIONS: Station[] = [
    { n: 1, at: 0, name: () => t('Жолго чыккан'), meaning: () => t('Жол башталды: биринчи план, биринчи жаттоо же окулган бет.'), emblem: 'sprout', tier: 'bronze' },
    { n: 2, at: 150, name: () => t('Талапкер'), meaning: () => t('Билимге талап пайда болду: жаттаганы угулуп, окуганы жазылып жатат.'), emblem: 'lamp', tier: 'bronze' },
    { n: 3, at: 500, name: () => t('Шакирт'), meaning: () => t('Устаттын алдында отурган окуучу: бир нече сүрө же жарым хатмдын эмгеги.'), emblem: 'book', tier: 'bronze' },
    { n: 4, at: 1200, name: () => t('Тырышчаак'), meaning: () => t('Эмгек көрүнө баштады: Амма парасына же бир хатмга жакын.'), emblem: 'hourglass', tier: 'silver' },
    { n: 5, at: 2500, name: () => t('Талыкпас'), meaning: () => t('Чарчабаган: миң аяттын же бир нече хатмдын эмгеги.'), emblem: 'lattice', tier: 'silver' },
    { n: 6, at: 4500, name: () => t('Илим ашыгы'), meaning: () => t('Жаттоо, хадис, дуба жана китеп бирге өсөт.'), emblem: 'mushaf', tier: 'silver' },
    { n: 7, at: 7500, name: () => t('Нурдун ээси'), meaning: () => t('Жылдар бою үзгүлтүксүз эмгектин нуру.'), emblem: 'ayah', tier: 'gold' },
    { n: 8, at: 12000, name: () => t('Устаттын жолунда'), meaning: () => t('Башкаларга үлгү болгон жол: жаттаганын үйрөтүүгө даяр.'), emblem: 'khatm', tier: 'gold' }
];
/** Light needed to reach level n (1-based). */
export const levelAt = (n: number) => STATIONS[Math.min(n, STATIONS.length) - 1].at;

const weekOf = (day: string) => { const d = new Date(`${day.slice(0, 10)}T12:00:00Z`); const on = (d.getUTCDay() + 3) % 7; d.setUTCDate(d.getUTCDate() - on); return d.toISOString().slice(0, 10); };

export const journeyOf = (j: { goals: JattooGoal[]; records: JattooRecord[]; log?: StudyEntry[] } | undefined, memberId: string, today: string): Journey => {
    const goals = (j?.goals ?? []).filter(g => g.memberId === memberId);
    const heard = (j?.records ?? []).filter(r => r.memberId === memberId && r.verified !== false);
    const log = (j?.log ?? []).filter(e => e.memberId === memberId);
    const views = goals.map(g => planView(g, j?.records ?? [], j?.log ?? [], today));
    const readPages = log.filter(e => e.track === 'reading').reduce((s, e) => s + (e.amount || 0), 0);
    const bookPages = log.filter(e => e.track === 'book').reduce((s, e) => s + (e.amount || 0), 0);
    const done = views.filter(v => v.state === 'done');
    const onTime = done.filter(v => !v.plan.dueDate || (v.lastDay ?? today) <= v.plan.dueDate).length;
    const weekSet = new Set([...heard.map(r => weekOf(r.recitedOn)), ...log.map(e => weekOf(e.onDay))]);
    const weeks = weekSet.size;
    // The longest run of weeks in a row with some progress.
    let run = 0;
    { const sorted = [...weekSet].sort(); let cur = 0, prev = '';
      for (const w of sorted) { cur = prev && Date.parse(w) - Date.parse(prev) === 7 * 864e5 ? cur + 1 : 1; prev = w; run = Math.max(run, cur); } }
    const xp = Math.round(heard.reduce((s, r) => s + (r.amount || 0) * PER[r.category], 0) + readPages + bookPages * 0.5 + done.length * 50);
    let level = 1;
    while (level < STATIONS.length && xp >= STATIONS[level].at) level++;
    const EMBLEM: Record<string, PlanEmblem> = { lastten: 'sprout', amma: 'ayah', ayah1000: 'ayah', sunnah5: 'heard', hadith10: 'lamp', hadith40: 'lamp', hadith100: 'lamp', dua15: 'dua', dua40: 'dua', dua100: 'dua', names: 'names', half: 'mushaf', khatm: 'khatm', khatm3: 'khatm', book: 'book', books5: 'book', books12: 'book', ontime3: 'hourglass', ontime10: 'hourglass', ontime25: 'hourglass', run4: 'lattice', run12: 'lattice', run26: 'lattice' };
    const PATH: Record<string, SealPath> = { lastten: 'hifz', amma: 'hifz', ayah1000: 'hifz', hadith10: 'hadith', hadith40: 'hadith', hadith100: 'hadith', dua15: 'dua', dua40: 'dua', dua100: 'dua', half: 'reading', khatm: 'reading', khatm3: 'reading', book: 'books', books5: 'books', books12: 'books', ontime3: 'word', ontime10: 'word', ontime25: 'word', run4: 'steady', run12: 'steady', run26: 'steady', sunnah5: 'special', names: 'special' };
    const seal = (id: string, mark: string, name: () => string, rule: () => string, have: number, need: number, tier: Seal['tier'] = 'bronze'): Seal => ({ id, mark, name, rule, have: Math.min(have, need), need, open: have >= need, tier, emblem: EMBLEM[id] ?? 'sprout', path: PATH[id] ?? 'special' });
    // Seals: each stands for something real and asks for real effort. Only
    // what a captain has heard counts for memorization; ayahs are counted
    // once each (a passage heard twice is one passage).
    const mem = summarize(heard);
    const whole = (list: number[]) => list.filter(n => mem.surahsComplete.includes(n)).length;
    const LAST_TEN = [105, 106, 107, 108, 109, 110, 111, 112, 113, 114];
    const JUZ_AMMA = Array.from({ length: 37 }, (_, i) => 78 + i);
    const SUNNAH = [18, 32, 36, 56, 67];
    const books = done.filter(v => v.track === 'book').length;
    const seals = [
        seal('lastten', '10', () => t('Акыркы он сүрө'), () => t('Фил сүрөсүнөн Нас сүрөсүнө чейин он сүрөнү толук жаттап, капитанга угузуу'), whole(LAST_TEN), LAST_TEN.length),
        seal('amma', '30', () => t('Амма парасы'), () => t('30-параны (Набаа сүрөсүнөн Нас сүрөсүнө чейин, 37 сүрө) толук жаттоо'), whole(JUZ_AMMA), JUZ_AMMA.length, 'silver'),
        seal('ayah1000', '1000', () => t('Миң аят'), () => t('1000 аятты жаттап, капитанга угузуу (ар бир аят бир жолу эсептелет)'), mem.ayahs, 1000, 'gold'),
        seal('sunnah5', '5', () => t('Сүннөт сүрөлөрү'), () => t('Кахф, Сажда, Ясин, Ваакыа жана Мулк сүрөлөрүн толук жаттоо'), whole(SUNNAH), SUNNAH.length, 'gold'),
        seal('hadith10', '10', () => t('Он хадис'), () => t('10 хадис жаттап, капитанга угузуу'), mem.counts.hadith, 10),
        seal('hadith40', '40', () => t('Кырк хадис'), () => t('40 хадис жаттоо: Нававинин кырк хадиси сыяктуу'), mem.counts.hadith, 40, 'silver'),
        seal('hadith100', '100', () => t('Жүз хадис'), () => t('100 хадис жаттоо'), mem.counts.hadith, 100, 'gold'),
        seal('dua15', '15', () => t('Күндүн дубалары'), () => t('Күнүмдүк 15 дубаны жаттоо: таң, кеч, тамак, жол, уйку'), mem.counts.dua, 15),
        seal('dua40', '40', () => t('Мусулмандын калканы'), () => t('40 дуба жаттоо'), mem.counts.dua, 40, 'silver'),
        seal('dua100', '100', () => t('Дубалар китеби'), () => t('100 дуба жаттоо'), mem.counts.dua, 100, 'gold'),
        seal('names', '99', () => t('Асмаул Хусна'), () => t('Аллахтын 99 ысымын толук жаттоо'), mem.counts.names, 99, 'gold'),
        seal('half', '302', () => t('Мусхафтын жарымы'), () => t('Куранды 302 бет окуу'), readPages, 302),
        seal('khatm', '604', () => t('Хатм'), () => t('Куранды башынан аягына чейин окуп чыгуу (604 бет)'), readPages, 604, 'silver'),
        seal('khatm3', '3', () => t('Үч хатм'), () => t('Куранды үч жолу толук окуу (1812 бет)'), readPages, 1812, 'gold'),
        seal('book', '1', () => t('Биринчи китеп'), () => t('Китеп планын бүтүрүү: китепти акырына чейин окуу'), books, 1),
        seal('books5', '5', () => t('Беш китеп'), () => t('Беш китепти бүтүрүү'), books, 5, 'silver'),
        seal('books12', '12', () => t('Жылына он эки китеп'), () => t('12 китепти бүтүрүү: айына бир китеп, бир жыл'), books, 12, 'gold'),
        seal('ontime3', '3', () => t('Убадага бек'), () => t('Үч планды мөөнөтүндө бүтүрүү'), onTime, 3),
        seal('ontime10', '10', () => t('Сөзүнө туруктуу'), () => t('10 планды мөөнөтүндө бүтүрүү'), onTime, 10, 'silver'),
        seal('ontime25', '25', () => t('Аманатка бек'), () => t('25 планды мөөнөтүндө бүтүрүү'), onTime, 25, 'gold'),
        seal('run4', '4', () => t('Үзгүлтүксүз ай'), () => t('4 жума катары менен жылыш болуу (бир жума өтүп кетсе, эсеп кайра башталат)'), run, 4),
        seal('run12', '12', () => t('Үч ай катары'), () => t('12 жума катары менен жылыш болуу'), run, 12, 'silver'),
        seal('run26', '26', () => t('Жарым жыл үзгүлтүксүз'), () => t('26 жума катары менен жылыш болуу'), run, 26, 'gold')
    ];
    const next = seals.filter(s => !s.open).sort((a, b) => b.have / b.need - a.have / a.need)[0] ?? null;
    return { xp, level, title: STATIONS[level - 1].name(), station: STATIONS[level - 1], nextStation: STATIONS[level] ?? null, from: STATIONS[level - 1].at, to: STATIONS[level]?.at ?? STATIONS[level - 1].at, seals, next, weeks };
};

/** The paths the seals stand on, in order, with what each measures. */
export const SEAL_PATHS: Array<{ id: SealPath; name: () => string }> = [
    { id: 'hifz', name: () => t('Куран жаттоо') },
    { id: 'hadith', name: () => t('Хадис жаттоо') },
    { id: 'dua', name: () => t('Дуба жаттоо') },
    { id: 'reading', name: () => t('Куран окуу') },
    { id: 'books', name: () => t('Китептер') },
    { id: 'word', name: () => t('Убада') },
    { id: 'steady', name: () => t('Туруктуулук') },
    { id: 'special', name: () => t('Өзгөчө мөөрлөр') }
];
