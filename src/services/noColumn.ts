export const noColumn = (e: { message?: string; code?: string } | null | undefined, ...names: string[]): boolean => {
    const m = e?.message ?? '';
    if (!m) return false;
    return names.some(n => new RegExp(`column\\s+"?[\\w.]*\\b${n}"?\\s+(of relation\\s+"?\\w+"?\\s+)?does not exist|could not find the '${n}' column`, 'i').test(m));
};
