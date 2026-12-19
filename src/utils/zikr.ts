// The zikr counter: what can be counted, and the counts kept on this device.
// Nothing here is sent anywhere — it is a personal helper, separate from the
// houses' results.
import { getLang, t } from '../i18n';
import { localChanged } from './localEvent';
import { dayDelta, tellDid } from './did';
import { HISN_ARABIC } from './zikrHisn';

export interface Zikr {
    id: string;
    arabic: string;
    /** How it is read, in Kyrgyz letters. */
    reading: string;
    meaning: string;
    /** The usual number of repetitions (0 = no limit). */
    target: number;
    /** Why it is said: a short retelling of a hadith (never a quotation). */
    virtue?: string;
    /** Where that hadith is found. */
    source?: string;
    /** Taken from Hisn al-Muslim (src/utils/zikrHisn.ts): shown in a naskh face,
     *  since its ordinary Arabic commas are signs of their own in the Quran face. */
    naskh?: boolean;
}

// The virtues are retold briefly from well-known authentic hadiths; the
// references let anyone look them up (sunnah.com).
const V: Record<string, { virtue: string; source: string }> = {
    subhanallah: { virtue: t('Күнүнө жүз жолу тасбих айткан адамга миң сооп жазылат же миң күнөөсү өчүрүлөт.'), source: t('Муслим, 2698') },
    alhamdulillah: { virtue: t('«Алхамдулиллах» таразаны толтурат. «Субханаллах» менен «Алхамдулиллах» болсо асман менен жердин ортосун толтурат.'), source: t('Муслим, 223') },
    allahuakbar: { virtue: t('Ар бир намаздан кийин 33 тасбих, 33 тахмид, 33 такбир айтып, жүзүнчүсүн тахлил менен бүтүргөндүн күнөөлөрү деңиздин көбүгүндөй болсо да кечирилет.'), source: t('Муслим, 597') },
    tahlil: { virtue: t('Зикирдин эң жакшысы — «Лаа илааха иллаллах».'), source: t('Тирмизи, 3383') },
    istighfar: { virtue: t('Пайгамбарыбыз (с.а.в.) күнүнө жүз жолу Аллахка тообо кылып, кечирим сураар эле.'), source: t('Муслим, 2702') },
    salawat: { virtue: t('Пайгамбарга (с.а.в.) бир жолу салават айткан адамга Аллах он жолу ырайым кылат.'), source: t('Муслим, 408') },
    bihamdihi: { virtue: t('Күнүнө жүз жолу айткан адамдын күнөөлөрү деңиздин көбүгүндөй болсо да кечирилет.'), source: t('Бухари 6405, Муслим 2691') },
    azim: { virtue: t('Тилге жеңил, таразада оор, Рахманга сүйүктүү эки сөз: «Субханаллахи ва бихамдихи, субханаллахил-ъазим».'), source: t('Бухари 6406, Муслим 2694') },
    hawqala: { virtue: t('Бейиштин казыналарынын бири.'), source: t('Бухари 4205, Муслим 2704') },
    hasbunallah: { virtue: t('Ибрахим (а.с.) отко ыргытылганда жана Пайгамбарыбыз (с.а.в.) коркутулганда ушул сөздү айтышкан.'), source: t('Бухари, 4563') },
    tahlil_mulk: { virtue: t('Күнүнө жүз жолу айткан адамга он кул азат кылгандай сооп, жүз жакшылык жазылып, жүз күнөөсү өчүрүлөт, кечке чейин шайтандан корголот.'), source: t('Бухари 3293, Муслим 2691') },
    juwayriya: { virtue: t('Пайгамбарыбыз (с.а.в.) бул төрт сөздү үч жолу айтып, таңдан бери айтылган зикирлердин баарынан салмактуу экенин айткан.'), source: t('Муслим, 2726') },
    baqiyat: { virtue: t('Аллахка эң сүйүктүү төрт сөз; кайсынысынан баштасаң да болот.'), source: t('Муслим, 2137') },
    azim_hamd: { virtue: t('Айткан адамга бейиште бир курма дарагы тигилет.'), source: t('Тирмизи, 3464') },
    atubu: { virtue: t('Пайгамбарыбыз (с.а.в.) күнүнө жүз жолу Аллахка тообо кылчу.'), source: t('Муслим, 2702') },
    istighfar_azim: { virtue: t('Айткан адамдын күнөөлөрү, согуштан качкан болсо да, кечирилет.'), source: t('Абу Давуд 1517, Тирмизи 3577') },
    yunus: { virtue: t('Юнус (а.с.) балыктын ичинде ушул дуба менен Аллахка жалынган; кыйынчылыкта ушуну менен дуба кылган мусулмандын дубасы кабыл болот.'), source: t('Тирмизи, 3505') },
    hasbiya: { virtue: t('Таң менен кечте жети жолу айткан адамга дүйнө менен акыреттин камынан Аллах жетиштүү болот.'), source: t('Абу Давуд, 5081') },
    bismillah_la_yadurr: { virtue: t('Таң менен кечте үч жолу айткан адамга эч нерсе зыян бербейт.'), source: t('Абу Давуд 5088, Тирмизи 3388') },
    raditu: { virtue: t('Таң менен кечте үч жолу айткан адамды Кыямат күнү ыраазы кылуу Аллахтын убадасы.'), source: t('Абу Давуд 5072, Тирмизи 3389') },
    kalimat: { virtue: t('Бир жерге токтоп ушуну айткан адамга ал жерден кеткенче эч нерсе зыян бербейт.'), source: t('Муслим, 2708') }
};


