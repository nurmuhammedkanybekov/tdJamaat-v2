import React from 'react';

/** The five signs of the bar, drawn as one family on a 24 grid: one line weight, round ends, and a filled form for the section that is open.
    The day is the sun with its diamonds, the prayer a dome between two minarets, the Quran an open book with its ribbon,
    dhikr a string of beads, the calendar a leaf with the crescent. */
export type TabIconName = 'day' | 'prayer' | 'quran' | 'dhikr' | 'calendar';

/** The diamonds around the sun, long ones on the cross and short ones between, as in the sky of My Day. */
const rays = (grow: number) => Array.from({ length: 8 }, (_, i) => { const l = i % 2 ? 1.35 : 2 + grow, w = (i % 2 ? .95 : 1.15) + grow * .6, r = i % 2 ? 8.6 : 9.2; return <path key={i} d={`M12 ${12 - r - l}l${w} ${l}-${w} ${l}-${w}-${l}Z`} transform={`rotate(${i * 45} 12 12)`} fill="currentColor" stroke="none" />; });
const BEADS = Array.from({ length: 13 }, (_, i) => { const a = ((i + 1) / 14) * 2 * Math.PI; return [12 + 7.7 * Math.sin(a), 9.7 - 7.7 * Math.cos(a + Math.PI)] as const; });
const MOON = 'M14.4 17.5a3.4 3.4 0 1 1 0-5.2 2.75 2.75 0 1 0 0 5.2Z';

const LINE: Record<TabIconName, React.ReactNode> = {
    day: <>{rays(0)}<circle cx="12" cy="12" r="4.3" /></>,
    prayer: <><path d="M6.9 21v-7.1c0-2.9 2.7-3.9 5.1-6.5 2.4 2.6 5.1 3.6 5.1 6.5V21" /><path d="M2.2 21h19.6M3.4 21V8.4L4.5 6l1.1 2.4V21M18.4 21V8.4L19.5 6l1.1 2.4V21" /><path d="M9.9 21v-3c0-1.3 1-1.9 2.1-2.9 1.1 1 2.1 1.6 2.1 2.9v3" /><path d="M12 7.4V5.2" /><circle cx="12" cy="3.6" r=".95" fill="currentColor" stroke="none" /></>,
    quran: <><path d="M12 6.3C10 4.7 6.7 4 2.6 4.3v14c4.1-.3 7.4.4 9.4 2 2-1.6 5.3-2.3 9.4-2v-14c-4.1-.3-7.4.4-9.4 2Z" /><path d="M12 6.300v14" /><path d="M16.1 4.600v6.500l1.45-1.150L19 11V4.25" /></>,
    dhikr: <>{BEADS.map(([x, y], i) => <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r="1.15" fill="currentColor" stroke="none" />)}<circle cx="12" cy="17.6" r="1.9" /><path d="M12 19.500v3M10.7 19.3 10 22M13.3 19.3 14 22" /></>,
    calendar: <><path d="M6 4.200h12A2.6 2.6 0 0 1 20.6 6.800v11.600A2.6 2.6 0 0 1 18 21H6a2.6 2.6 0 0 1-2.6-2.600V6.800A2.6 2.6 0 0 1 6 4.200ZM3.4 8.800h17.200M8 2.300v3.600M16 2.300v3.6" /><path d={MOON} fill="currentColor" stroke="none" /></>
};
const FULL: Record<TabIconName, React.ReactNode> = {
    day: <>{rays(.25)}<circle cx="12" cy="12" r="5" /></>,
    prayer: <><path fillRule="evenodd" d="M6.9 21.400v-7.500c0-2.9 2.7-3.9 5.1-6.5 2.4 2.6 5.1 3.6 5.1 6.500v7.500h-3V18c0-1.3-1-1.9-2.1-2.9-1.1 1-2.1 1.6-2.1 2.900v3.400Z" /><path d="M3.1 21.400V8.400L4.5 5.500l1.4 2.900v13ZM18.1 21.400V8.400l1.4-2.9 1.4 2.900v13Z" /><path d="M11.6 5h.8v3h-.8Z" /><circle cx="12" cy="3.6" r="1.2" /></>,
    quran: <><path d="M11.3 6.700C9.3 5.2 6.2 4.5 2.3 4.700v13.900c3.9-.2 7 .5 9 1.900ZM12.7 6.700c1-.7 2.1-1.2 3.4-1.500v5.900l1.6-1.3 1.6 1.300V4.750c.8-.1 1.6-.1 2.4-.05v13.900c-3.9-.2-7 .5-9 1.900Z" /></>,
    dhikr: <>{BEADS.map(([x, y], i) => <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r="1.55" />)}<circle cx="12" cy="17.6" r="2.3" /><path d="M11.5 19.500h1V22.800h-1ZM10.3 19.200l.9.3-.9 3-.9-.3ZM13.7 19.200l-.9.3.9 3 .9-.3Z" /></>,
    calendar: <path fillRule="evenodd" d={`M8 1.700a.7.7 0 0 1 .7.700v1.400h6.600V2.400a.7.7 0 0 1 1.4 0v1.400H18a3 3 0 0 1 3 3v1.300H3V6.800a3 3 0 0 1 3-3h1.300V2.400A.7.7 0 0 1 8 1.700ZM3 9.500h18v8.900a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z${MOON}`} />
};

