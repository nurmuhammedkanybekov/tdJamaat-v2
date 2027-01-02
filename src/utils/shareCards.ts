import paperUrl from '../assets/wall/paper.webp';
import type { DataFile } from '../types';
import type { Insights, MemberSeries, SeasonSummary } from './insights';
import { METRICS, ROLE_LABEL, movement, weekOf } from './insights';
import type { Award } from './badges';
import { HORN_PATHS } from './ornament';
import { placeSuffix, t } from '../i18n';
import { cardName, metricLabel, metricName } from './metrics';
import { totalsFor } from './community';

export type CardTheme = 'dark' | 'light';
export const CARD_W = 1080, CARD_H = 1350;

const PALETTES = {
    dark: { wall: ['#3d4470', '#2a2f52', '#1b203b'], niche: ['rgba(3,4,20,.46)', 'rgba(3,4,20,.16)'], shade: 'rgba(2,3,16,.8)', edge: 'rgba(214,222,255,.3)', bg: '#2a2f52', gold: '#ffcf97', goldDim: '#c6a98e', ink: '#f6f3f0', muted: '#b9b9cf', line: 'rgba(226,232,255,.2)', dots: 'rgba(226,232,255,.3)' },
    light: { wall: ['#efe3cd', '#e1d0b4', '#c9b393'], niche: ['rgba(96,70,40,.2)', 'rgba(96,70,40,.05)'], shade: 'rgba(84,58,30,.5)', edge: 'rgba(255,255,255,.8)', bg: '#e1d0b4', gold: '#6d441f', goldDim: '#7d5b38', ink: '#2c211c', muted: '#5f5145', line: 'rgba(44,33,28,.2)', dots: 'rgba(44,33,28,.3)' }
};
type Palette = typeof PALETTES.dark;

const DISPLAY = '"Ysabeau App", "Gill Sans", sans-serif';
const TEXT = DISPLAY;
const ROMAN = ['I', 'II', 'III'];
const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

let paper: HTMLImageElement | null = null;
const loadPaper = () => new Promise<void>(ready => { if (paper) return ready(); const i = new Image(); i.onload = () => { paper = i; ready(); }; i.onerror = () => ready(); i.src = paperUrl; });

const loadFonts = () => Promise.all([
    loadPaper(),
    document.fonts.load(`500 80px "Ysabeau App"`, `0123456789.tdJamaat${t('Үйлөр Аптанын жылдызы')}`)
]).catch(() => undefined);

const fit = (ctx: CanvasRenderingContext2D, text: string, max: number) => {
    if (ctx.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
};

const spaced = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: 'left' | 'center' = 'left') => {
    const chars = [...text];
    const width = chars.reduce((w, c) => w + ctx.measureText(c).width + spacing, -spacing);
    let cx = align === 'center' ? x - width / 2 : x;
    ctx.textAlign = 'left';
    chars.forEach(c => { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + spacing; });
};

const drawMark = (ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, p: Palette) => {
    const s = size / 120;
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2); ctx.scale(s, s);
    ctx.strokeStyle = p.gold; ctx.lineWidth = 3.4;
    const crescent = new Path2D();
    crescent.arc(59, 30, 12.5, 0, Math.PI * 2);
    crescent.moveTo(64.5 + 10.2, 26.5);
    crescent.arc(64.5, 26.5, 10.2, 0, Math.PI * 2, true);
    ctx.fillStyle = p.gold; ctx.fill(crescent, 'evenodd');
    ctx.translate(17, 25); ctx.scale(0.86, 0.86);
    ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [HORN_PATHS[0], HORN_PATHS[1], 'M50 64 L50 88'].forEach(d => ctx.stroke(new Path2D(d)));
    ctx.restore();
};

