import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareText } from './shareText';

const nav = globalThis.navigator as unknown as Record<string, unknown>;
const set = (v: Record<string, unknown>) => { vi.stubGlobal('navigator', { ...nav, ...v }); };
afterEach(() => { vi.unstubAllGlobals(); });

describe('shareText', () => {
    it('uses the share sheet where there is one', async () => {
        const share = vi.fn().mockResolvedValue(undefined);
        set({ share, clipboard: { writeText: vi.fn() } });
        expect(await shareText('x')).toBe('shared');
        expect(share).toHaveBeenCalledWith({ text: 'x' });
    });
    it('a sheet closed by the person is not copied', async () => {
        set({ share: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' })), clipboard: { writeText: vi.fn() } });
        expect(await shareText('x')).toBe('closed');
    });
    it('copies when there is no sheet, or it was refused', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        set({ share: undefined, clipboard: { writeText } });
        expect(await shareText('x')).toBe('copied');
        set({ share: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' })), clipboard: { writeText } });
        expect(await shareText('x')).toBe('copied');
    });
    it('says when neither works', async () => {
        set({ share: undefined, clipboard: { writeText: vi.fn().mockRejectedValue(new Error('no')) } });
        expect(await shareText('x')).toBe('failed');
    });
});