export const ZIKRS: Zikr[] = [
    { id: 'subhanallah', arabic: 'سُبْحَانَ ٱللَّٰهِ', reading: 'Субханаллах', meaning: t('Аллах бардык кемчиликтен аруу'), target: 33 },
    { id: 'alhamdulillah', arabic: 'ٱلْحَمْدُ لِلَّٰهِ', reading: 'Алхамдулиллах', meaning: t('Бардык мактоо Аллахка'), target: 33 },
    { id: 'allahuakbar', arabic: 'ٱللَّٰهُ أَكْبَرُ', reading: 'Аллаху акбар', meaning: t('Аллах улук'), target: 34 },
    { id: 'tahlil', arabic: 'لَا إِلَٰهَ إِلَّا ٱللَّٰهُ', reading: 'Лаа илааха иллаллах', meaning: t('Аллахтан башка кудай жок'), target: 100 },
    { id: 'istighfar', arabic: 'أَسْتَغْفِرُ ٱللَّٰهَ', reading: 'Астагфируллах', meaning: t('Аллахтан кечирим сураймын'), target: 100 },
    { id: 'salawat', arabic: 'ٱللَّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ', reading: 'Аллахумма солли ъалаа Мухаммадин ва ъалаа аали Мухаммад', meaning: t('Салават: Мухаммадга жана анын үй-бүлөсүнө салават'), target: 100 },
    { id: 'bihamdihi', arabic: 'سُبْحَانَ ٱللَّٰهِ وَبِحَمْدِهِ', reading: 'Субханаллахи ва бихамдихи', meaning: t('Аллах аруу, Ага мактоо'), target: 100 },
    { id: 'azim', arabic: 'سُبْحَانَ ٱللَّٰهِ ٱلْعَظِيمِ', reading: 'Субханаллахил-ъазим', meaning: t('Улуу Аллах аруу'), target: 100 },
    { id: 'hawqala', arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِٱللَّٰهِ', reading: 'Лаа хавла ва лаа куввата иллаа биллах', meaning: t('Күч-кубат Аллахтан гана'), target: 100 },
    { id: 'hasbunallah', arabic: 'حَسْبُنَا ٱللَّٰهُ وَنِعْمَ ٱلْوَكِيلُ', reading: 'Хасбуналлаху ва ниъмал-вакил', meaning: t('Бизге Аллах жетиштүү, Ал кандай жакшы коргоочу'), target: 100 },
    // From Hisn al-Muslim: the Arabic as the book gives it (src/utils/zikrHisn.ts).
    ...([
        ['tahlil_mulk', 'Лаа илааха иллаллаху вахдаху лаа шарийка лах, лахул-мулку ва лахул-хамду ва хува ъалаа кулли шайин кодийр', t('Аллахтан башка кудай жок, Ал жалгыз, Анын шериги жок. Мүлк да, мактоо да Аныкы, Ал бардык нерсеге кудуреттүү')],
        ['juwayriya', 'Субханаллахи ва бихамдихи ъадада холкихи, ва рида нафсихи, ва зината ъаршихи, ва мидаада калимаатих', t('Аллахты мактоо менен аруулаймын: жараткандарынын санынча, Анын ыраазылыгынча, Аршынын салмагынча, сөздөрүнүн сыясынча')],
        ['baqiyat', 'Субханаллах, валхамдулиллах, ва лаа илааха иллаллах, валлаху акбар', t('Аллах аруу, мактоо Аллахка, Аллахтан башка кудай жок, Аллах улук')],
        ['azim_hamd', 'Субханаллахил-ъазийми ва бихамдихи', t('Улуу Аллахты мактоо менен аруулаймын')],
        ['atubu', 'Астагфируллаха ва атуубу илайх', t('Аллахтан кечирим сурап, Ага тообо кылам')],
        ['istighfar_azim', 'Астагфируллахал-ъазийм аллазий лаа илааха иллаа хувал-хаййул-коййуму ва атуубу илайх', t('Андан башка кудай жок, Тирүү, Түбөлүк Улуу Аллахтан кечирим сурап, Ага тообо кылам')],
        ['yunus', 'Лаа илааха иллаа анта субханака иннии кунту миназ-зоолимийн', t('Сенден башка кудай жок, Сен аруусуң, мен өзүмө зулум кылгандардан болдум')],
        ['salli_sallim', 'Аллахумма солли ва саллим ъалаа набиййинаа Мухаммад', t('Аллахым, Пайгамбарыбыз Мухаммадга салават жана салам айта көр')],
        ['hasbiya', 'Хасбийаллаху лаа илааха иллаа хув, ъалайхи таваккалту ва хува роббул-ъаршил-ъазийм', t('Мага Аллах жетиштүү, Андан башка кудай жок. Ага тобокел кылдым, Ал улуу Арштын Ээси')],
        ['bismillah_la_yadurr', 'Бисмиллахиллазий лаа йадурру маъасмихи шайун фил-арди ва лаа фис-самаа, ва хувас-самийъул-ъалийм', t('Аты менен жерде да, асманда да эч нерсе зыян бере албаган Аллахтын аты менен. Ал Угуучу, Билүүчү')],
        ['raditu', 'Родийту биллахи робба, ва бил-исламы дийна, ва би Мухаммадин набиййа', t('Аллахты Раббим, Исламды диним, Мухаммадды пайгамбарым деп ыраазы болдум')],
        ['kalimat', 'Аъуузу би калимаатиллахит-таамматы мин шарри маа халак', t('Аллахтын толук сөздөрү менен Ал жараткан нерселердин жамандыгынан сактанам')]
    ] as Array<[string, string, string]>).map(([id, reading, meaning]): Zikr => ({ id, arabic: HISN_ARABIC[id].arabic, reading, meaning, target: HISN_ARABIC[id].target, naskh: true }))
];

for (const z of ZIKRS) Object.assign(z, V[z.id]);

// How each is spelled for readers of Russian and English (the usual
// spellings of these phrases; the Arabic above is the text itself).
const READING: Record<string, { ru: string; en: string }> = {
    subhanallah: { ru: 'Субханаллах', en: 'Subhanallah' },
    alhamdulillah: { ru: 'Альхамдулиллях', en: 'Alhamdulillah' },
    allahuakbar: { ru: 'Аллаху акбар', en: 'Allahu akbar' },
    tahlil: { ru: 'Ля иляха илляллах', en: 'La ilaha illallah' },
    istighfar: { ru: 'Астагфируллах', en: 'Astaghfirullah' },
    salawat: { ru: 'Аллахумма салли аля Мухаммадин ва аля али Мухаммад', en: 'Allahumma salli ala Muhammadin wa ala ali Muhammad' },
    bihamdihi: { ru: 'Субханаллахи ва бихамдихи', en: 'Subhanallahi wa bihamdihi' },
    azim: { ru: 'Субханаллахиль-азым', en: 'Subhanallahil-azim' },
    hawqala: { ru: 'Ля хауля ва ля куввата илля биллях', en: 'La hawla wa la quwwata illa billah' },
    hasbunallah: { ru: 'Хасбуналлаху ва ни‘маль-вакиль', en: 'Hasbunallahu wa ni‘mal-wakil' },
    tahlil_mulk: { ru: 'Ля иляха илляллаху вахдаху ля шарика лях, ляхуль-мульку ва ляхуль-хамду ва хува ‘аля кулли шай’ин кадир', en: 'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ‘ala kulli shay’in qadir' },
    juwayriya: { ru: 'Субханаллахи ва бихамдихи ‘адада хальких, ва рида нафсих, ва зината ‘аршихи, ва мидада калиматих', en: 'Subhanallahi wa bihamdihi ‘adada khalqihi, wa rida nafsihi, wa zinata ‘arshihi, wa midada kalimatih' },
    baqiyat: { ru: 'Субханаллах, валь-хамдулиллях, ва ля иляха илляллах, валлаху акбар', en: 'Subhanallah, walhamdulillah, wa la ilaha illallah, wallahu akbar' },
    azim_hamd: { ru: 'Субханаллахиль-‘азыми ва бихамдихи', en: 'Subhanallahil-‘azimi wa bihamdihi' },
    atubu: { ru: 'Астагфируллаха ва атубу иляйх', en: 'Astaghfirullaha wa atubu ilayh' },
    istighfar_azim: { ru: 'Астагфируллахаль-‘азыма ллязи ля иляха илля хуваль-хайюль-кайюму ва атубу иляйх', en: 'Astaghfirullahal-‘azimal-ladhi la ilaha illa huwal-hayyul-qayyumu wa atubu ilayh' },
    yunus: { ru: 'Ля иляха илля анта субханака инни кунту миназ-залимин', en: 'La ilaha illa anta subhanaka inni kuntu minaz-zalimin' },
    salli_sallim: { ru: 'Аллахумма салли ва саллим ‘аля набийина Мухаммад', en: 'Allahumma salli wa sallim ‘ala nabiyyina Muhammad' },
    hasbiya: { ru: 'Хасбияллаху ля иляха илля хув, ‘аляйхи таваккальту ва хува раббуль-‘аршиль-‘азым', en: 'Hasbiyallahu la ilaha illa huwa, ‘alayhi tawakkaltu wa huwa rabbul-‘arshil-‘azim' },
    bismillah_la_yadurr: { ru: 'Бисмилляхи ллязи ля ядурру ма‘а-смихи шай’ун филь-арды ва ля фис-сама’, ва хувас-сами‘уль-‘алим', en: 'Bismillahil-ladhi la yadurru ma‘asmihi shay’un fil-ardi wa la fis-sama’, wa huwas-sami‘ul-‘alim' },
    raditu: { ru: 'Радыту билляхи рабба, ва биль-ислями дина, ва би Мухаммадин набийя', en: 'Raditu billahi rabba, wa bil-islami dina, wa bi Muhammadin nabiyya' },
    kalimat: { ru: 'А‘узу би калиматилляхи-ттаммати мин шарри ма халяк', en: 'A‘udhu bi kalimatillahit-tammati min sharri ma khalaq' }
};
{
    const lang = getLang();
    if (lang !== 'ky') for (const z of ZIKRS) z.reading = READING[z.id]?.[lang] ?? z.reading;
}

/** After-prayer tasbih: 33 + 33 + 34. */
export const AFTER_PRAYER: Array<{ id: string; count: number }> = [
    { id: 'subhanallah', count: 33 }, { id: 'alhamdulillah', count: 33 }, { id: 'allahuakbar', count: 34 }
];

// ---------------------------------------------------------------------------
// Counts on the device: per day, per zikr.
// ---------------------------------------------------------------------------
export interface ZikrStore {
    /** "2026-11-12" → zikr id → count */
    days: Record<string, Record<string, number>>;
    /** The count on the counter right now, per zikr (survives closing the page). */
    current: Record<string, number>;
    /** Chosen target per zikr (overrides the default). */
    targets: Record<string, number>;
    /** Zikrs marked as favourites, shown first. */
    favs?: string[];
    /** The person's own zikrs. */
    custom?: CustomZikr[];
    /** How many zikrs a jamaat week (Thursday → Wednesday) should hold; 0 or none: no goal. (Older; the plan below replaces it.) */
    weekGoal?: number;
    /** The weekly plan: zikr id → how many times in a jamaat week (Thursday → Wednesday). */
    weekPlan?: Record<string, number>;
    /** Counts corrected by hand ("day|id" → the count and when): another
     *  device's older, larger count does not undo a correction. */
    fixed?: Record<string, { n: number; at: number }>;
    /** What each device added and took back ("device" → day → id → [added,
     *  taken back]). Two devices counting on the same day add up, a taking
     *  back stays taken back; \`days\` stays the total everyone reads. */
    tally?: Tally;
    /** Жевшен: the hundred sections read in turn (src/utils/cevsen.ts). */
    cevsen?: unknown;
    /** Tahajjud: the nights prayed and the 40-night rounds joined (src/utils/tahajjud.ts). */
    tahajjud?: unknown;
    /** The month challenges of someone outside the jamaat (src/services/challengeService.ts). */
    months?: unknown;
}

/** A zikr the person adds: how it is read (Kyrgyz letters) and its English
 *  are required; the Arabic is optional and only ever what they typed. */
export interface CustomZikr { id: string; reading: string; english: string; meaning?: string; arabic?: string; target: number }

const KEY = 'tdjamaat-zikr-v1';
const KEEP_DAYS = 400;

/** device → day → zikr id → [added, taken back] */
export type Tally = Record<string, Record<string, Record<string, [number, number]>>>;
const DEVICE_KEY = 'tdjamaat-device-id';
let device = '';
/** This browser's own name among one's devices (phone, Safari, laptop, iPad). */
export const deviceId = () => {
    if (device) return device;
    try { device = localStorage.getItem(DEVICE_KEY) ?? ''; } catch { /* below */ }
    if (!device) {
        device = Math.random().toString(36).slice(2, 10);
        try { localStorage.setItem(DEVICE_KEY, device); } catch { /* this visit only */ }
    }
    return device;
};
export const emptyStore = (): ZikrStore => ({ days: {}, current: {}, targets: {} });

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const loadZikr = (): ZikrStore => {
    try {
        const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<ZikrStore> | null;
        return { days: s?.days ?? {}, current: s?.current ?? {}, targets: s?.targets ?? {}, favs: s?.favs ?? [], custom: s?.custom ?? [], weekGoal: s?.weekGoal ?? 0, weekPlan: s?.weekPlan ?? {}, fixed: s?.fixed ?? {}, ...(s?.tally ? { tally: s.tally } : {}), ...(s?.cevsen ? { cevsen: s.cevsen } : {}), ...(s?.tahajjud ? { tahajjud: s.tahajjud } : {}), ...(s?.months ? { months: s.months } : {}) };
    } catch { return emptyStore(); }
};
const SALAWATS = ['salawat', 'salli_sallim'];
const salawatIn = (d: Record<string, number> | undefined) => SALAWATS.reduce((n, id) => n + (d?.[id] ?? 0), 0);
type CevsenDays = { log?: Record<string, number>; reads?: Record<string, number[]> } | undefined;
/** Jawshan parts read each day: every reading, a first one or again. */
const cevsenDays = (c: CevsenDays): Record<string, number> => {
    const out: Record<string, number> = { ...(c?.log ?? {}) };
    for (const [k, list] of Object.entries(c?.reads ?? {})) out[k] = Math.max(out[k] ?? 0, list.length);
    return out;
};
export const saveZikr = (s: ZikrStore) => {
    const before = loadZikr();
    // Corrections of days no longer kept are forgotten with them.
    const fixed = Object.fromEntries(Object.entries(s.fixed ?? {}).filter(([k]) => k.split('|')[0] in s.days));
    try { localStorage.setItem(KEY, JSON.stringify({ ...s, fixed })); } catch { /* storage blocked: counts live for this visit only */ } localChanged();
    tellDid([
        { kind: 'salawat', amount: dayDelta(before.days, s.days, salawatIn) },
        { kind: 'cevsen', amount: dayDelta(cevsenDays(before.cevsen as CevsenDays), cevsenDays(s.cevsen as CevsenDays), v => v ?? 0) }
    ]);
};

/** Add `by` (may be negative: undo) to a zikr today. Never goes below zero.
 *  `slot` is the running counter it belongs to: the zikr's own, or one of the
 *  after-prayer set's (so that set never disturbs a count in progress). */
export const addCount = (s: ZikrStore, id: string, by: number, now = new Date(), slot = id): ZikrStore => {
    const key = dayKey(now);
    const cur = s.current[slot] ?? 0, today = s.days[key]?.[id] ?? 0;
    const step = by < 0 ? -Math.min(-by, cur, today) : by;
    if (step === 0) return s;
    const days = { ...s.days, [key]: { ...s.days[key], [id]: today + step } };
    // old days are dropped so the store never grows without end
    const keys = Object.keys(days).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete days[k];
    // This device's own share, so another device's counts add to it, not replace it.
    const me = deviceId(), mine = s.tally?.[me] ?? {};
    const [plus, minus] = mine[key]?.[id] ?? [0, 0];
    const own = { ...mine, [key]: { ...mine[key], [id]: (step > 0 ? [plus + step, minus] : [plus, minus - step]) as [number, number] } };
    for (const k of Object.keys(own)) if (!(k in days)) delete own[k];
    const tally = { ...s.tally, [me]: own };
    // Counting on after a correction moves the correction with it. Taking back
    // is this device's own (in its tally), so it never undoes another device's counts.
    const fk = `${key}|${id}`;
    const fixed = s.fixed?.[fk] ? { ...s.fixed, [fk]: { n: today + step, at: Date.now() } } : s.fixed;
    return { ...s, days, fixed, tally, current: { ...s.current, [slot]: cur + step } };
};

/** Sets a day's count of a zikr by hand (a mistake fixed); 0 removes it. */
export const setDayCount = (s: ZikrStore, key: string, id: string, n: number): ZikrStore => {
    const v = Math.max(0, Math.round(n || 0));
    const day = { ...s.days[key] };
    if (v) day[id] = v; else delete day[id];
    const days = { ...s.days, [key]: day };
    // Today's running counter never shows more than the day now holds.
    const current = key === dayKey(new Date()) && (s.current[id] ?? 0) > v ? { ...s.current, [id]: v } : s.current;
    return { ...s, days, current, fixed: { ...s.fixed, [`${key}|${id}`]: { n: v, at: Date.now() } } };
};

/** Start the counter again (what was counted today stays counted). */
export const resetCurrent = (s: ZikrStore, id: string): ZikrStore => ({ ...s, current: { ...s.current, [id]: 0 } });
export const setTarget = (s: ZikrStore, id: string, target: number): ZikrStore => ({ ...s, targets: { ...s.targets, [id]: Math.max(0, Math.round(target)) } });
export const targetOf = (s: ZikrStore, z: Zikr) => s.targets[z.id] ?? z.target;

export const todayTotal = (s: ZikrStore, now = new Date()) => Object.values(s.days[dayKey(now)] ?? {}).reduce((a, b) => a + b, 0);
export const todayOf = (s: ZikrStore, id: string, now = new Date()) => s.days[dayKey(now)]?.[id] ?? 0;
export const allTime = (s: ZikrStore, id?: string) => Object.values(s.days).reduce((a, d) => a + (id ? d[id] ?? 0 : Object.values(d).reduce((x, y) => x + y, 0)), 0);

/** The last `n` days, oldest first, with each day's total. */
export const lastDays = (s: ZikrStore, n: number, now = new Date()): Array<{ key: string; date: Date; total: number }> =>
    Array.from({ length: n }, (_, i) => {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i));
        const key = dayKey(date);
        return { key, date, total: Object.values(s.days[key] ?? {}).reduce((a, b) => a + b, 0) };
    });

