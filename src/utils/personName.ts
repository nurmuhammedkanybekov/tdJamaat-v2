// People's names in English: the database keeps a name as it was written
// (in Cyrillic: Улук, Нур, Бахтиёр), and the English site shows it in Latin
// letters (Uluk, Nur, Bakhtiyor). Kyrgyz and Russian show it as stored.
// Applied where names come in from the database, so every screen agrees.
import { getLang } from '../i18n';

// Names whose usual Latin spelling is not letter by letter.
const KNOWN: Record<string, string> = {
    мухаммед: 'Muhammed', мухаммад: 'Muhammad', мухамед: 'Muhamed', мухамад: 'Muhamad', мухаммаддин: 'Muhammaddin',
    нурмухаммед: 'Nurmuhammed', нурмухаммад: 'Nurmuhammad', ахмед: 'Ahmed', ахмад: 'Ahmad', ахмат: 'Ahmat',
    хасан: 'Hasan', хусейн: 'Huseyn', хусайн: 'Husayn', ибрахим: 'Ibrahim', абдурахман: 'Abdurahman',
    абдурахим: 'Abdurahim', рахман: 'Rahman', рахим: 'Rahim', рахмат: 'Rahmat', халил: 'Halil', хамза: 'Hamza',
    хабиб: 'Habib', хаким: 'Hakim', хамид: 'Hamid', хайрулла: 'Hayrulla', хасанбек: 'Hasanbek'
};

const LETTERS: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y',
    к: 'k', л: 'l', м: 'm', н: 'n', ң: 'ng', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't',
    у: 'u', ү: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '',
    э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'yi', є: 'ye', ғ: 'g', қ: 'q', ҳ: 'h', ұ: 'u', ә: 'a', һ: 'h'
};
const VOWELS = new Set('аеёиоөуүыэюяaeiouy');
const CYRILLIC = /[Ѐ-ӿ]/;

const word = (w: string): string => {
    const lower = w.toLowerCase();
    const known = KNOWN[lower];
    let out = '';
    if (known) out = known.toLowerCase();
    else {
        let prev = '';
        for (const ch of lower) {
            // Айбек → Aibek, Майрамбек → Mairambek: й after a vowel is an i.
            out += ch === 'й' && VOWELS.has(prev) ? 'i' : LETTERS[ch] ?? ch;
            prev = ch;
        }
    }
    // Keep the capitals where the name had them.
    if (w === w.toUpperCase() && w.length > 1 && w !== lower) return out.toUpperCase();
    return w[0] !== w[0].toLowerCase() ? out.charAt(0).toUpperCase() + out.slice(1) : out;
};

/** A Cyrillic name in Latin letters (Улук → Uluk), whatever the language. */
export const latinName = (name: string): string =>
    CYRILLIC.test(name) ? name.replace(/[Ѐ-ӿ]+/g, word) : name;

/** A person's name as this language shows it: Latin in English, as stored otherwise. */
export const personName = <T extends string | null | undefined>(name: T): T =>
    (typeof name === 'string' && getLang() === 'en' ? latinName(name) : name) as T;

/** Daniel is called by his first name and his title: "Daniel Байке" (no surname). */
export const baikeName = (name: string | null | undefined, title: string): string => {
    const first = (name ?? '').trim().split(/\s+/)[0];
    return first && !['Админ', 'Байке', 'Baike', 'Байкэ', title].includes(first) ? `${first} ${title}` : title;
};
