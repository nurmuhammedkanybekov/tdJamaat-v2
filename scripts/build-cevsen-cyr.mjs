// Writes the reading of the Jawshan in Cyrillic letters, letter by letter from the voweled Arabic text,
// and compares every line with the Turkish reading. Lines that differ are printed for a person to look at.
// node scripts/build-cevsen-cyr.mjs [--check]
import { readFile, writeFile } from 'node:fs/promises';

const DIR = new URL('../public/cevsen/', import.meta.url);
const CONS = { ب: 'б', ت: 'т', ث: 'с', ج: 'дж', ح: 'х', خ: 'х', د: 'д', ذ: 'з', ر: 'р', ز: 'з', س: 'с', ش: 'ш', ص: 'с', ض: 'д', ط: 'т', ظ: 'з', ع: '’', غ: 'г', ف: 'ф', ق: 'к', ك: 'к', ل: 'л', م: 'м', ن: 'н', ه: 'х', و: 'в', ي: 'й', ى: 'й', ة: 'т' };
const HAMZA = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ']);
const VOWEL = { '\u064E': 'a', '\u064F': 'u', '\u0650': 'i', '\u06EA': 'i', '\u064B': 'an', '\u064C': 'un', '\u064D': 'in', '\u0652': '0' };
const SHORT = { a: 'а', u: 'у', i: 'и', an: 'ан', un: 'ун', in: 'ин' };
const twice = c => (c === 'дж' ? 'ддж' : c + c);

const N = s => s.normalize('NFC');
// slips of the source: a sukun one letter late, a waw without its fatha, a lam without its kasra
const SLIPS = [[N('لاُسْتَاذِى'), N('لِاُسْتَاذِى')], [N('تَحَفْظَنَا'), N('تَحْفَظَنَا')], [' و ', ' وَ ']];
export const clean = s => SLIPS.reduce((x, [a, b]) => x.replaceAll(a, b), N(s.replace(/\u0653/g, ''))
    .replace(/﴿[^﴾]*﴾/g, ' ').replace(/([يى])([\u064B-\u0650]?)\u0654/g, 'ئ$2').replace(/و\u0654/g, 'ؤ').replace(/ا\u0654/g, 'أ')
    .replace(/اْل/g, 'الْ').replace(new RegExp(N('الَّل'), 'g'), N('اللَّ')).replace(/\s+/g, ' ').trim());

const letters = w => {
    const out = [];
    for (const c of w) {
        if (CONS[c] || HAMZA.has(c) || c === 'ا') { out.push({ c, v: null, d: false, long: false }); continue; }
        const l = out[out.length - 1];
        if (!l) continue;
        if (c === '\u0651') l.d = true;
        else if (c === '\u0670') l.long = true;
        else if (VOWEL[c]) l.v = VOWEL[c];
        else throw new Error(`unknown ${c.codePointAt(0).toString(16)} in ${w}`);
    }
    out.forEach((l, i) => {
        const p = out[i - 1];
        if (!p || p.v || p.long) return;
        // a vowel written on the long letter instead of the one before it
        if (l.c === 'و' && l.v === 'u' && !l.d && p.c !== 'ا') { p.v = 'u'; l.v = null; }
        else if (l.c === 'ا' && p.c !== 'ا' && (l.v === 'a' || l.v === 'an')) { p.v = l.v; l.v = null; }
        else if ((l.c === 'ى' || l.c === 'ا') && l.long && !l.v) { p.long = true; l.long = false; }
    });
    return out;
};
const isArticle = (ls, i) => ls[i]?.c === 'ل' && !ls[i].d && (ls[i].v === '0' || (ls[i].v === null && !ls[i].long && ls[i + 1]?.d));
const isAllah = (ls, i) => ls[i]?.c === 'ل' && !ls[i].v && ls[i + 1]?.c === 'ل' && ls[i + 1].d && ls[i + 1].long && ls[i + 2]?.c === 'ه';

