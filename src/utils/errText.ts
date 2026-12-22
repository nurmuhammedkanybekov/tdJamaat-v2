export const errText = (e: unknown): string => {
    if (typeof e === 'string') return e;
    if (e && typeof e === 'object') {
        const o = e as { message?: unknown; error_description?: unknown; details?: unknown };
        for (const v of [o.message, o.error_description, o.details]) if (typeof v === 'string' && v.trim()) return v;
        return '';
    }
    return e === undefined || e === null ? '' : String(e);
};
export const errDetail = (e: unknown): string => {
    const d = e && typeof e === 'object' ? (e as { details?: unknown }).details : null;
    return typeof d === 'string' ? d : '';
};