/** Days in a row with at least one zikr, ending today (or yesterday, if today is still empty). */
export const streak = (s: ZikrStore, now = new Date()): number => {
    let n = 0;
    for (let i = 0; i < KEEP_DAYS; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const total = Object.values(s.days[dayKey(d)] ?? {}).reduce((a, b) => a + b, 0);
        if (total > 0) n++;
        else if (i > 0) break;
    }
    return n;
};

// ---------------------------------------------------------------------------
// Favourites, own zikrs, the weekly goal.
// ---------------------------------------------------------------------------
export const isFav = (s: ZikrStore, id: string) => (s.favs ?? []).includes(id);
export const toggleFav = (s: ZikrStore, id: string): ZikrStore => ({ ...s, favs: isFav(s, id) ? (s.favs ?? []).filter(x => x !== id) : [...(s.favs ?? []), id] });

/** An own zikr shaped like the built-in ones (in English, its English). */
export const asZikr = (c: CustomZikr, english: boolean): Zikr => ({
    id: c.id, arabic: c.arabic ?? '', reading: english ? c.english : c.reading,
    meaning: english ? (c.meaning ? c.english : '') : (c.meaning ?? c.english), target: c.target
});

export const addCustom = (s: ZikrStore, c: Omit<CustomZikr, 'id'>): ZikrStore => {
    const clean = (v?: string, n = 160) => (v ?? '').trim().slice(0, n);
    const z: CustomZikr = { id: `c-${Date.now().toString(36)}`, reading: clean(c.reading), english: clean(c.english), meaning: clean(c.meaning, 240) || undefined, arabic: clean(c.arabic, 240) || undefined, target: Math.max(0, Math.min(100000, Math.round(c.target) || 0)) };
    if (!z.reading || !z.english) return s;
    return { ...s, custom: [...(s.custom ?? []), z], favs: [...(s.favs ?? []), z.id] };
};
export const removeCustom = (s: ZikrStore, id: string): ZikrStore => ({ ...s, custom: (s.custom ?? []).filter(c => c.id !== id), favs: (s.favs ?? []).filter(x => x !== id) });