/** The same paper as in the app, with one place pressed into it. */
const frame = (ctx: CanvasRenderingContext2D, p: Palette) => {
    const wall = ctx.createRadialGradient(CARD_W / 2, CARD_H * 0.14, 0, CARD_W / 2, CARD_H * 0.14, CARD_H);
    p.wall.forEach((c, i) => wall.addColorStop([0, 0.52, 1][i], c));
    ctx.fillStyle = wall; ctx.fillRect(0, 0, CARD_W, CARD_H);
    if (paper) {
        ctx.save(); ctx.globalCompositeOperation = 'hard-light'; ctx.globalAlpha = 0.24;
        for (let y = 0; y < CARD_H; y += 576) for (let x = 0; x < CARD_W; x += 576) ctx.drawImage(paper, x, y, 576, 576);
        ctx.restore();
    }
    const box = new Path2D(), out = new Path2D();
    box.roundRect(50, 50, CARD_W - 100, CARD_H - 100, 56);
    const fill = ctx.createLinearGradient(0, 50, 0, CARD_H - 50);
    fill.addColorStop(0, p.niche[0]); fill.addColorStop(1, p.niche[1]);
    ctx.fillStyle = fill; ctx.fill(box);
    ctx.save(); ctx.clip(box);
    out.rect(-200, -200, CARD_W + 400, CARD_H + 400); out.addPath(box);
    ctx.shadowColor = p.shade; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12; ctx.shadowOffsetX = 5; ctx.fillStyle = '#000'; ctx.fill(out, 'evenodd');
    ctx.restore();
    const lip = ctx.createLinearGradient(0, CARD_H * 0.6, 0, CARD_H - 50);
    lip.addColorStop(0, 'rgba(255,255,255,0)'); lip.addColorStop(1, p.edge);
    ctx.strokeStyle = lip; ctx.lineWidth = 2; ctx.stroke(box);
};

const header = (ctx: CanvasRenderingContext2D, p: Palette) => {
    drawMark(ctx, CARD_W / 2 - 92, 120, 58, p);
    ctx.fillStyle = p.gold; ctx.font = `500 38px ${DISPLAY}`; ctx.textAlign = 'left';
    ctx.fillText('tdJamaat', CARD_W / 2 - 52, 133);
    ctx.strokeStyle = p.goldDim; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(250, 196); ctx.lineTo(CARD_W - 250, 196); ctx.stroke();
};

const footer = (ctx: CanvasRenderingContext2D, p: Palette) => {
    ctx.fillStyle = p.muted; ctx.font = `500 18px ${TEXT}`;
    spaced(ctx, (window.location.host || 'tdjamaat.vercel.app').toUpperCase(), CARD_W / 2, CARD_H - 76, 5, 'center');
    ctx.textAlign = 'left';
};

const leaderRow = (ctx: CanvasRenderingContext2D, p: Palette, y: number, left: { num?: string; text: string; gold?: boolean }, right: string, rightGold = false) => {
    ctx.textAlign = 'left';
    let x = 150;
    if (left.num !== undefined) {
        ctx.fillStyle = p.goldDim; ctx.font = `500 18px ${TEXT}`;
        ctx.fillText(left.num, 150, y); x = 196;
    }
    ctx.fillStyle = left.gold ? p.gold : p.ink; ctx.font = `500 32px ${DISPLAY}`;
    const name = fit(ctx, left.text, 470);
    ctx.fillText(name, x, y);
    const nameEnd = x + ctx.measureText(name).width + 16;
    ctx.textAlign = 'right';
    ctx.fillStyle = rightGold ? p.gold : p.ink; ctx.font = `500 33px ${DISPLAY}`;
    ctx.fillText(right, CARD_W - 150, y);
    const valStart = CARD_W - 150 - ctx.measureText(right).width - 16;
    ctx.fillStyle = p.dots;
    for (let dx = nameEnd; dx < valStart; dx += 9) ctx.fillRect(dx, y - 6, 2, 2);
    ctx.textAlign = 'left';
};

const prepare = async (canvas: HTMLCanvasElement, theme: CardTheme) => {
    await loadFonts();
    canvas.width = CARD_W; canvas.height = CARD_H;
    const ctx = canvas.getContext('2d')!;
    const p = PALETTES[theme];
    frame(ctx, p);
    header(ctx, p);
    return { ctx, p };
};

