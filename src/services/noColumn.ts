// "The database has no such column yet" (its SQL file has not run), told apart
// from every other error that merely mentions the column's name: a check
// constraint, a policy, a network failure. Only this one switches a feature off.
export const noColumn = (e: { message?: string; code?: string } | null | undefined, ...names: string[]): boolean => {
    const m = e?.message ?? '';
    if (!m) return false;
    return names.some(n => new RegExp(`column\\s+"?[\\w.]*\\b${n}"?\\s+(of relation\\s+"?\\w+"?\\s+)?does not exist|could not find the '${n}' column`, 'i').test(m));
};
