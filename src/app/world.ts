import { css, mix, moonAt, skyPlace, type Look, type Rgb } from '../utils/hour';
import type { City } from '../utils/prayer';
import shape from '../assets/wall/shape.webp';
import sky from '../assets/wall/sky.webp';
import east from '../assets/wall/east.webp';
import west from '../assets/wall/west.webp';
import haze from '../assets/wall/haze.webp';
import wideSky from '../assets/wall/wide-sky.webp';
import wideEast from '../assets/wall/wide-east.webp';
import wideWest from '../assets/wall/wide-west.webp';
import { SEVEN_SISTERS, SIGNS } from './starNames';

/** Ala-Too over a still lake, painted on one canvas: the sky of this minute, the true stars, the true moon, the mountain in its light, and all of it once more in the water.
    The mountain is made from the elevation map and kept as five grey pictures: its shape, the light from the east, from the west and from the sky, and the haze.
    The stars are the catalogue of Hipparcos to magnitude five (d3-celestial, BSD), in the colour each of them has. */

export interface Scene {
    w: number; h: number; /** the shore */ hz: number; /** where the summit stands, as a part of the width */ mx: number; /** width of the mountain picture, and how far it is pressed */ iw: number; sy: number;
    sunTop: number; look: Look; t: number; city: City; /** the page is of the night while it is day outside, or the other way round */ apart: boolean;
    /** words in the sky: no name of a constellation is written there */ keep: [number, number, number, number];
}
const IMG = 0.3684, SUMMIT = 0.605, FOOT = 0.84, TAU = Math.PI * 2;
type Catalogue = { s: number[]; l: Record<string, number[][][]> };
let catalogue: Catalogue | null = null;
const pictures = new Map<string, HTMLImageElement>();
const picture = (src: string, ready: () => void) => {
    let i = pictures.get(src);
    if (!i) { i = new Image(); i.decoding = 'async'; i.src = src; pictures.set(src, i); }
    if (!i.complete) i.addEventListener('load', ready, { once: true });
    return i.complete && i.naturalWidth ? i : null;
};
const sheet = (w: number, h: number, k: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d')!; x.scale(k, k); return x; };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** The colour of a star from its B-V: blue, white, yellow, orange. */
const tint = (bv: number): Rgb => bv < 0 ? [176, 200, 255] : bv < 0.4 ? [222, 232, 255] : bv < 0.8 ? [255, 250, 236] : bv < 1.3 ? [255, 226, 184] : [255, 196, 140];

interface Dot { x: number; y: number; r: number; c: string; o: number; f: number; p: number; big: boolean; col: Rgb }
interface Figure { name: string; lines: Array<Array<[number, number]>>; at: [number, number]; cloud?: [number, number] }
interface Meteor { x: number; y: number; a: number; len: number; way: number; born: number; life: number; w: number; c: Rgb }

export class World {
    private c: CanvasRenderingContext2D; private k = 1; private s: Scene | null = null;
    private back: CanvasRenderingContext2D | null = null; private land: CanvasRenderingContext2D | null = null; private whole: CanvasRenderingContext2D | null = null;
    private dots: Dot[] = []; private figures: Figure[] = []; private night = 0; private body: { x: number; y: number; c: Rgb; power: number } | null = null;
    private meteors: Meteor[] = []; private nextMeteor = 0; private glow = new Map<string, HTMLCanvasElement>();
    onReady: () => void = () => undefined;

    private el: HTMLCanvasElement;

    constructor(el: HTMLCanvasElement) { this.el = el; this.c = el.getContext('2d')!; }

    set(s: Scene) {
        const was = this.s, k = Math.min(s.w > 900 ? 1.5 : 2, window.devicePixelRatio || 1);
        this.s = s;
        if (!was || was.w !== s.w || was.h !== s.h || was.hz !== s.hz || this.k !== k || !this.back) {
            this.k = k; this.el.width = Math.round(s.w * k); this.el.height = Math.round(s.h * k);
            this.back = sheet(s.w, s.hz, k); this.land = sheet(s.w, s.hz, k); this.whole = sheet(s.w, s.hz, k);
        }
        this.paintSky(); this.paintLand(); this.placeStars();
    }

    private X(az: number) { return this.s!.w / 2 + az * this.s!.w / 120; }

    private paintSky() {
        const { w, hz, look: c, sunTop, t, city } = this.s!, x = this.back!, [alt, az] = c.sun;
        const low = Math.max(0, 1 - Math.abs(alt - 1) / 11), red = clamp(1 - alt / 9);
        this.night = clamp((-alt - 4) / 9);
        const g = x.createLinearGradient(0, 0, 0, hz);
        g.addColorStop(0, css(c.a)); g.addColorStop(0.58, css(c.b)); g.addColorStop(1, css(c.c));
        x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, w, hz);
        const gx = this.X(az), gy = hz - (alt > 0 ? (alt / 19.6) ** 0.36 : alt / 14) * (hz - sunTop), sr = Math.min(20, Math.max(11, w * 0.018));
        if (low > 0.01) {
            const r = Math.min(w * 0.72, 900);
            x.save(); x.translate(gx, hz); x.scale(1, 0.55);
            const u = x.createRadialGradient(0, 0, 0, 0, 0, r); u.addColorStop(0, css(mix(c.c, [255, 214, 150], 0.5), 0.9 * low)); u.addColorStop(1, css(c.c, 0));
            x.fillStyle = u; x.fillRect(-w * 2, -hz * 2, w * 4, hz * 2); x.restore();
        }
        if (this.night > 0) this.paintMilkyWay(x);
        this.body = null;
        const mo = moonAt(t, city), up = mo.alt > 1 && Math.abs(mo.az) < 60 && mo.lit > 0.015, seen = Math.min(1, mo.alt / 7) * (1 - clamp((alt + 2) / 5));
        if (up && seen > 0.02) {
            const mx = this.X(mo.az), my = hz - (mo.alt / 66) ** 0.7 * (hz - sunTop * 0.6), r = sr * 1.05, k = 1 - 2 * mo.lit;
            x.save(); x.globalAlpha = seen; x.translate(mx, my);
            const h = x.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 7); h.addColorStop(0, `rgba(219,229,255,${0.16 + 0.2 * mo.lit})`); h.addColorStop(0.3, 'rgba(207,220,255,.1)'); h.addColorStop(1, 'rgba(207,220,255,0)');
            x.fillStyle = h; x.fillRect(-r * 7, -r * 7, r * 14, r * 14);
            x.rotate((mo.waxing ? -32 : 32) * Math.PI / 180);
            x.fillStyle = 'rgba(223,232,255,.13)'; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
            x.beginPath(); x.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, !mo.waxing); x.ellipse(0, 0, r * Math.abs(k), r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === mo.waxing); x.fillStyle = '#fdfcf4'; x.fill();
            x.restore();
            if (this.night > 0.2) this.body = { x: mx, y: my, c: [232, 238, 255], power: seen * (0.35 + 0.65 * mo.lit) };
        }
        if (alt > -2.5) {
            const v = x.createRadialGradient(gx, gy, 0, gx, gy, sr * 8.5);
            v.addColorStop(0, '#fffdf2'); v.addColorStop(0.1, 'rgba(255,246,216,.95)'); v.addColorStop(0.22, css(mix([255, 240, 200], [255, 190, 120], red), 0.5)); v.addColorStop(0.5, css(mix([255, 236, 196], [255, 160, 110], red), 0.16)); v.addColorStop(1, 'rgba(255,217,160,0)');
            x.fillStyle = v; x.fillRect(gx - sr * 9, gy - sr * 9, sr * 18, sr * 18);
            x.fillStyle = css(mix([255, 254, 246], [255, 232, 190], red)); x.beginPath(); x.arc(gx, gy, sr, 0, TAU); x.fill();
            this.body = { x: gx, y: gy, c: mix([255, 250, 232], [255, 206, 148], red), power: clamp((alt + 2.5) / 4) };
        }
    }

    /** The Milky Way where it really lies: soft clouds and dust along the plane of the galaxy. */
    private paintMilkyWay(x: CanvasRenderingContext2D) {
        const { w, hz, t, city } = this.s!, at = skyPlace(t, city), R = Math.PI / 180, dp = 27.128 * R;
        const puff = this.sprite([186, 200, 255]), warm = this.sprite([255, 226, 206]);
        x.save(); x.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 900; i++) {
            const l = rnd(i) * 360, core = Math.max(0, Math.cos((l - 5) * R)), b = (rnd(i + 2e3) + rnd(i + 4e3) + rnd(i + 6e3) - 1.5) * (i % 3 ? 13 : 20), q = (122.932 - l) * R, br = b * R;
            const dec = Math.asin(Math.sin(br) * Math.sin(dp) + Math.cos(br) * Math.cos(dp) * Math.cos(q));
            const ra = 192.859 + Math.atan2(Math.cos(br) * Math.sin(q), Math.sin(br) * Math.cos(dp) - Math.cos(br) * Math.sin(dp) * Math.cos(q)) / R;
            const [alt, az] = at(((ra % 360) + 360) % 360, dec / R);
            if (alt < 3) continue;
            const px = this.X(az), py = hz - alt * hz / 62;
            if (px < -80 || px > w + 80 || py < -80) continue;
            const o = this.night * Math.min(1, alt / 16);
            if (i % 3 === 0) { const r = (26 + rnd(i + 9) * 62) * Math.max(0.8, w / 1100); x.globalAlpha = o * (0.045 + 0.07 * core) * (rnd(i + 11) > 0.24 ? 1 : 0); x.drawImage(core > 0.6 ? warm : puff, px - r, py - r, r * 2, r * 2); }
            else { x.globalAlpha = o * (0.22 + rnd(i + 13) * 0.4); x.fillStyle = '#dfe8ff'; const r = 0.5 + rnd(i + 15) * 0.5; x.fillRect(px, py, r, r); }
        }
        x.restore();
    }

    private sprite(c: Rgb) {
        const key = c.join(), had = this.glow.get(key);
        if (had) return had;
        const x = sheet(64, 64, 1), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, css(c, 1)); g.addColorStop(0.18, css(c, 0.5)); g.addColorStop(0.45, css(c, 0.13)); g.addColorStop(1, css(c, 0));
        x.fillStyle = g; x.fillRect(0, 0, 64, 64); this.glow.set(key, x.canvas);
        return x.canvas;
    }

    private paintLand() {
        const { w, hz, look: c, mx, iw, sy, t, city } = this.s!, x = this.land!, [alt, az] = c.sun, again = () => { if (this.s) { this.paintLand(); this.onReady(); } };
        const big = iw > 1250, ih = iw * IMG * sy, ix = w * mx - iw * SUMMIT, iy = hz - ih * FOOT, mo = moonAt(t, city), up = mo.alt > 1 && Math.abs(mo.az) < 60 && mo.lit > 0.015;
        const e = clamp(0.5 - az / 70), power = clamp((alt + 6) / 6), red = clamp(1 - alt / 9), warm = mix([255, 250, 240], mix(c.nl, [255, 142, 104], 0.55), red);
        const layers: Array<[string, Rgb, number]> = [
            [shape, mix(mix(c.a, c.m, 0.5), [16, 18, 40], c.day ? 0.34 : 0.5), 1], [big ? wideSky : sky, mix(mix(c.b, c.a, 0.68), [255, 255, 255], c.day ? 0.3 : 0.1), c.day ? 0.72 : 0.5],
            [big ? wideEast : east, warm, power * e], [big ? wideWest : west, warm, power * (1 - e)],
            [up && mo.az > 0 ? (big ? wideWest : west) : big ? wideEast : east, c.nl, c.day ? 0 : 0.24 + (up ? 0.34 * mo.lit : 0)], [haze, c.c, c.day ? 0.34 : 0.3]];
        x.clearRect(0, 0, w, hz);
        const ink = sheet(w, hz, this.k);
        for (const [src, col, o] of layers) {
            if (o < 0.01) continue;
            const im = picture(src, again);
            if (!im) continue;
            ink.globalCompositeOperation = 'source-over'; ink.clearRect(0, 0, w, hz); ink.drawImage(im, ix, iy, iw, ih);
            ink.globalCompositeOperation = 'source-in'; ink.fillStyle = css(col); ink.fillRect(0, 0, w, hz);
            x.globalAlpha = o; x.drawImage(ink.canvas, 0, 0, w, hz);
        }
        // the mist that lies on the water
        const m = x.createLinearGradient(0, hz - Math.min(110, ih * 0.5), 0, hz);
        m.addColorStop(0, css(c.c, 0)); m.addColorStop(0.7, css(c.c, 0.34)); m.addColorStop(1, css(mix(c.c, c.hi, 0.2), 0.6));
        x.globalAlpha = 1; x.fillStyle = m; x.fillRect(0, 0, w, hz);
    }

    private placeStars() {
        this.dots = []; this.figures = [];
        if (!this.night) return;
        if (!catalogue) { import('../utils/stars.json').then(m => { catalogue = m.default as Catalogue; if (this.s) { this.placeStars(); this.onReady(); } }).catch(() => undefined); return; }
        const { w, hz, t, city, keep } = this.s!, at = skyPlace(t, city), size = clamp(w / 1100, 0.86, 1.25), { s, l } = catalogue;
        const on = (ra: number, dec: number): [number, number, number] => { const [alt, az] = at(ra, dec); return [this.X(az), hz - alt * hz / 62, alt]; };
        for (let i = 0; i < s.length; i += 4) {
            const [x, y, alt] = on(s[i] / 10, s[i + 1] / 10);
            if (alt < 2 || x < 0 || x > w || y < -6) continue;
            const mag = s[i + 2] / 10 - 1.5, col = tint(s[i + 3] / 10);
            const word = x > keep[0] && x < keep[2] && y > keep[1] && y < keep[3] ? 0.3 : 1; // the words stay clear
            this.dots.push({ x, y, r: Math.max(0.66, (5.2 - mag) * 0.42) * size, c: css(col), col, o: clamp((7.5 - mag) / 3.3) * clamp(alt / 9) * word, f: 0.5 + rnd(i) * 1.6, p: rnd(i + 5) * TAU, big: mag < 1.7 && word === 1 });
        }
        // Үркөр, the seven sisters, are a small cloud and not a figure
        const u = on(56.87, 24.1);
        if (u[2] > 9 && u[0] > 30 && u[0] < w - 30 && u[1] > 10 && !(u[0] > keep[0] - 40 && u[0] < keep[2] + 40 && u[1] + 26 > keep[1] && u[1] < keep[3])) this.figures.push({ name: SEVEN_SISTERS(), lines: [], at: [u[0], u[1] + 26], cloud: [u[0], u[1]] });
        // the faint ones are painted into the sky once; only the brighter ones are alive
        const x = this.back!;
        for (const d of this.dots) if (d.r < 1.02) { x.globalAlpha = this.night * d.o * 0.92; x.fillStyle = d.c; x.fillRect(d.x - d.r, d.y - d.r, d.r * 2, d.r * 2); }
        x.globalAlpha = 1; this.dots = this.dots.filter(d => d.r >= 1.02);
        for (const [id, lines] of Object.entries(l)) {
            if (!SIGNS[id]) continue;
            const ps = lines.map(line => line.map(([ra, dec]) => on(ra / 10, dec / 10))), all = ps.flat(), inside = all.filter(p => p[2] > 9 && p[0] > 8 && p[0] < w - 8 && p[1] > 10).length;
            if (inside < all.length * 0.85 || all.some((p, i) => i && Math.abs(p[0] - all[i - 1][0]) > w * 0.6)) continue;
            const cx = all.reduce((a, p) => a + p[0], 0) / all.length, by = Math.max(...all.map(p => p[1])) + 20, hit = all.filter(([x, y]) => x > keep[0] && x < keep[2] && y > keep[1] && y < keep[3]).length;
            if (hit > all.length * 0.34 || (cx > keep[0] - 30 && cx < keep[2] + 30 && by > keep[1] - 10 && by < keep[3] + 10)) continue;
            this.figures.push({ name: SIGNS[id](), lines: ps.map(line => line.map(([x, y]) => [x, y])), at: [cx, by] });
        }
    }

    private drawNight(x: CanvasRenderingContext2D, ms: number, still: boolean) {
        const { w, hz } = this.s!, n = this.night, s = ms / 1000;
        for (const d of this.dots) {
            // a star near the ground flickers more, as it does outside
            const low = clamp(d.y / hz), tw = still ? 1 : 1 - (0.1 + 0.32 * low) * (0.5 + 0.5 * Math.sin(s * d.f * 2.1 + d.p) * Math.sin(s * d.f * 0.77 + d.p * 2));
            x.globalAlpha = n * d.o * tw;
            if (d.big) {
                const r = d.r * 4.6; x.drawImage(this.sprite(d.col), d.x - r, d.y - r, r * 2, r * 2);
                x.globalAlpha = n * d.o * tw * 0.5; x.strokeStyle = d.c; x.lineWidth = 0.6; const q = d.r * (3 + 1.4 * tw); x.beginPath(); x.moveTo(d.x - q, d.y); x.lineTo(d.x + q, d.y); x.moveTo(d.x, d.y - q); x.lineTo(d.x, d.y + q); x.stroke(); x.globalAlpha = n * d.o;
            }
            x.fillStyle = d.c;
            x.beginPath(); x.arc(d.x, d.y, d.r, 0, TAU); x.fill();
        }
        if (this.figures.length) {
            const SHOW = 13, turn = Math.floor(s / SHOW), q = still ? 0.5 : (s % SHOW) / SHOW, f = this.figures[turn % this.figures.length];
            const a = n * clamp(q / 0.1) * clamp((0.92 - q) / 0.16), drawn = still ? 1 : clamp(q / 0.3);
            if (a > 0.01) {
                x.lineWidth = 0.9; x.strokeStyle = '#cfdcff'; x.fillStyle = '#eaf0ff'; x.globalAlpha = a * 0.42;
                const total = f.lines.reduce((t, l) => t + l.length - 1, 0); let left = drawn * total;
                x.beginPath();
                for (const line of f.lines) for (let i = 1; i < line.length && left > 0; i++, left--) { const [x0, y0] = line[i - 1], [x1, y1] = line[i], k = Math.min(1, left), L = Math.hypot(x1 - x0, y1 - y0) || 1, g = Math.min(0.3, 5 / L); if (k > g) { x.moveTo(x0 + (x1 - x0) * g, y0 + (y1 - y0) * g); x.lineTo(x0 + (x1 - x0) * Math.min(k, 1 - g), y0 + (y1 - y0) * Math.min(k, 1 - g)); } }
                x.stroke();
                if (f.cloud) { const r = 15 + 3 * Math.sin(s * 1.4); x.globalAlpha = a * 0.5; x.drawImage(this.sprite([196, 214, 255]), f.cloud[0] - r, f.cloud[1] - r, r * 2, r * 2); }
                x.globalAlpha = a * 0.75 * clamp((drawn - 0.5) * 2); x.font = `500 ${w > 767 ? 15 : 13}px "Ysabeau App", sans-serif`; x.textAlign = 'center'; x.fillText(f.name, f.at[0], f.at[1]);
            }
        }
        if (still || n < 0.5) return;
        if (!this.nextMeteor) this.nextMeteor = s + 2.5 + Math.random() * 4;
        if (s > this.nextMeteor) {
            const kind = Math.random(), slow = kind > 0.93, bright = kind > 0.74, left = Math.random() < 0.5;
            this.meteors.push({ x: w * (left ? 0.05 + Math.random() * 0.5 : 0.45 + Math.random() * 0.5), y: hz * (0.02 + Math.random() * 0.34), a: (left ? 0.22 + Math.random() * 0.5 : Math.PI - 0.22 - Math.random() * 0.5), len: slow ? 240 : bright ? 170 : 90, way: slow ? w * 0.5 : bright ? 330 : 190, born: s, life: slow ? 2.5 : bright ? 1.15 : 0.6, w: slow ? 1.5 : bright ? 1.8 : 1, c: slow ? [255, 222, 168] : Math.random() > 0.8 ? [196, 255, 218] : [240, 245, 255] });
            // now and then two or three fly together
            this.nextMeteor = s + (Math.random() < 0.16 ? 0.5 : 5 + Math.random() * 11);
        }
        this.meteors = this.meteors.filter(m => s - m.born < m.life);
        for (const m of this.meteors) {
            const q = (s - m.born) / m.life, head = m.way * (1 - (1 - q) ** 1.6), hx = m.x + Math.cos(m.a) * head, hy = m.y + Math.sin(m.a) * head, tail = Math.min(head, m.len), tx = hx - Math.cos(m.a) * tail, ty = hy - Math.sin(m.a) * tail;
            const g = x.createLinearGradient(tx, ty, hx, hy); g.addColorStop(0, css(m.c, 0)); g.addColorStop(1, css(m.c, 1));
            x.globalAlpha = n * Math.sin(Math.min(1, q * 1.15) * Math.PI) ** 0.6; x.strokeStyle = g; x.lineWidth = m.w; x.lineCap = 'round'; x.beginPath(); x.moveTo(tx, ty); x.lineTo(hx, hy); x.stroke();
            const r = m.w * 4; x.drawImage(this.sprite(m.c), hx - r, hy - r, r * 2, r * 2);
        }
    }

    draw(ms: number, still = false) {
        const s = this.s;
        if (!s || !this.back || !this.land || !this.whole) return;
        const { w, h, hz, look: c, apart } = s, k = this.k, x = this.whole, out = this.c, t = still ? 4200 : ms;
        x.globalAlpha = 1; x.drawImage(this.back.canvas, 0, 0, w, hz);
        if (this.night > 0) { this.drawNight(x, ms, still); x.globalAlpha = 1; }
        x.drawImage(this.land.canvas, 0, 0, w, hz);
        if (apart) { x.fillStyle = c.dark ? 'rgba(14,16,44,.2)' : 'rgba(255,240,222,.12)'; x.fillRect(0, 0, w, hz); }
        out.setTransform(k, 0, 0, k, 0, 0); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
        out.drawImage(x.canvas, 0, 0, w, hz);
        // the lake: the same picture from the shore upward, strip by strip, and the strips sway
        const deep = h - hz;
        if (deep < 2) return;
        const back = Math.min(1.35, hz * 0.86 / deep);
        for (let y = 0; y < deep;) {
            const q = y / deep, st = (w > 900 ? 2.5 : 1.8) + q * 3, amp = (0.35 + q * 5.2) * (0.55 + 0.45 * Math.sin(y * 0.09 - t * 0.0006));
            const dx = amp * Math.sin(y * (0.62 - q * 0.3) + t * 0.0013 + Math.sin(y * 0.05 + t * 0.0004) * 2), from = Math.max(0, hz - (y + st) * back);
            out.drawImage(x.canvas, 0, from * k, w * k, Math.max(1, st * back * k), dx - 7, hz + y, w + 14, st + 0.6);
            y += st;
        }
        // the water takes the colour of the paper, so that what is written on it can be read
        const wash = out.createLinearGradient(0, hz, 0, h), to = c.mid, soft = mix(c.c, c.mid, 0.5);
        wash.addColorStop(0, css(soft, apart ? 0.3 : 0.16)); wash.addColorStop(0.2, css(mix(soft, to, 0.6), apart ? 0.66 : 0.46)); wash.addColorStop(0.42, css(to, 0.78)); wash.addColorStop(1, css(to, 0.92));
        out.fillStyle = wash; out.fillRect(0, hz, w, deep);
        const shore = out.createLinearGradient(0, hz - 1, 0, hz + 5); shore.addColorStop(0, css(c.hi, 0)); shore.addColorStop(0.3, css(c.hi, 0.13)); shore.addColorStop(1, css(c.hi, 0));
        out.fillStyle = shore; out.fillRect(0, hz - 1, w, 6);
        if (this.body) this.drawPath(out, t, deep);
    }

    /** The light of the sun or the moon on the water. */
    private drawPath(x: CanvasRenderingContext2D, t: number, deep: number) {
        const { hz, apart } = this.s!, b = this.body!;
        x.fillStyle = css(b.c);
        for (let i = 0; i < 74; i++) {
            const q = rnd(i + 40) ** 1.25, y = hz + 3 + q * deep * 0.82, wide = 5 + q * 46, glint = Math.sin(t * 0.001 * (0.7 + rnd(i + 90) * 1.5) + rnd(i) * TAU);
            if (glint < 0) continue;
            const len = (5 + rnd(i + 7) * 26) * (0.4 + q * 1.3);
            x.globalAlpha = glint * b.power * (1 - q * 0.8) * (apart ? 0.3 : 0.5);
            x.beginPath(); x.ellipse(b.x + (rnd(i + 3) - 0.5) * wide * 2, y, len / 2, 0.55 + q * 0.7, 0, 0, TAU); x.fill();
        }
        x.globalAlpha = 1;
    }
}
