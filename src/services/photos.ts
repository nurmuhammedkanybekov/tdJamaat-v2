import { supabase } from '../lib/supabase';

export const PHOTO_BUCKET = 'member-photos';
const LIFETIME = 3 * 24 * 3600;
const REUSE_FOR = 36 * 3600_000;

const STORE = 'tdjamaat-photo-links-v1';
const cache = new Map<string, { url: string; until: number }>((() => {
    try { const raw = JSON.parse(localStorage.getItem(STORE) ?? '[]') as Array<[string, { url: string; until: number }]>; return raw.filter(([, v]) => v.until > Date.now()); } catch { return []; }
})());
const persist = () => { try { localStorage.setItem(STORE, JSON.stringify([...cache].slice(-400))); } catch { /* not critical */ } };

export const photoPath = (stored: string): string | null => {
    const marker = `/${PHOTO_BUCKET}/`;
    const i = stored.indexOf(marker);
    if (i < 0) return /^[\w./-]+$/.test(stored) && !stored.startsWith('/') ? stored : null;
    const path = stored.slice(i + marker.length).split('?')[0];
    return path ? decodeURIComponent(path) : null;
};

export const signPhotoUrls = async (stored: Array<string | null>, now = Date.now()): Promise<Array<string | null>> => {
    const need = new Map<string, string>(); // stored → path
    for (const s of stored) {
        if (!s || need.has(s)) continue;
        const hit = cache.get(s);
        if (hit && hit.until > now) continue;
        const path = photoPath(s);
        if (path) need.set(s, path);
    }
    if (need.size > 0) {
        try {
            const paths = [...new Set(need.values())];
            const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, LIFETIME);
            const byPath = new Map((data ?? []).filter(d => d.signedUrl && d.path).map(d => [d.path as string, d.signedUrl]));
            for (const [s, path] of need) {
                const url = byPath.get(path);
                if (url) cache.set(s, { url, until: now + REUSE_FOR });
            }
            persist();
        } catch { /* offline or not allowed: fall back below */ }
    }
    return stored.map(s => (s ? cache.get(s)?.url ?? s : null));
};

export const __clearPhotoCache = () => { cache.clear(); try { localStorage.removeItem(STORE); } catch { /* none */ } };
