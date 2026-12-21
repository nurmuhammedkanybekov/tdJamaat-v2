import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export const CHAPTERS = [1, 2, 3, 6, 7, 8, 9, 10, 11, 28, 29, 31, 69, 70, 77, 87,
    12, 13, 14, 15, 16, 19, 24, 25, 26, 32,
    27,
    34, 35, 39, 41, 43, 46, 53, 82, 124, 126,
    44, 129, 130, 131, 85,
    95, 96, 97, 105,
    61, 62, 64, 65, 67,
    68, 73,
    49, 55, 57, 60,
    48, 79];

const args = process.argv.slice(2);
const fetchMode = args[0] === '--fetch';
const dir = fetchMode ? args[1] : args[0];
if (!dir) throw new Error('usage: build-dua.mjs [--fetch] <dir>');
const BOM = String.fromCharCode(0xfeff), BS = String.fromCharCode(92), QT = String.fromCharCode(34);
const lenient = text => {
    let out = '', inStr = false, esc = false;
    for (const c of text) {
        if (inStr) {
            if (esc) esc = false;
            else if (c === BS) esc = true;
            else if (c === QT) inStr = false;
            else if (c.charCodeAt(0) < 32) { out += c === String.fromCharCode(10) ? BS + 'n' : c === String.fromCharCode(9) ? BS + 't' : ''; continue; }
        } else if (c === QT) inStr = true;
        out += c;
    }
    return out;
};
const mendTitle = text => text.replace(/^(\s*\{\s*"[^"\n]*?):\s*\n(\s*\[)/, (_, head, open) => `${head.trimEnd()}": ${open}`);
const read = f => {
    const raw = readFileSync(f, 'utf8'), text = raw.startsWith(BOM) ? raw.slice(1) : raw;
    try { return JSON.parse(lenient(text)); } catch { return JSON.parse(lenient(mendTitle(text))); }
};

if (fetchMode) {
    mkdirSync(dir, { recursive: true });
    for (const id of CHAPTERS) for (const lang of ['ar', 'en']) {
        const res = await fetch(`http://www.hisnmuslim.com/api/${lang}/${id}.json`);
        if (!res.ok) throw new Error(`${lang} ${id}: ${res.status}`);
        writeFileSync(`${dir}/${lang}-${id}.json`, await res.text());
    }
    console.log('fetched');
    process.exit(0);
}

const out = {};
let items = 0;
for (const id of CHAPTERS) {
    const ar = read(`${dir}/ar-${id}.json`), en = read(`${dir}/en-${id}.json`);
    const [arTitle] = Object.keys(ar), [enTitle] = Object.keys(en);
    const repeat = new Map(ar[arTitle].map(r => [r.ID, r.REPEAT]));
    if (ar[arTitle].length !== en[enTitle].length) throw new Error(`chapter ${id}: ${ar[arTitle].length} / ${en[enTitle].length}`);
    out[id] = {
        ar: arTitle, en: enTitle,
        items: en[enTitle].map(r => ({ id: r.ID, ar: r.ARABIC_TEXT || ar[arTitle].find(x => x.ID === r.ID)?.ARABIC_TEXT, tr: r.LANGUAGE_ARABIC_TRANSLATED_TEXT, en: r.TRANSLATED_TEXT, n: repeat.get(r.ID) ?? r.REPEAT ?? 1 }))
    };
    items += out[id].items.length;
}
mkdirSync('public/dua', { recursive: true });
writeFileSync('public/dua/hisn.json', JSON.stringify(out));
console.log(`ok: ${CHAPTERS.length} chapters, ${items} duas`);
