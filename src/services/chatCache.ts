// The last messages of each conversation, kept on this phone, so a chat (and
// the list of chats) opens at once on what was seen last time and then
// refreshes, instead of a blank screen while the network answers. Cleared
// with everything else of the account on sign-out (deviceOwner: tdjamaat-*).
const KEY = 'tdjamaat-chatcache-v1';
const KEEP = 60;
let mem: Record<string, unknown[]> | null = null;

const all = (): Record<string, unknown[]> => {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown[]>; } catch { mem = {}; }
    return mem;
};
let timer: number | undefined;
const flush = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(all())); } catch { /* full or blocked: memory only */ } }, 400);
};

// Forgotten with the account: nothing in memory may be written back after it.
try { window.addEventListener('tdjamaat-forget', () => { window.clearTimeout(timer); mem = {}; }); } catch { /* not in a browser */ }

export const cacheGet = <T>(chat: string): T[] | undefined => all()[chat] as T[] | undefined;
export const cacheSet = <T>(chat: string, list: T[]) => { all()[chat] = list.slice(-KEEP); flush(); };

// What the list of chats showed last time (unread counts, last lines).
export const listGet = <T>(): T | undefined => all()['__list'] as unknown as T | undefined;
export const listSet = <T>(v: T) => { (all() as Record<string, unknown>)['__list'] = v; flush(); };
