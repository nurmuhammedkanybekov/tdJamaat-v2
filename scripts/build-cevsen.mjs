// Builds public/cevsen/cevsen.json: al-Jawshan al-Kabir (Cevşen-i Kebîr), the
// Sunni text as read by the students of the Risale-i Nur, from Hayırhah
// (hayirhah.com/cevsen, a free service of the KuranTime non-profit): per
// section the Arabic lines, their reading in Turkish letters and their
// Turkish meaning, each stored exactly as received. Only the page's markup is
// taken away (tags, and the "●" it draws between the Arabic lines); the
// words are never typed or changed by hand. Run: node scripts/build-cevsen.mjs
import { mkdir, writeFile } from 'node:fs/promises';

const OUT = new URL('../public/cevsen/', import.meta.url);
await mkdir(OUT, { recursive: true });

const get = async url => {
    for (let i = 0; i < 5; i++) {
        try {
            const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (tdJamaat build script)' } });
            if (r.ok) return r.text();
        } catch { /* retried below */ }
        await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    }
    throw new Error(`failed: ${url}`);
};

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = h => h
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
/** A numbered line "3) …" without its number. */
const numbered = (s, i) => {
    const m = s.match(/^\s*(\d+)\)\s*([\s\S]*?)\s*$/);
    if (!m || +m[1] !== i + 1) throw new Error(`line ${i + 1}: ${s.slice(0, 40)}`);
    return m[2];
};

const sections = [];
for (let page = 1; page <= 10; page++) {
    const html = await get(`https://hayirhah.com/cevsen/${page}`);
    const arts = html.split(/<article id="bolum-/).slice(1);
    for (const a of arts) {
        const n = +a.match(/^(\d+)"/)[1];
        const body = a.slice(0, a.indexOf('</article>'));
        const ar = [...body.matchAll(/class="[^"]*dua-arabic[^"]*">([\s\S]*?)<\/div>/g)].map(m => text(m[1]).replace(/●\s*$/, '').trim());
        const blocks = [...body.matchAll(/<div class="[^"]*py-2[^"]*">([\s\S]*?)<\/div>/g)].map(m => [...m[1].matchAll(/<span[^>]*dua-meal[^>]*>([\s\S]*?)<\/span>/g)].map(x => text(x[1])));
        if (blocks.length !== 2) throw new Error(`section ${n}: ${blocks.length} blocks`);
        const [meal, reading] = blocks.map(b => b.map(numbered));
        if (!ar.length || ar.length !== meal.length || ar.length !== reading.length) throw new Error(`section ${n}: ${ar.length} / ${meal.length} / ${reading.length}`);
        sections.push({ n, ar, tr: reading, meal });
    }
}
sections.sort((a, b) => a.n - b.n);
// 100 sections, then the closing prayer (101).
if (sections.length !== 101 || sections.some((s, i) => s.n !== i + 1)) throw new Error(`sections: ${sections.length}`);
await writeFile(new URL('cevsen.json', OUT), JSON.stringify(sections));
console.log(`ok: ${sections.length} sections, ${sections.reduce((n, s) => n + s.ar.length, 0)} lines`);