// One word. Gives its text and how it leans on the word before: '' stands alone, 'wasl' joins it.
const word = (ls, pause) => {
    let out = '', i = 0, joins = false;
    const alone = () => out === '';
    if (ls[0].c === 'ا' && !ls[0].v && !ls[0].long) {
        joins = true;
        if (isAllah(ls, 1)) { out = 'ллах'; const h = ls[3]; if (h.v && h.v !== '0' && !(pause && ls.length === 4)) out += SHORT[h.v]; i = 4; }
        else if (isArticle(ls, 1)) { if (ls[1].v === '0') out = 'л-'; else out = CONS[ls[2].c] + '-', ls[2].d = false; i = 2; }
        else if (ls[1]?.c === 'ل' && ls[1].d) i = 1;
        else { i = 1; out = ''; }
    }
    const first = i;
    for (; i < ls.length; i++) {
        const l = ls[i], prev = ls[i - 1], last = i === ls.length - 1;
        if (isAllah(ls, i)) { out += out.endsWith('л') ? 'лах' : 'ллах'; const h = ls[i + 2]; if (h.v && !(pause && i + 3 === ls.length)) out += SHORT[h.v]; i += 2; continue; }
        if (i === 1 && first === 0 && 'بكوفل'.includes(prev.c) && prev.v && l.c === 'ا' && !l.v && !l.long) {
            if (isAllah(ls, i + 1)) continue;
            if (isArticle(ls, i + 1)) { if (ls[i + 1].v === '0') out += 'л-'; else out += CONS[ls[i + 2].c] + '-', ls[i + 2].d = false; i++; continue; }
        }
        if (i === 1 && first === 0 && prev.c === 'ل' && prev.v === 'i' && isArticle(ls, i)) { if (l.v === '0') out += 'л-'; else out += CONS[ls[i + 1].c] + '-', ls[i + 1].d = false; continue; }
        const pv = prev?.v;
        const silent = !l.v || l.v === '0';
        if (l.c === 'ا' && !l.v && !l.long) { if (pv === 'a') out += 'а'; else if (!['an', 'u', null, 'i'].includes(pv ?? null)) throw new Error('alif'); continue; }
        if (l.c === 'ى' && !l.v && !l.d && (pv === 'a' || pv === 'an' || prev?.long)) { if (pv === 'a' && !prev.long) out += 'а'; continue; }
        if ((l.c === 'ي' || l.c === 'ى') && silent && !l.d && !l.long && pv === 'i') { out += 'и'; continue; }
        if (l.c === 'و' && silent && !l.d && !l.long && pv === 'u') { out += 'у'; continue; }
        if (l.c === 'و' && silent && !l.d && pv === 'a') { out += 'у'; continue; }
        if ((l.c === 'و' || l.c === 'ي') && !l.v && !l.d && prev?.long) continue;
        if (pause && last && l.c === 'و' && l.v === 'a' && pv === 'u' && !l.d) { out += 'у'; continue; }
        let c;
        if (HAMZA.has(l.c) || l.c === 'ا') {
            const prefix = i === 1 && first === 0 && l.v !== '0' && 'بكوفل'.includes(prev.c) && l.c === 'ا';
            c = alone() || out.endsWith('-') ? '' : prefix ? '-' : 'ъ';
        } else if (l.c === 'ة' && pause && last) { out += 'х'; continue; }
        else c = l.d ? twice(CONS[l.c]) : CONS[l.c];
        out += c;
        if (l.long) { out += 'аа'; continue; }
        if (!l.v || l.v === '0') continue;
        const ends = last || (l.v === 'an' && i === ls.length - 2);
        if (pause && ends) { if (l.v === 'an') out += 'аа'; continue; }
        out += SHORT[l.v];
        // the pronoun هُ / هِ is read long between two voweled letters
        if (last && l.c === 'ه' && (l.v === 'u' || l.v === 'i') && ['a', 'u', 'i'].includes(pv) && !l.d) out += '~';
    }
    return { out, joins };
};

export const cyr = ar => clean(ar).split(/\s*٭\s*/).filter(Boolean).map(part => {
    const ws = part.split(' ').map(letters).filter(x => x.length);
    let line = '';
    ws.forEach((ls, k) => {
        const { out, joins } = word(ls, k === ws.length - 1 && !/سْمَائِكَ$/.test(part));
        if (!line) { line = joins ? `а${out}` : out; return; }
        if (joins) {
            line = line.replace(/~$/, '').replace(/(а|и|у)\1$/, '$1');
            if (!/[аиу]$/.test(line)) line += 'и';
            line += /^(ллах|.-)/.test(out) || out.startsWith('лл') ? out : /^’/.test(out) ? out : `-${out}`;
        } else {
            line = line.replace(/([иу])~$/, '$1$1');
            line += ` ${out}`;
        }
    });
    line = line.replace(/~$/, '').replace(/^а-?ллах/, 'Аллах').replace(/(^|\s)аллаа?х/g, '$1Аллах').replace(/мухаммад/g, 'Мухаммад');
    return line[0].toUpperCase() + line.slice(1);
}).join(' * ');

const LAT = { б: 'b', т: 't', с: 's', ш: 'S', х: 'h', д: 'd', з: 'z', р: 'r', г: 'g', ф: 'f', к: 'k', л: 'l', м: 'm', н: 'n', в: 'v', й: 'y', а: 'A', и: 'I', у: 'U' };
export const boneOf = s => [...s.toLowerCase().replace(/ау(?![аиу])/g, 'ав').replace(/ддж/g, 'cc').replace(/дж/g, 'c')].map(c => LAT[c] ?? (c === 'c' ? 'c' : '')).join('').replace(/([AIU])\1+/g, '$1');
export const boneTr = s => [...s.normalize('NFC').toLowerCase()].map(c => (/[aeâ]/.test(c) ? 'A' : /[iıî]/.test(c) ? 'I' : /[uüûoö]/.test(c) ? 'U' : c === 'ş' ? 'S' : c === 'ğ' ? 'g' : /[a-zç]/.test(c) ? c : '')).join('').replace(/([AIU])\1+/g, '$1');

if (import.meta.url === `file://${process.argv[1]}`) {
    const all = JSON.parse(await readFile(new URL('cevsen.json', DIR), 'utf8'));
    let bad = 0;
    const out = all.map(s => s.ar.map((a, i) => {
        let r;
        try { r = cyr(a); } catch (e) { console.log(s.n, i, e.message, a); return ''; }
        if (boneOf(r) !== boneTr(s.tr[i])) { bad++; console.log(`${s.n}.${i + 1} | ${a} | ${r} | ${s.tr[i]}`); }
        return r;
    }));
    console.log('lines', out.flat().length, 'differ', bad);
    if (!process.argv.includes('--check')) await writeFile(new URL('cevsen-cyr.json', DIR), JSON.stringify(out));
}