/** Every zikr this person can count: the built-in ones, then their own. */
export const allZikrs = (s: ZikrStore, english: boolean): Zikr[] => [...ZIKRS, ...(s.custom ?? []).map(c => asZikr(c, english))];

/** The jamaat week's total (Thursday → today). */
export const weekTotal = (s: ZikrStore, now = new Date()) => {
    const back = (now.getDay() + 3) % 7;
    let n = 0;
    for (let i = 0; i <= back; i++) n += Object.values(s.days[dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))] ?? {}).reduce((a, b) => a + b, 0);
    return n;
};

// ---------------------------------------------------------------------------
// The weekly plan, per zikr.
// ---------------------------------------------------------------------------
/** The days of this jamaat week so far: Thursday … today. */
const weekDays = (now = new Date()) => {
    const back = (now.getDay() + 3) % 7;
    return Array.from({ length: back + 1 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back + i));
};

/** How many of one zikr this jamaat week. */
export const weekCount = (s: ZikrStore, id: string, now = new Date()) => weekDays(now).reduce((n, d) => n + (s.days[dayKey(d)]?.[id] ?? 0), 0);

export interface PlanRow { id: string; target: number; done: number; today: number; /** to say today to stay on pace (0: on pace or done) */ todayPace: number; daysLeft: number }

/** Each planned zikr: how far this week, and today's share of what is left. */
export const planRows = (s: ZikrStore, now = new Date()): PlanRow[] => {
    const daysLeft = 7 - ((now.getDay() + 3) % 7); // today included
    return Object.entries(s.weekPlan ?? {}).filter(([, n]) => n > 0).map(([id, target]) => {
        const done = weekCount(s, id, now), today = todayOf(s, id, now);
        const beforeToday = done - today;
        const share = Math.ceil(Math.max(0, target - beforeToday) / Math.max(1, daysLeft));
        return { id, target, done, today, todayPace: Math.max(0, share - today), daysLeft };
    });
};

export const setPlan = (s: ZikrStore, id: string, n: number): ZikrStore => {
    const weekPlan = { ...(s.weekPlan ?? {}) };
    const v = Math.max(0, Math.min(1000000, Math.round(n) || 0));
    if (v) weekPlan[id] = v; else delete weekPlan[id];
    return { ...s, weekPlan };
};
