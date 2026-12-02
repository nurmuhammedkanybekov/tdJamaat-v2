// Photos in the chats (supabase/chats-2026-12.sql): made small on the phone
// (about 150 KB), kept in a private bucket, shown through a link that lasts
// an hour. A photo message is "[photo]<path>" with an optional caption on the
// next lines, so every chat (house, jamaat, groups, letters) carries photos
// without a change to its tables.
import { supabase } from '../lib/supabase';
import { shrinkImage } from './shrinkImage';

const BUCKET = 'chat-photos';
export const PHOTO_MARK = '[photo]';
export const isPhoto = (body: string) => body.startsWith(PHOTO_MARK);
export const photoOf = (body: string) => { const [first, ...rest] = body.slice(PHOTO_MARK.length).split('\n'); return { path: first.trim(), caption: rest.join('\n').trim() }; };
/** How a photo message reads in a list of chats. */
export const previewOf = (body: string) => (isPhoto(body) ? `📷 ${photoOf(body).caption || ''}`.trim() : body);

export const uploadChatPhoto = async (file: File): Promise<string> => {
    const small = await shrinkImage(file, 1280, 0.8);
    const { data: u } = await supabase.auth.getUser();
    const me = u.user?.id;
    if (!me) throw new Error('not signed in');
    const path = `${me}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, small, { contentType: small.type || 'image/jpeg', upsert: false });
    if (error) throw error;
    return path;
};

const urls = new Map<string, { url: string; until: number }>();
export const photoUrl = async (path: string): Promise<string | null> => {
    const hit = urls.get(path);
    if (hit && hit.until > Date.now()) return hit.url;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (error || !data?.signedUrl) return null;
    urls.set(path, { url: data.signedUrl, until: Date.now() + 3500e3 });
    return data.signedUrl;
};
