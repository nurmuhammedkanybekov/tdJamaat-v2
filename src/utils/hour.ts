import type { City, PrayerKey } from './prayer';
import { PRAYER_ORDER } from './prayer';

/** The light of the hour. Every minute of a day has the colour of the wall, of the light on it and of the sky over Ala-Too.
    The keys were mixed for one winter day; any other day is laid over it from prayer to prayer, so Maghrib always glows at Maghrib. */
export type Rgb = [number, number, number];
export const DAY_KEYS: Record<PrayerKey, number> = { fajr: 340, sunrise: 452, dhuhr: 709, asr: 860, maghrib: 964, isha: 1070 };
const DAY_MS = 86400000;

/** Where `now` stands in that day, in minutes from midnight. */
export const hourOf = (now: number, times: Record<PrayerKey, Date>): number => {
    const at = PRAYER_ORDER.map(k => times[k].getTime()), key = PRAYER_ORDER.map(k => DAY_KEYS[k]);
    const a = [at[5] - DAY_MS, ...at, at[0] + DAY_MS], b = [key[5] - 1440, ...key, key[0] + 1440];
    let i = 0;
    while (i < 6 && now >= a[i + 1]) i++;
    const m = b[i] + (b[i + 1] - b[i]) * Math.max(0, Math.min(1, (now - a[i]) / (a[i + 1] - a[i] || 1)));
    return (m + 1440) % 1440;
};

// minute · wall in the light, wall in the shade, the light · sky above, middle, low · far mountain, light of the night
const KEYS: [number, ...string[]][] = [
    [0, '#3a4268', '#171b33', '#cdd9ff', '#070c22', '#131d42', '#243363', '#26325c'],
    [300, '#3d446c', '#191d37', '#cdd9ff', '#0a1029', '#1a2650', '#35457a', '#2b3863'],
    [352, '#645f8b', '#2f2f56', '#dccff2', '#142150', '#4a5a92', '#c396a5', '#565c8c'],
    [420, '#b795a4', '#735c7c', '#ffcdb4', '#2d3f78', '#a98ba8', '#ffc79a', '#77719a'],
    [480, '#ecd0bb', '#c49d90', '#ffe0bd', '#6d92c0', '#c9c6cc', '#ffe2b8', '#8d8fac'],
    [600, '#efe3d2', '#d3bfa8', '#fff3dc', '#6fa6d4', '#a9cce2', '#e4ecea', '#8ea3bd'],
    [709, '#f2eadd', '#d9cbb7', '#fffaef', '#5f9bd0', '#9cc8e4', '#dcebee', '#8aa3c0'],
    [860, '#eddbc0', '#cbb08e', '#ffeabf', '#6c9dc6', '#b7cbd0', '#f2ddb4', '#8f9bb0'],
    [900, '#eed3b2', '#c9a487', '#ffe0ad', '#6489bb', '#cbb9b4', '#f8cf9a', '#8a89a8'],
    [935, '#ecc0a0', '#b98580', '#ffd093', '#5b6ea8', '#d39a98', '#ffc27e', '#80779c'],
    [970, '#c48f95', '#6f557c', '#ffba8c', '#33407e', '#a96c92', '#ff9f6c', '#655f8e'],
    [1020, '#6a5f8c', '#333257', '#e2c0dc', '#172354', '#4b4782', '#a8688c', '#41447a'],
    [1090, '#414970', '#1b203b', '#cdd9ff', '#0a1029', '#1a2650', '#35457a', '#2b3863'],
    [1440, '#3a4268', '#171b33', '#cdd9ff', '#070c22', '#131d42', '#243363', '#26325c'],
];
const hex = (c: string): Rgb => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) as Rgb;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => v + (b[i] - v) * t) as Rgb;
export const css = (c: Rgb, a = 1): string => a < 1 ? `rgba(${c.map(Math.round).join(',')},${+a.toFixed(3)})` : `rgb(${c.map(Math.round).join(',')})`;
export const keysAt = (m: number): Rgb[] => {
    let i = 0;
    while (KEYS[i + 1][0] < m) i++;
    const t = (m - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]);
    return [1, 2, 3, 4, 5, 6, 7].map(k => mix(hex(KEYS[i][k] as string), hex(KEYS[i + 1][k] as string), t));
};
export const lumOf = (c: Rgb): number => { const [r, g, b] = c.map(v => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return r * 0.2126 + g * 0.7152 + b * 0.0722; };
export const contrast = (a: Rgb, b: Rgb): number => { const x = lumOf(a) + 0.05, y = lumOf(b) + 0.05; return x > y ? x / y : y / x; };

const RAD = Math.PI / 180;
/** Height and direction (0 is south) of a thing at right ascension (hours) and declination, for a place and its sidereal time. */
const place = (ra: number, dec: number, lst: number, lat: number): [number, number] => {
    const H = (lst - ra) * 15 * RAD, d = dec * RAD, l = lat * RAD;
    return [Math.asin(Math.sin(l) * Math.sin(d) + Math.cos(l) * Math.cos(d) * Math.cos(H)) / RAD, Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(l) - Math.tan(d) * Math.cos(l)) / RAD];
};
/** The sun of that one day: it rises on the left of the window at sunrise and sets on the right at Maghrib, in every season. */
const sunAt = (m: number): [number, number] => place(18.83, -22.9, 6.744 + (m / 60 - 1) * 1.00274 + 19.05 / 15, 47.5);