export const TabIcon: React.FC<{ name: TabIconName; full?: boolean; className?: string }> = ({ name, full, className }) => (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" data-full={full || undefined} fill={full ? 'currentColor' : 'none'} stroke={full ? 'none' : 'currentColor'} strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round">{full ? FULL[name] : LINE[name]}</svg>
);

type P = { className?: string; strokeWidth?: number; full?: boolean };
/** The same signs for the menu and the lists. */
export const DayIcon: React.FC<P> = p => <TabIcon name="day" className={p.className} full={p.full} />;
export const PrayerIcon: React.FC<P> = p => <TabIcon name="prayer" className={p.className} full={p.full} />;
export const QuranIcon: React.FC<P> = p => <TabIcon name="quran" className={p.className} full={p.full} />;
export const DhikrIcon: React.FC<P> = p => <TabIcon name="dhikr" className={p.className} full={p.full} />;
export const CalendarIcon: React.FC<P> = p => <TabIcon name="calendar" className={p.className} full={p.full} />;

const ray = (x: number, y: number, a: number, l = 1.7) => <path key={`${x}${y}`} d={`M${x} ${y - l}l.95 ${l}-.95 ${l}-.95-${l}Z`} transform={`rotate(${a} ${x} ${y})`} fill="currentColor" stroke="none" />;
const SKY: Record<string, (full: boolean) => React.ReactNode> = {
    // first light over the edge of the earth, a star still out
    fajr: f => <><path d="M2.8 18.2h18.400M7.3 18.200a4.7 4.7 0 0 1 9.4 0" fill={f ? 'currentColor' : 'none'} /><path d="M8.5 21.300h7" /><path d="M12 3.200l1.1 3 3 1.1-3 1.1-1.1 3-1.1-3-3-1.1 3-1.100Z" fill="currentColor" stroke="none" /></>,
    // the sun at its height
    dhuhr: f => <><circle cx="12" cy="12" r="4.4" fill={f ? 'currentColor' : 'none'} />{Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return ray(+(12 + 9 * Math.sin(a)).toFixed(2), +(12 - 9 * Math.cos(a)).toFixed(2), i * 45, i % 2 ? 1.3 : 1.9); })}</>,
    // the sun on its way down, long shadows on the ground
    asr: f => <><circle cx="12" cy="10" r="3.9" fill={f ? 'currentColor' : 'none'} />{ray(12, 2.7, 0)}{ray(4.7, 10, 90)}{ray(19.3, 10, 90)}{ray(6.9, 4.9, -45, 1.3)}{ray(17.1, 4.9, 45, 1.3)}<path d="M3.5 18h17M7.5 21.200h9" /></>,
    // half of the sun under the edge
    maghrib: f => <><path d="M2.8 16.500h18.400M6.7 16.500a5.3 5.3 0 0 1 10.6 0" fill={f ? 'currentColor' : 'none'} />{ray(12, 7.3, 0)}{ray(5.3, 10, -45, 1.4)}{ray(18.7, 10, 45, 1.4)}<path d="M6.5 19.300h11M9.7 22h4.6" /></>,
    isha: f => <><path d="M19.3 14.600A8 8 0 1 1 10.1 4.300a6.5 6.5 0 0 0 9.2 10.300Z" fill={f ? 'currentColor' : 'none'} /><path d="M17.3 3.600l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9Z" fill="currentColor" stroke="none" /></>,
    witr: f => <><path d="M18 15.500A6.3 6.3 0 1 1 10.7 7.3 5.1 5.1 0 0 0 18 15.500Z" fill={f ? 'currentColor' : 'none'} />{ray(15.5, 4.5, 0, 1.9)}{ray(20, 9, 0, 1.5)}</>
};
/** The sky at the hour of each prayer, in the same hand as the bar. Filled once the prayer is done. */
export const PrayerSign: React.FC<{ name: string; full?: boolean }> = ({ name, full }) => (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round">{SKY[name]?.(!!full)}</svg>
);
