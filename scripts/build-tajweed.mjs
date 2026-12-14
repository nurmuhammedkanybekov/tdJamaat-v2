// Tajweed colours for the mushaf text we already show (public/quran/<n>.json,
// the King Fahd Complex text, never changed). The rules come from quran.com
// (`text_uthmani_tajweed`, run with --fetch to download them into a folder
// of your choice); that text writes the marks differently, so the two are
// lined up by their base letters and only *which letters* carry a rule is
// kept: public/quran/tajweed/<n>.json, per verse a list [from, to, rule] of
// positions in our own text. No letter of the Quran is written here.
//
//   node scripts/build-tajweed.mjs --fetch <dir>   download the marked text
//   node scripts/build-tajweed.mjs <dir>            build the colour files
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const fetchMode = args[0] === '--fetch';
const dir = fetchMode ? args[1] : args[0];
if (!dir) throw new Error('usage: build-tajweed.mjs [--fetch] <dir>');
const index = JSON.parse(readFileSync('public/quran/index.json', 'utf8'));

if (fetchMode) {
    mkdirSync(dir, { recursive: true });
    for (const s of index) {
        const res = await fetch(`https://api.quran.com/api/v4/quran/verses/uthmani_tajweed?chapter_number=${s.n}`);
        if (!res.ok) throw new Error(`surah ${s.n}: ${res.status}`);
        const { verses } = await res.json();
        if (verses.length !== s.ayahs) throw new Error(`surah ${s.n}: ${verses.length} verses`);
        writeFileSync(`${dir}/${s.n}.json`, JSON.stringify(verses.map(v => v.text_uthmani_tajweed)));
    }
    console.log('fetched');
    process.exit(0);
}

// The rule families, as the reader shows them.
const GROUP = {
    madda_necessary: 'm6', madda_obligatory: 'm4', madda_permissible: 'm2', madda_normal: 'm1',
    ghunnah: 'gh', idgham_ghunnah: 'gh', ikhafa: 'gh', ikhafa_shafawi: 'gh', iqlab: 'gh', idgham_shafawi: 'gh',
    qalaqah: 'qq', idgham_wo_ghunnah: 'id', idgham_mutajanisayn: 'id', idgham_mutaqaribayn: 'id',
    ham_wasl: 'sl', slnt: 'sl', laam_shamsiyah: 'sl'
};
// Marks sit on a letter; everything else that is not a space or a number is a letter.
const isMark = c => /[ؐ-ًؚ-ٰٟٲۖ-ۭـ‌‍]/.test(c);
const isLetter = c => /[ء-غف-يٮٯٱ-ۓە]/.test(c) && c !== 'ٲ';
const same = (a, b) => a === b || ((a === 'ى' || a === 'ي' || a === 'ی') && (b === 'ى' || b === 'ي' || b === 'ی')) || ((a === 'ا' || a === 'ٱ') && (b === 'ا' || b === 'ٱ'));

/** The letters of a text, each with where it starts and the rule over it.
 *  A marked stretch that holds a letter (the ي of «ـِي», the ا of «ـَا») is
 *  that letter's rule alone: the vowel mark at its start sits on the letter
 *  before, which is not part of the madd and stays uncoloured. Only a stretch
 *  of marks alone (the small alif «ـٰ», a tanween) gives its rule to the
 *  letter carrying them, since a browser colours a mark with its letter. */
const lettersOf = (chars, rules, tags) => {
    const out = [];
    const tagHasLetter = new Set();
    if (tags) chars.forEach((c, i) => { if (tags[i] != null && isLetter(c)) tagHasLetter.add(tags[i]); });
    chars.forEach((c, i) => {
        if (isLetter(c)) out.push({ c, at: i, rule: rules ? rules[i] : null });
        else if (rules && rules[i] && out.length && isMark(c) && !(tags && tagHasLetter.has(tags[i]))) out[out.length - 1].rule ??= rules[i];
    });
    return out;
};
/** Lines up two letter sequences (as few changes as can be). */
const align = (a, b) => {
    const n = a.length, m = b.length, W = m + 1;
    const d = new Uint16Array((n + 1) * W);
    for (let i = 0; i <= n; i++) d[i * W] = i;
    for (let j = 0; j <= m; j++) d[j] = j;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
        d[i * W + j] = Math.min(d[(i - 1) * W + j] + 1, d[i * W + j - 1] + 1, d[(i - 1) * W + j - 1] + (same(a[i - 1].c, b[j - 1].c) ? 0 : 1));
    const pairs = [];
    let i = n, j = m;
    while (i > 0 && j > 0) {
        if (d[i * W + j] === d[(i - 1) * W + j - 1] + (same(a[i - 1].c, b[j - 1].c) ? 0 : 1)) { if (same(a[i - 1].c, b[j - 1].c)) pairs.push([i - 1, j - 1]); i--; j--; }
        else if (d[i * W + j] === d[(i - 1) * W + j] + 1) i--; else j--;
    }
    return { pairs: pairs.reverse(), cost: d[n * W + m] };
};

mkdirSync('public/quran/tajweed', { recursive: true });
let verses = 0, letters = 0, matched = 0, worst = 0;
for (const s of index) {
    const T = JSON.parse(readFileSync(`${dir}/${s.n}.json`, 'utf8'));
    const Q = JSON.parse(readFileSync(`public/quran/${s.n}.json`, 'utf8'));
    if (T.length !== Q.length) throw new Error(`surah ${s.n}: verse counts differ`);
    const out = T.map((raw, v) => {
        // The marked text as characters, each with its rule.
        const chars = [], rules = [], tags = [];
        const re = /<tajweed class=([a-z_]+)>([^<]*)<\/tajweed>|<span class=end>[^<]*<\/span>|<[^>]*>|([^<]+)/g;
        let m, tag = 0;
        while ((m = re.exec(raw))) {
            const txt = m[2] ?? m[3] ?? '';
            tag++;
            for (const c of txt) { chars.push(c); rules.push(m[1] ? GROUP[m[1]] ?? null : null); tags.push(m[1] ? tag : null); }
        }
        const qText = [...Q[v][0]];
        const a = lettersOf(chars, rules, tags), b = lettersOf(qText, null, null);
        const { pairs, cost } = align(a, b);
        worst = Math.max(worst, cost / Math.max(1, b.length));
        letters += b.length; matched += pairs.length;
        // The rule of each of our letters, over the letter and the marks on it.
        const ranges = [];
        for (const [ia, ib] of pairs) {
            const g = a[ia].rule;
            if (!g) continue;
            const from = b[ib].at, to = ib + 1 < b.length ? b[ib + 1].at : qText.length;
            let end = from + 1;
            while (end < to && isMark(qText[end])) end++;
            // positions in UTF-16 units, as the reader slices the string
            const u = k => qText.slice(0, k).join('').length;
            const last = ranges[ranges.length - 1];
            if (last && last[2] === g && last[1] === u(from)) last[1] = u(end);
            else ranges.push([u(from), u(end), g]);
        }
        verses++;
        return ranges;
    });
    writeFileSync(`public/quran/tajweed/${s.n}.json`, JSON.stringify(out));
}
console.log(`ok: ${verses} verses, ${matched}/${letters} letters lined up (${(100 * matched / letters).toFixed(2)}%), worst verse ${(100 * worst).toFixed(1)}% apart`);
