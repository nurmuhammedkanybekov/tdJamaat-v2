import { beforeEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const auth = vi.hoisted(() => ({ updateUser: vi.fn(), signOut: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { auth } }));
import { linkOwnEmail, setNewPassword } from './authService';

beforeEach(() => {
    vi.stubGlobal('window', { location: { origin: 'https://x.test' } });
    auth.updateUser.mockReset().mockResolvedValue({ error: null });
    auth.signOut.mockReset().mockResolvedValue({ error: null });
});

it('a new password ends the other sign-ins', async () => {
    await setNewPassword('long-enough');
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' });
});
it('a refused password ends nothing', async () => {
    auth.updateUser.mockResolvedValue({ error: new Error('no') });
    await expect(setNewPassword('long-enough')).rejects.toThrow('no');
    expect(auth.signOut).not.toHaveBeenCalled();
});
it('a short password is never sent, on either form', async () => {
    await expect(setNewPassword('short12')).rejects.toThrow();
    await expect(linkOwnEmail('a@b.co', 'short12')).rejects.toThrow();
    expect(auth.updateUser).not.toHaveBeenCalled();
});
it('pictures load only from this site, the photo store and Google profiles', () => {
    const csp = JSON.parse(readFileSync('vercel.json', 'utf8')).headers.flatMap((h: { headers: { key: string; value: string }[] }) => h.headers).find((h: { key: string }) => h.key === 'Content-Security-Policy').value as string;
    const rule = (n: string) => csp.split(';').map(x => x.trim().split(' ')).find(x => x[0] === n)?.slice(1);
    expect(rule('img-src')).toEqual(["'self'", 'data:', 'blob:', 'https://*.supabase.co', 'https://*.googleusercontent.com']);
    expect(rule('script-src')).toEqual(["'self'"]);
});