export async function drawWeekCard(canvas: HTMLCanvasElement, theme: CardTheme, data: DataFile, weekIndex: number, insights: Insights) {
    const { ctx, p } = await prepare(canvas, theme);
    const week = data.weeks[weekIndex];
    const houses = [...insights.houses.values()]
        .map(h => ({ h, w: weekOf(h.weeks, weekIndex) }))
        .filter(x => x.w)
        .sort((a, b) => (a.w!.rank ?? 99) - (b.w!.rank ?? 99) || b.w!.avg - a.w!.avg);
    const lead = houses.find(x => x.w!.rank === 1);

    ctx.fillStyle = p.gold; ctx.font = `500 22px ${TEXT}`;
    spaced(ctx, t('{0}-АПТА · АПТАНЫН ҮЙҮ', week.weekNumber), CARD_W / 2, 280, 6, 'center');
    ctx.textAlign = 'center';
    ctx.fillStyle = p.ink; ctx.font = `500 74px ${DISPLAY}`;
    ctx.fillText(lead ? fit(ctx, lead.h.name, CARD_W - 240) : '—', CARD_W / 2, 370);
    ctx.fillStyle = p.gold; ctx.font = `500 168px ${DISPLAY}`;
    ctx.fillText(lead ? fmt(lead.w!.avg) : '—', CARD_W / 2, 525);
    ctx.fillStyle = p.muted; ctx.font = `italic 400 24px ${TEXT}`;
    ctx.fillText(t('үй рейтинги'), CARD_W / 2, 570);

    let y = 650;
    ctx.fillStyle = p.goldDim; ctx.font = `500 18px ${TEXT}`;
    spaced(ctx, t('ҮЙЛӨР'), CARD_W / 2, y, 8, 'center');
    y += 46;
    const rowH = Math.min(42, 260 / Math.max(1, houses.length));
    houses.forEach(({ h, w }) => {
        const leader = w!.rank === 1;
        leaderRow(ctx, p, y, { num: w!.rank ? String(w!.rank).padStart(2, '0') : '—', text: h.name, gold: leader }, w!.submitted ? fmt(w!.avg) : '—', leader);
        y += rowH;
    });

    const top = [...insights.members.values()]
        .map(m => ({ m, w: weekOf(m.weeks, weekIndex) }))
        .filter(x => x.w && x.w.submitted && x.w.rank && x.w.rank <= 3 && x.w.score > 0)
        .sort((a, b) => a.w!.rank! - b.w!.rank!)
        .slice(0, 3);
    if (top.length) {
        y += 26;
        ctx.fillStyle = p.goldDim; ctx.font = `500 18px ${TEXT}`;
        spaced(ctx, t('АПТАНЫН ҮЧ МЫКТЫСЫ'), CARD_W / 2, y, 8, 'center');
        const colW = (CARD_W - 240) / 3;
        top.forEach(({ m, w }, i) => {
            const cx = 120 + colW * i + colW / 2, cy = y + 66;
            ctx.strokeStyle = p.gold; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.stroke();
            ctx.textAlign = 'center';
            ctx.fillStyle = p.gold; ctx.font = `500 30px ${DISPLAY}`;
            ctx.fillText(ROMAN[w!.rank! - 1], cx, cy + 10);
            ctx.fillStyle = p.ink; ctx.font = `500 30px ${DISPLAY}`;
            ctx.fillText(fit(ctx, m.name.split(' ')[0], colW - 30), cx, cy + 82);
            ctx.fillStyle = p.muted; ctx.font = `italic 400 19px ${TEXT}`;
            ctx.fillText(fit(ctx, w!.houseName, colW - 30), cx, cy + 110);
            ctx.fillStyle = p.ink; ctx.font = `500 34px ${DISPLAY}`;
            ctx.fillText(fmt(w!.score), cx, cy + 146);
        });
    }
    footer(ctx, p);
}

export async function drawPersonWeekCard(canvas: HTMLCanvasElement, theme: CardTheme, series: MemberSeries, weekIndex: number, awards: Award[], peopleCount: number) {
    const { ctx, p } = await prepare(canvas, theme);
    const w = weekOf(series.weeks, weekIndex) ?? series.weeks[series.weeks.length - 1];

    ctx.fillStyle = p.gold; ctx.font = `500 22px ${TEXT}`;
    spaced(ctx, t('{0}-АПТА · {1}', w.weekNumber, w.houseName.toUpperCase()), CARD_W / 2, 278, 6, 'center');
    ctx.textAlign = 'center';
    ctx.fillStyle = p.ink; ctx.font = `500 76px ${DISPLAY}`;
    ctx.fillText(fit(ctx, series.name, CARD_W - 220), CARD_W / 2, 368);
    ctx.fillStyle = p.muted; ctx.font = `italic 400 24px ${TEXT}`;
    ctx.fillText(ROLE_LABEL[w.member.role].toLowerCase(), CARD_W / 2, 408);
    ctx.fillStyle = p.gold; ctx.font = `500 150px ${DISPLAY}`;
    ctx.fillText(w.submitted ? fmt(w.score) : '—', CARD_W / 2, 556);
    const mv = movement(series.weeks, w.weekIndex);
    const place = w.excused ? t('себептүү (ооруп / сапарда)') : w.rank ? t('{0}-орун · {1} адамдын ичинен', w.rank, peopleCount) : t('маалымат жок');
    const arrow = mv === null || mv === 0 ? '' : mv > 0 ? `   ▲ ${mv}` : `   ▼ ${-mv}`;
    ctx.fillStyle = p.muted; ctx.font = `500 26px ${TEXT}`;
    ctx.fillText(place + arrow, CARD_W / 2, 602);

    let y = 690;
    ctx.fillStyle = p.goldDim; ctx.font = `500 18px ${TEXT}`;
    spaced(ctx, t('ПЛАНГА КАРАТА'), CARD_W / 2, y, 8, 'center');
    y += 48;
    METRICS.forEach(m => {
        const pct = Math.round(w.pct[m]);
        leaderRow(ctx, p, y, { text: metricLabel(m) }, `${w.member.actual[m]} / ${w.member.target[m]}   ${pct}%`, pct >= 100);
        y += 44;
    });

    const mine = awards.filter(a => a.weekIndex === w.weekIndex).map(a => a.def.name);
    if (mine.length) {
        y += 18;
        ctx.textAlign = 'center';
        ctx.fillStyle = p.gold; ctx.font = `italic 400 26px ${TEXT}`;
        ctx.fillText(fit(ctx, t('Сыйлыктар: {0}', mine.join(' · ')), CARD_W - 240), CARD_W / 2, y);
    }
    footer(ctx, p);
}

