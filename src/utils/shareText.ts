export type ShareResult = 'shared' | 'copied' | 'closed' | 'failed';

export const shareText = async (text: string): Promise<ShareResult> => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try { await navigator.share({ text }); return 'shared'; }
        catch (e) { if ((e as Error)?.name === 'AbortError') return 'closed'; }
    }
    try { await navigator.clipboard.writeText(text); return 'copied'; }
    catch { return 'failed'; }
};