export const INK_DARK: Rgb = [43, 32, 25], INK_LIGHT: Rgb = [245, 239, 233];
export type Mode = 'hour' | 'light' | 'dark';
export interface Look {
    w: Rgb; s: Rgb; mid: Rgb; l: Rgb; gl: Rgb; hi: Rgb; deep: Rgb; sh: Rgb; ink: Rgb; soft: Rgb; muted: Rgb; accent: Rgb; dark: boolean;
    a: Rgb; b: Rgb; c: Rgb; m: Rgb; nl: Rgb; sun: [number, number]; day: boolean; sx: number; dy: number; minute: number;
}
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Steps a colour toward another until the words on it can be read. */
const until = (c: Rgb, to: Rgb, ok: (c: Rgb) => boolean): Rgb => { for (let i = 0; i < 40 && !ok(c); i++) c = mix(c, to, 0.06); return c; };

export const lookAt = (minute: number, mode: Mode = 'hour'): Look => {
    const keys = keysAt(mode === 'light' ? 790 : mode === 'dark' ? 1290 : minute), sky = keysAt(minute);
    let [w, s] = keys;
    const l = keys[2], dark = lumOf(mix(w, s, 0.5)) < 0.235;
    // the words stay readable in the violet minutes: the wall never comes close to the colour of the letters
    if (dark) { w = until(w, [30, 28, 66], c => lumOf(c) <= 0.1); s = until(s, [22, 22, 54], c => lumOf(c) <= 0.07); }
    else { w = until(w, [255, 226, 214], c => lumOf(c) >= 0.44); s = until(s, [255, 226, 214], c => lumOf(c) >= 0.36); }
    const mid = mix(w, s, 0.45), ink = dark ? INK_LIGHT : INK_DARK, sun = sunAt(minute), day = sun[0] > -1;
    const ph = day ? clamp(sun[1] / 60, -1, 1) : ((minute < 709 ? minute + 1440 : minute) - 968) / 917 * 2 - 1;
    return {
        w, s, mid, l, dark, ink, sun, day, minute,
        gl: mix(l, [255, 252, 240], dark ? 0.25 : 0.85), hi: mix(w, l, 0.6), deep: mix(s, dark ? [8, 10, 30] : [74, 46, 34], dark ? 0.5 : 0.38), sh: dark ? [4, 5, 18] : [62, 36, 24],
        soft: until(mix(ink, mid, 0.2), ink, c => contrast(c, dark ? w : s) >= 4.6), muted: until(mix(ink, mid, 0.34), ink, c => contrast(c, dark ? w : s) >= 4.5),
        accent: dark ? until([255, 211, 158], [255, 240, 220], c => contrast(c, w) >= 5) : until([138, 84, 34], ink, c => contrast(c, s) >= 4.6),
        a: sky[3], b: sky[4], c: sky[5], m: sky[6], nl: sky[2], sx: Math.sin(ph * 1.05), dy: 0.55 + 0.45 * Math.cos(ph * 1.3),
    };
};

// ── the night: the real stars of this evening and the real moon ──
const days2000 = (t: number) => t / DAY_MS - 10957.5;
const sidereal = (t: number, lng: number) => (((18.697374558 + 24.06570982441908 * days2000(t) + lng / 15) % 24) + 24) % 24;
/** Where a point of the sky (right ascension and declination in degrees) stands at this minute: height, and how far from the south. */
export const skyPlace = (t: number, city: Pick<City, 'lat' | 'lng'>) => { const lst = sidereal(t, city.lng); return (ra: number, dec: number) => place(ra / 15, dec, lst, city.lat); };
/** The moon at this minute: where it stands, how much of it is lit, and whether it still grows. Good to about half a degree. */
export const moonAt = (t: number, city: Pick<City, 'lat' | 'lng'>): { alt: number; az: number; lit: number; waxing: boolean } => {
    const d = days2000(t), e = 23.44 * RAD, M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.22935 * d) * RAD, g = (357.529 + 0.98560028 * d) * RAD;
    const sun = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g)) * RAD, D = (297.85 + 12.190749 * d) * RAD;
    const lon = (218.316 + 13.176396 * d + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D)) * RAD, lat = 5.128 * Math.sin(F) * RAD;
    const ra = Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon)) / RAD / 15, dec = Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon)) / RAD;
    const [alt, az] = place(ra, dec, sidereal(t, city.lng), city.lat), el = ((((lon - sun) / RAD) % 360) + 360) % 360;
    return { alt, az, lit: (1 - Math.cos(el * RAD)) / 2, waxing: el < 180 };
};