export async function drawSeasonCard(canvas: HTMLCanvasElement, theme: CardTheme, series: MemberSeries, summary: SeasonSummary, awards: Award[], seasonName: string, finished: boolean) {
    const { ctx, p } = await prepare(canvas, theme);
    ctx.fillStyle = p.gold; ctx.font = `500 22px ${TEXT}`;
    spaced(ctx, t('СЕЗОН {0} · {1}', seasonName, finished ? t('ЖЫЙЫНТЫК') : t('АЗЫРЫНЧА')), CARD_W / 2, 278, 6, 'center');
    ctx.textAlign = 'center';
    ctx.fillStyle = p.ink; ctx.font = `500 78px ${DISPLAY}`;
    ctx.fillText(fit(ctx, series.name, CARD_W - 220), CARD_W / 2, 370);
    ctx.fillStyle = p.muted; ctx.font = `italic 400 24px ${TEXT}`;
    ctx.fillText(`${series.houseName} · ${ROLE_LABEL[series.role].toLowerCase()}`, CARD_W / 2, 410);

    const num = summary.rank ? String(summary.rank) : '—';
    ctx.font = `500 160px ${DISPLAY}`;
    const numW = ctx.measureText(num).width;
    ctx.font = `500 64px ${DISPLAY}`;
    const sufW = summary.rank ? ctx.measureText(placeSuffix(summary.rank)).width : 0;
    const startX = CARD_W / 2 - (numW + sufW) / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = p.gold; ctx.font = `500 160px ${DISPLAY}`;
    ctx.fillText(num, startX, 570);
    if (summary.rank) { ctx.fillStyle = p.muted; ctx.font = `500 64px ${DISPLAY}`; ctx.fillText(placeSuffix(summary.rank), startX + numW, 570); }
    ctx.textAlign = 'center';
    ctx.fillStyle = p.muted; ctx.font = `italic 400 25px ${TEXT}`;
    ctx.fillText(summary.rank ? t('{0} адамдын ичинен · сезондогу орточо упай боюнча', summary.of) : t('сезондо маалымат жок'), CARD_W / 2, 616);

    const cells: Array<[string, string]> = [
        [t('Орточо упай'), fmt(summary.average)],
        [t('Эң мыкты апта'), summary.best ? `${fmt(summary.best.score)}` : '—'],
        [t('Катышкан апта'), `${summary.weeksActive} / ${summary.weeksTotal}`],
        [t('Толук план'), `${summary.perfectWeeks}`],
        [t('Өсүш'), summary.growth === null ? '—' : `${summary.growth > 0 ? '+' : ''}${fmt(summary.growth)}`],
        [t('Сыйлыктар'), `${awards.length}`]
    ];
    const top = 680, cw = (CARD_W - 300) / 2, ch = 128;
    ctx.strokeStyle = p.line; ctx.lineWidth = 1;
    cells.forEach(([label, value], i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const x = 150 + col * cw, y = top + row * ch;
        if (col === 1) { ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x, y + ch - 10); ctx.stroke(); }
        if (row > 0) { ctx.beginPath(); ctx.moveTo(x + 20, y); ctx.lineTo(x + cw - 20, y); ctx.stroke(); }
        ctx.textAlign = 'center';
        ctx.fillStyle = p.goldDim; ctx.font = `500 18px ${TEXT}`;
        spaced(ctx, label.toUpperCase(), x + cw / 2, y + 44, 5, 'center');
        ctx.textAlign = 'center';
        ctx.fillStyle = i === 0 ? p.gold : p.ink; ctx.font = `500 52px ${DISPLAY}`;
        ctx.fillText(value, x + cw / 2, y + 104);
    });

    if (summary.best) {
        ctx.textAlign = 'center';
        ctx.fillStyle = p.muted; ctx.font = `italic 400 23px ${TEXT}`;
        ctx.fillText(t('эң мыкты апта: {0}-апта', summary.best.weekNumber), CARD_W / 2, top + 3 * ch + 44);
    }
    const names = [...new Set(awards.map(a => a.def.name))];
    if (names.length) {
        ctx.textAlign = 'center';
        ctx.fillStyle = p.gold; ctx.font = `italic 400 24px ${TEXT}`;
        ctx.fillText(fit(ctx, names.join(' · '), CARD_W - 260), CARD_W / 2, top + 3 * ch + 88);
    }
    footer(ctx, p);
}

