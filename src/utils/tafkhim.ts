// Heavy letters (tafkhim): the ones read with a full mouth, so that with a
// fatha they sound nearer "o" than "a" (Ро, До, Хо…). Worked out from our own
// mushaf text (King Fahd Complex, Hafs), which is only read here, never
// changed. The rules, as the Hafs reading teaches them:
//
//  • خ ص ض غ ط ق ظ are always heavy.
//  • ر is heavy with a fatha or a damma; with a sukun, heavy when the letter
//    before has a fatha or a damma, when it follows a hamzat al-wasl
//    (ٱرۡجِعُوٓاْ), or when a heavy letter follows it in the same word without
//    a kasra (قِرۡطَاسٖ, مِرۡصَادٗا). With a kasra, or a sukun after a kasra, it
//    is light. The one ra read with imala (11:41) is light.
//  • The lam of the name Allah is heavy after a fatha or a damma (or at the
//    start), light after a kasra or a tanween (which takes a kasra to join).
//
// Each result is the letter with the marks on it, as UTF-16 positions in the
// verse string, the way TajweedVerse slices it.

const FATHA = new Set(['\u064E', '\u064B', '\u0657']);
const DAMMA = new Set(['\u064F', '\u064C', '\u065E']);
const KASRA = new Set(['\u0650', '\u064D', '\u0656']);
const TANWEEN = new Set(['ً', 'ٌ', 'ٍ', 'ٞ', 'ٗ', 'ٖ']);
const SUKUN = new Set(['ۡ', 'ْ']);
const SHADDA = 'ّ';
const IMALA = '۪';
const WASL = 'ٱ';
const ISTILA = new Set(['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ']);

const isMark = (c: string) => /[ؐ-ًؚ-ٰٟۖ-ۭـ]/.test(c);
const isLetter = (c: string) => /[ء-غف-يٮٯٱ-ۓە]/.test(c);

type Vowel = 'a' | 'u' | 'i' | 'sukun' | null;
const vowelOf = (marks: string[]): Vowel => {
    for (const m of marks) {
        if (FATHA.has(m)) return 'a';
        if (DAMMA.has(m)) return 'u';
        if (KASRA.has(m)) return 'i';
    }
    return marks.some(m => SUKUN.has(m)) ? 'sukun' : null;
};

interface Letter { c: string; at: number; end: number; marks: string[]; word: number }

/** The verse as letters, each with its marks and the word it belongs to. */
const lettersOf = (text: string): Letter[] => {
    const out: Letter[] = [];
    let word = 0;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === ' ' || c === '\u00A0') { word++; continue; }
        if (isLetter(c)) { out.push({ c, at: i, end: i + 1, marks: [], word }); continue; }
        if (isMark(c) && out.length) { const l = out[out.length - 1]; l.marks.push(c); l.end = i + 1; }
    }
    return out;
};

/** The vowel heard just before letter k (looking back over madd letters
 *  and silent ones, into the word before): 'start' at the verse's start. */
const vowelBefore = (ls: Letter[], k: number): Vowel | 'tanween' | 'start' => {
    for (let j = k - 1; j >= 0; j--) {
        const l = ls[j];
        if (l.marks.some(m => TANWEEN.has(m))) return 'tanween';
        const v = vowelOf(l.marks);
        if (v === 'a' || v === 'u' || v === 'i') return v;
    }
    return 'start';
};

/** Is letter k the second lam of the name Allah (ٱللَّه, لِلَّه, ٱللَّهُمَّ)? */
const isAllahLam = (ls: Letter[], k: number): boolean => {
    const l = ls[k], prev = ls[k - 1], ha = ls[k + 1];
    if (l.c !== 'ل' || !prev || prev.c !== 'ل' || prev.word !== l.word || !l.marks.includes(SHADDA)) return false;
    if (!ha || ha.c !== 'ه' || ha.word !== l.word) return false;
    // ٱللَّهۡوِ (play) and ٱللَّهَبِ (flame) are other words: in the name the ha
    // carries a vowel and ends the word, or is followed by مّ (Allahumma).
    const hv = vowelOf(ha.marks);
    if (hv === null || hv === 'sukun') return false;
    const after = ls[k + 2];
    if (after && after.word === l.word && !(after.c === 'م' && after.marks.includes(SHADDA))) return false;
    // The word begins with the article's ٱ or with لِ (لِلَّهِ, فَلِلَّهِ…).
    const first = ls.findIndex(x => x.word === l.word);
    const head = ls.slice(first, k - 1).map(x => x.c).join('');
    return head.endsWith('ٱ') || /^[وف]?$/.test(head);
};

/** Where the heavy letters of a verse are: [from, to) in UTF-16 units. */
export const heavyRanges = (text: string): Array<[number, number]> => {
    const ls = lettersOf(text);
    const out: Array<[number, number]> = [];
    ls.forEach((l, k) => {
        if (ISTILA.has(l.c)) { out.push([l.at, l.end]); return; }
        if (l.c === 'ر') {
            if (l.marks.includes(IMALA)) return;
            const v = vowelOf(l.marks);
            if (v === 'a' || v === 'u') { out.push([l.at, l.end]); return; }
            if (v === 'i') return;
            // Sukun (or no mark): the letter before decides.
            const prev = ls[k - 1];
            if (!prev) return;
            if (prev.c === WASL && prev.word === l.word) { out.push([l.at, l.end]); return; }
            const pv = vowelOf(prev.marks);
            if (pv === 'a' || pv === 'u') { out.push([l.at, l.end]); return; }
            if (pv === 'i') {
                const next = ls[k + 1];
                if (next && next.word === l.word && ISTILA.has(next.c) && vowelOf(next.marks) !== 'i') out.push([l.at, l.end]);
                return;
            }
            // A madd letter before (only when stopping): look further back.
            const bv = vowelBefore(ls, k);
            if (bv === 'a' || bv === 'u') out.push([l.at, l.end]);
            return;
        }
        if (isAllahLam(ls, k)) {
            const v = vowelBefore(ls, k);
            if (v === 'a' || v === 'u' || v === 'start') out.push([l.at, l.end]);
        }
    });
    return out;
};

/** The verse's rule ranges with the heavy letters added where no other rule
 *  already colours the letter (a qalqalah ق keeps its own colour). */
export const withHeavy = (text: string, ranges: Array<[number, number, string]>): Array<[number, number, string]> => {
    const heavy = heavyRanges(text).filter(([a, b]) => !ranges.some(([x, y]) => a < y && x < b));
    if (!heavy.length) return ranges;
    return [...ranges, ...heavy.map(([a, b]) => [a, b, 'tf'] as [number, number, string])].sort((p, q) => p[0] - q[0]);
};
