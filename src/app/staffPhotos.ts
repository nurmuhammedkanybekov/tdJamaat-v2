// Photos of the accounts that are not a member's (the admins, the icl, a
// house's captain account): kept in storage under staff/<account id>/ and
// listed in account_photos (supabase/staff-photos-2026-12.sql). Everyone
// signed in sees them, in the menu, the chats and private messages.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { PHOTO_BUCKET, signPhotoUrls } from '../services/photos';
import { shrinkImage } from '../services/shrinkImage';

let photos: Map<string, string> = new Map();
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** account id → a link to its photo (signed for a day). */
export const loadStaffPhotos = (force = false): Promise<void> => {
    if (loading && !force) return loading;
    if (loaded && !force) return Promise.resolve();
    loading = (async () => {
        const next = new Map<string, string>();
        try {
            const { data, error } = await supabase.from('account_photos').select('user_id, path');
            if (!error && data?.length) {
                const rows = data as Array<{ user_id: string; path: string }>;
                // Through the shared signer: the same link for half a day, kept
                // between visits, so the browser shows the photo from its cache.
                const urls = await signPhotoUrls(rows.map(r => r.path));
                rows.forEach((r, i) => { const u = urls[i]; if (u && u !== r.path) next.set(r.user_id, u); });
            }
        } catch { /* not set up yet, or offline: seals instead */ }
        // Members' own photos, by their account (supabase/chat-photos-2026-12.sql);
        // until that file has run, members keep their initial.
        try {
            const { data, error } = await supabase.rpc('chat_photos');
            if (!error && Array.isArray(data) && data.length) {
                const rows = (data as Array<{ user_id: string; path: string }>).filter(r => !next.has(r.user_id));
                const urls = await signPhotoUrls(rows.map(r => r.path));
                rows.forEach((r, i) => { const u = urls[i]; if (u) next.set(r.user_id, u); });
            }
        } catch { /* not set up yet, or offline */ }
        photos = next;
        loaded = true; loading = null; listeners.forEach(f => f());
    })();
    return loading;
};

/** Everyone's account photos; refreshes when one changes. */
export const useStaffPhotos = (on = true): Map<string, string> => {
    const [, bump] = useState(0);
    useEffect(() => {
        if (!on) return;
        const f = () => bump(n => n + 1);
        listeners.add(f);
        void loadStaffPhotos();
        return () => { listeners.delete(f); };
    }, [on]);
    return photos;
};

/** This account's own id (for its own photo). */
export const useOwnUserId = (): string | null => {
    const [id, setId] = useState<string | null>(null);
    useEffect(() => { supabase.auth.getSession().then(({ data }) => setId(data.session?.user.id ?? null)).catch(() => undefined); }, []);
    return id;
};

/** Puts a new photo for the signed-in account (the old one is removed). */
export const uploadOwnStaffPhoto = async (original: File) => {
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user.id;
    if (!uid) throw new Error('not signed in');
    const file = await shrinkImage(original, 480);
    const path = `staff/${uid}/${Date.now()}.jpg`;
    const up = await supabase.storage.from(PHOTO_BUCKET).upload(path, file, { upsert: true, cacheControl: '604800', contentType: file.type || 'image/jpeg' });
    if (up.error) throw up.error;
    const old = await supabase.from('account_photos').select('path').eq('user_id', uid).maybeSingle();
    const { error } = await supabase.from('account_photos').upsert({ user_id: uid, path, updated_at: new Date().toISOString() });
    if (error) { await supabase.storage.from(PHOTO_BUCKET).remove([path]); throw error; }
    const before = (old.data as { path?: string } | null)?.path;
    if (before && before !== path) await supabase.storage.from(PHOTO_BUCKET).remove([before]).catch(() => undefined);
    await loadStaffPhotos(true);
};

/** Takes the account's photo away (the seal shows again). */
export const removeOwnStaffPhoto = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const uid = session?.user.id;
    if (!uid) return;
    const old = await supabase.from('account_photos').select('path').eq('user_id', uid).maybeSingle();
    await supabase.from('account_photos').delete().eq('user_id', uid);
    const before = (old.data as { path?: string } | null)?.path;
    if (before) await supabase.storage.from(PHOTO_BUCKET).remove([before]).catch(() => undefined);
    await loadStaffPhotos(true);
};