export type JamaatScope = { kind: 'week'; weekIndex: number } | { kind: 'season'; seasonName: string };

export async function drawJamaatCard(canvas: HTMLCanvasElement, theme: CardTheme, data: DataFile, insights: Insights, scope: JamaatScope) {
    const { ctx, p } = await prepare(canvas, theme);
    const indexes = scope.kind === 'week' ? [scope.weekIndex] : data.weeks.map((_, i) => i);
    const totals = totalsFor(data, insights, indexes);
    const inScope = (w: { weekIndex: number; submitted: boolean }) => w.submitted && indexes.includes(w.weekIndex);
    const people = [...insights.members.values()].filter(m => m.weeks.some(inScope)).length;
    const houses = [...insights.houses.values()].filter(h => h.weeks.some(inScope)).length;

    ctx.fillStyle = p.gold; ctx.font = `500 22px ${TEXT}`;
    spaced(ctx, scope.kind === 'week'
        ? t('{0}-АПТА · БҮТ ЖАМААТ', data.weeks[scope.weekIndex].weekNumber)
        : t('«{0}» СЕЗОНУ · {1} АПТА', scope.seasonName, data.weeks.length), CARD_W / 2, 280, 6, 'center');
    ctx.textAlign = 'center';
    ctx.fillStyle = p.ink; ctx.font = `500 74px ${DISPLAY}`;
    ctx.fillText(scope.kind === 'week' ? t('Жамааттын жыйынтыгы') : t('Жамааттын сезону'), CARD_W / 2, 368, CARD_W - 240);
    ctx.fillStyle = p.muted; ctx.font = `italic 400 25px ${TEXT}`;
    ctx.fillText(totals.personWeeks ? t('{0} адам · {1} үй', people, houses) : t('Бул апта үчүн маалымат азырынча киргизиле элек.'), CARD_W / 2, 414, CARD_W - 240);

    const colW = (CARD_W - 300) / 2, top = 470, rowH = 112;
    METRICS.forEach((m, i) => {
        const cx = 150 + colW * (i % 2) + colW / 2 + (i % 2 ? 30 : -30), y = top + rowH * Math.floor(i / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = i === 0 ? p.gold : p.ink; ctx.font = `500 62px ${DISPLAY}`;
        ctx.fillText(totals.personWeeks ? totals.metrics[m].toLocaleString('en-US').replace(/,/g, ' ') : '—', cx, y + 52);
        ctx.fillStyle = p.muted; ctx.font = `500 23px ${TEXT}`;
        ctx.fillText(fit(ctx, metricName(m), colW - 20), cx, y + 86);
    });

    const keys = Object.keys(totals.card) as Array<keyof typeof totals.card>;
    if (keys.length && totals.houseWeeks) {
        let y = top + rowH * 4 + 36;
        ctx.strokeStyle = p.line; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(150, y - 30); ctx.lineTo(CARD_W - 150, y - 30); ctx.stroke();
        ctx.fillStyle = p.goldDim; ctx.font = `500 18px ${TEXT}`;
        spaced(ctx, t('МИНИ-КАРТА · БАРДЫК ҮЙЛӨР'), CARD_W / 2, y, 8, 'center');
        y += 24;
        [keys.slice(0, 4), keys.slice(4)].forEach((row, r) => {
            const w = (CARD_W - 300) / row.length;
            row.forEach((k, i) => {
                const cx = 150 + w * i + w / 2, cy = y + r * 96;
                ctx.textAlign = 'center';
                ctx.fillStyle = p.ink; ctx.font = `500 44px ${DISPLAY}`;
                ctx.fillText(String(totals.card[k]), cx, cy + 46);
                ctx.fillStyle = p.muted; ctx.font = `500 19px ${TEXT}`;
                ctx.fillText(fit(ctx, cardName(k), w - 14), cx, cy + 74);
            });
        });
    }
    footer(ctx, p);
}
