// An email address as people type it on a phone: spaces from the keyboard's
// suggestions, a capital first letter, "mailto:", a Cyrillic letter that looks
// Latin, gmail written as "gmial.com". Cleaned the same way where the captain
// writes it and where the member signs in, so the two always meet.

/** Lowercase, no spaces anywhere, no "mailto:", no trailing dot. */
export const cleanEmail = (raw: string) => raw.normalize('NFKC').replace(/^\s*mailto:/i, '').replace(/[\s\u200b-\u200d\ufeff]+/g, '').replace(/\.+$/, '').toLowerCase();

// Cyrillic letters that look like Latin ones (a Russian or Kyrgyz keyboard left on).
const LOOKALIKE: Record<string, string> = { а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's' };

const GMAIL_TYPOS = new Set(['gmail.con', 'gmail.cm', 'gmail.co', 'gmail.om', 'gmail.comm', 'gmail.cpm', 'gmail.vom', 'gmail.xom', 'gmai.com', 'gmial.com', 'gamil.com', 'gmal.com', 'gnail.com', 'gmaill.com', 'gmali.com', 'gmil.com', 'gimail.com', 'gmailcom', 'gmail', 'jmail.com', 'gmeil.com', 'gmsil.com']);

export type EmailCheck =
    | { ok: true; email: string }
    | { ok: false; reason: 'empty' | 'shape' | 'letters'; fix?: string }
    | { ok: false; reason: 'typo'; fix: string };

/** The address to use, or why it cannot be (with a suggested fix when there is one). */
export const checkEmail = (raw: string): EmailCheck => {
    const email = cleanEmail(raw);
    if (!email) return { ok: false, reason: 'empty' };
    if (/[^\x21-\x7e]/.test(email)) {
        const latin = [...email].map(ch => LOOKALIKE[ch] ?? ch).join('');
        return { ok: false, reason: 'letters', fix: /[^\x21-\x7e]/.test(latin) ? undefined : latin };
    }
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email) || email.split('@').length !== 2) {
        const [user, host = ''] = email.split('@');
        if (user && GMAIL_TYPOS.has(host)) return { ok: false, reason: 'typo', fix: `${user}@gmail.com` };
        return { ok: false, reason: 'shape' };
    }
    const [user, host] = email.split('@');
    if (GMAIL_TYPOS.has(host)) return { ok: false, reason: 'typo', fix: `${user}@gmail.com` };
    return { ok: true, email };
};

/** The same mailbox, whatever way it was written (Gmail ignores dots, a +tag and case). */
export const sameMailbox = (a: string, b: string) => {
    const key = (e: string) => {
        const [user = '', host = ''] = cleanEmail(e).split('@');
        return host === 'gmail.com' || host === 'googlemail.com' ? `${user.split('+')[0].replace(/\./g, '')}@gmail.com` : `${user}@${host}`;
    };
    return key(a) === key(b);
};
