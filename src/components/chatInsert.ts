/** Puts `bit` into a text box where the cursor is. */
export const insertAt = (el: HTMLTextAreaElement | null, text: string, bit: string): string => {
    if (!el) return text + bit;
    const a = el.selectionStart ?? text.length, b = el.selectionEnd ?? text.length;
    const next = text.slice(0, a) + bit + text.slice(b);
    window.setTimeout(() => { el.focus(); el.setSelectionRange(a + bit.length, a + bit.length); }, 0);
    return next;
};
