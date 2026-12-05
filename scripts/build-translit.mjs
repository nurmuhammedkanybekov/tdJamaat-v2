// Builds public/quran/tr/<n>.json: each verse's transcription in Latin
// letters, from the quran.com API's word-by-word transliteration (the words
// joined by a space, each stored exactly as received). Nothing is typed or
// changed by hand. Run: node scripts/build-translit.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const OUT = new URL('../public/quran/tr/', import.meta.url);
const index = JSON.parse(await readFile(new URL('../public/quran/index.json', import.meta.url), 'utf8'));
await mkdir(OUT, { recursive: true });

const get = async url => {
    for (let i = 0; i < 5; i++) {
        try {
            const r = await fetch(url);
            if (r.ok) return r.json();
        } catch { /* retried below */ }
        await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
    throw new Error(`failed: ${url}`);
};

let total = 0;
for (const s of index) {
    const rows = [];
    for (let page = 1; rows.length < s.ayahs; page++) {
        const d = await get(`https://api.quran.com/api/v4/verses/by_chapter/${s.n}?words=true&word_fields=text_uthmani&per_page=50&page=${page}`);
        for (const v of d.verses) {
            const words = v.words.filter(w => w.char_type_name === 'word').map(w => w.transliteration?.text ?? '');
            if (words.some(w => !w)) throw new Error(`missing word in ${v.verse_key}`);
            rows.push(words.join(' '));
        }
        if (!d.pagination?.next_page) break;
    }
    if (rows.length !== s.ayahs) throw new Error(`surah ${s.n}: ${rows.length} of ${s.ayahs}`);
    await writeFile(new URL(`${s.n}.json`, OUT), JSON.stringify(rows));
    total += rows.length;
}
if (total !== 6236) throw new Error(`total ${total}`);
console.log(`ok: ${total} verses`);
