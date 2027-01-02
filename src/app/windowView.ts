import { css, mix, moonAt, starsAt, type Look, type Rgb } from '../utils/hour';
import type { City } from '../utils/prayer';

/** What one sees through the stone: the sky of this minute, the true stars and the true moon, and Ala-Too in its light.
    The mountain is made from the elevation map and kept as five grey pictures: its shape, the light from the east, from the west and from the sky, and the haze.
    Only numbers come in here, so it is safe to hand over as markup. `hz` is the foot of the mountain. */
const IMG = 0.3684, SUMMIT = 0.605, FOOT = 0.84;
const ease = (t: number) => t * t * (3 - 2 * t);
/** A fade without an edge: ten steps along a soft curve, from nothing at `a` to the colour at `b` (in percent). */
export const fade = (c: Rgb, a: number, b: number): string => `linear-gradient(${Array.from({ length: 11 }, (_, i) => `${css(c, ease(i / 10) * 0.999)} ${(a + (b - a) * i / 10).toFixed(1)}%`).join(',')})`;

export interface View { w: number; h: number; hz: number; mx: number; iw: number; sy?: number; sunTop: number; wide?: boolean; stars?: number; id: string }
export const windowView = (c: Look, t: number, city: City, v: View): string => {
    const { w, h, hz, id } = v, q = w / 120, X = (az: number) => w / 2 + az * q, f = (n: number) => n.toFixed(1);
    const [alt, az] = c.sun, gx = X(az), gy = hz - (alt > 0 ? (alt / 19.6) ** 0.36 : alt / 14) * (hz - v.sunTop), sr = Math.min(20, Math.max(11, w * 0.018));
    const night = Math.max(0, Math.min(1, (-alt - 4) / 9)), low = Math.max(0, 1 - Math.abs(alt - 1) / 11), red = Math.max(0, Math.min(1, 1 - alt / 9));
    let stars = '';
    if (night > 0) for (const s of starsAt(t, city)) {
        const x = X(s.az), y = hz - s.alt * hz / 62;
        if (x < 0 || x > w || y < -4) continue;
        const r = Math.max(0.45, (4.8 - s.mag) * 0.4) * (v.stars ?? 1), o = Math.min(1, (6.3 - s.mag) / 2.7) * Math.min(1, s.alt / 12);
        stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${r.toFixed(2)}" fill="${s.warm ? '#ffd9b0' : s.mag < 1.5 ? '#eef4ff' : '#dbe6ff'}" opacity="${o.toFixed(2)}"/>`;
        if (s.mag < 1.6) stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 3.4)}" fill="${s.warm ? '#ffcf9c' : '#bcd0ff'}" opacity=".14"/>`;
    }
    const mo = moonAt(t, city), up = mo.alt > 1 && Math.abs(mo.az) < 60 && mo.lit > 0.015, mo1 = (Math.min(1, mo.alt / 7) * (1 - Math.max(0, Math.min(1, (alt + 2) / 5)))), mr = sr * 1.05;
    const k = Math.cos(Math.acos(1 - 2 * mo.lit)), lit = `M0 ${f(-mr)}A${f(mr)} ${f(mr)} 0 0 ${mo.waxing ? 1 : 0} 0 ${f(mr)}A${f(mr * Math.abs(k))} ${f(mr)} 0 0 ${(k > 0) === mo.waxing ? 0 : 1} 0 ${f(-mr)}Z`;
    const ih = v.iw * IMG * (v.sy ?? 1), ix = w * v.mx - v.iw * SUMMIT, iy = hz - ih * FOOT;
    const layer = (name: string, bg: string, o: number) => o < 0.01 ? '' : `<i class="wv-l is-${name}" style="left:${f(ix)}px;top:${f(iy)}px;width:${f(v.iw)}px;height:${f(ih)}px;background:${bg};opacity:${o.toFixed(2)}"></i>`;
    const east = Math.max(0, Math.min(1, 0.5 - az / 70)), power = Math.max(0, Math.min(1, (alt + 6) / 6)), warm = css(mix([255, 250, 240], mix(c.nl, [255, 142, 104], 0.55), red));
    const sky = css(mix(mix(c.b, c.a, 0.68), [255, 255, 255], c.day ? 0.3 : 0.1)), base = css(mix(mix(c.a, c.m, 0.5), [16, 18, 40], c.day ? 0.34 : 0.5));
    const pc = (y: number) => y / h * 100;
    return `<div class="wv-sky" style="background:linear-gradient(${css(c.a)},${css(c.b)} ${f(pc(hz * 0.56))}%,${css(c.c)} ${f(pc(hz * 0.96))}%)"></div>`
        + `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="${id}u" gradientUnits="userSpaceOnUse" cx="${f(gx)}" cy="${f(hz)}" r="${f(Math.min(w * 0.72, 900))}" gradientTransform="translate(0 ${f(hz * 0.45)}) scale(1 .55)"><stop stop-color="${css(mix(c.c, [255, 214, 150], 0.5))}" stop-opacity="${(0.9 * low).toFixed(2)}"/><stop offset="1" stop-color="${css(c.c)}" stop-opacity="0"/></radialGradient>`
        + `<radialGradient id="${id}v"><stop stop-color="#fffdf2"/><stop offset=".1" stop-color="#fff6d8" stop-opacity=".95"/><stop offset=".22" stop-color="${css(mix([255, 240, 200], [255, 190, 120], red))}" stop-opacity=".5"/><stop offset=".5" stop-color="${css(mix([255, 236, 196], [255, 160, 110], red))}" stop-opacity=".16"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>`
        + `<radialGradient id="${id}m"><stop stop-color="#dbe5ff" stop-opacity=".42"/><stop offset=".3" stop-color="#cfdcff" stop-opacity=".16"/><stop offset="1" stop-color="#cfdcff" stop-opacity="0"/></radialGradient></defs>`
        + `<rect width="${w}" height="${h}" fill="url(#${id}u)"/><g opacity="${night.toFixed(2)}">${stars}</g>`
        + (up && mo1 > 0.02 ? `<g transform="translate(${f(X(mo.az))} ${f(hz - (mo.alt / 66) ** 0.7 * (hz - v.sunTop * 0.6))}) rotate(${mo.waxing ? -32 : 32})" opacity="${mo1.toFixed(2)}"><circle r="${f(mr * 6)}" fill="url(#${id}m)"/><circle r="${f(mr)}" fill="#dfe8ff" opacity=".13"/><path d="${lit}" fill="#fdfcf4"/></g>` : '')
        + (alt > -2.5 ? `<circle cx="${f(gx)}" cy="${f(gy)}" r="${f(sr * 8.5)}" fill="url(#${id}v)"/><circle cx="${f(gx)}" cy="${f(gy)}" r="${f(sr)}" fill="${css(mix([255, 254, 246], [255, 232, 190], red))}"/>` : '') + '</svg>'
        + layer('shape', base, 1) + layer('sky', sky, c.day ? 0.72 : 0.5) + layer('east', warm, power * east) + layer('west', warm, power * (1 - east))
        + (c.day ? '' : layer(up && mo.az > 0 ? 'west' : 'east', css(c.nl), 0.2 + (up ? 0.3 * mo.lit : 0))) + layer('haze', css(c.c), c.day ? 0.34 : 0.3);
};
