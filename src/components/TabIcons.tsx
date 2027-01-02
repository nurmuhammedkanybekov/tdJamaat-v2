import React from 'react';

/** The five signs of the bar, drawn as one family on a 24 grid: one line weight, round ends, and a filled form for the section that is open.
    The day is the sun with its diamonds, the prayer a dome between two minarets, the Quran an open book with its ribbon,
    dhikr a string of beads, the calendar a leaf with the crescent. In Results the week is its seven days around a star, the houses a yurt,
    the season a mountain with its star, the awards a medal of eight points, the jamaat three side by side. */
export type TabIconName = 'day' | 'prayer' | 'quran' | 'dhikr' | 'calendar' | 'week' | 'houses' | 'season' | 'awards' | 'jamaat';

/** The diamonds around the sun, long ones on the cross and short ones between, as in the sky of My Day. */
const rays = (grow: number) => Array.from({ length: 8 }, (_, i) => { const l = i % 2 ? 1.35 : 2 + grow, w = (i % 2 ? .95 : 1.15) + grow * .6, r = i % 2 ? 8.6 : 9.2; return <path key={i} d={`M12 ${12 - r - l}l${w} ${l}-${w} ${l}-${w}-${l}Z`} transform={`rotate(${i * 45} 12 12)`} fill="currentColor" stroke="none" />; });
const BEADS = Array.from({ length: 13 }, (_, i) => { const a = ((i + 1) / 14) * 2 * Math.PI; return [12 + 7.7 * Math.sin(a), 9.7 - 7.7 * Math.cos(a + Math.PI)] as const; });
const MOON = 'M14.4 17.5a3.4 3.4 0 1 1 0-5.2 2.75 2.75 0 1 0 0 5.2Z';

const LINE: Record<TabIconName, React.ReactNode> = {
    day: <>{rays(0)}<circle cx="12" cy="12" r="4.3" /></>,
    prayer: <><path d="M6.9 21v-7.1c0-2.9 2.7-3.9 5.1-6.5 2.4 2.6 5.1 3.6 5.1 6.5V21" /><path d="M2.2 21h19.6M3.4 21V8.4L4.5 6l1.1 2.4V21M18.4 21V8.4L19.5 6l1.1 2.4V21" /><path d="M9.9 21v-3c0-1.3 1-1.9 2.1-2.9 1.1 1 2.1 1.6 2.1 2.9v3" /><path d="M12 7.4V5.2" /><circle cx="12" cy="3.6" r=".95" fill="currentColor" stroke="none" /></>,
    quran: <><path d="M12 6.3C10 4.7 6.7 4 2.6 4.3v14c4.1-.3 7.4.4 9.4 2 2-1.6 5.3-2.3 9.4-2v-14c-4.1-.3-7.4.4-9.4 2Z" /><path d="M12 6.300v14" /><path d="M16.1 4.600v6.500l1.45-1.150L19 11V4.25" /></>,
    dhikr: <>{BEADS.map(([x, y], i) => <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r="1.15" fill="currentColor" stroke="none" />)}<circle cx="12" cy="17.6" r="1.9" /><path d="M12 19.500v3M10.7 19.3 10 22M13.3 19.3 14 22" /></>,
    calendar: <><path d="M6 4.200h12A2.6 2.6 0 0 1 20.6 6.800v11.600A2.6 2.6 0 0 1 18 21H6a2.6 2.6 0 0 1-2.6-2.600V6.800A2.6 2.6 0 0 1 6 4.200ZM3.4 8.800h17.200M8 2.300v3.600M16 2.300v3.6" /><path d={MOON} fill="currentColor" stroke="none" /></>,
    week: <><path d="M13.16 3.18A8.9 8.9 0 0 1 18.17 5.59M19.62 7.41A8.9 8.9 0 0 1 20.86 12.83M20.34 15.10A8.9 8.9 0 0 1 16.88 19.45M14.78 20.45A8.9 8.9 0 0 1 9.22 20.45M7.12 19.45A8.9 8.9 0 0 1 3.66 15.10M3.14 12.83A8.9 8.9 0 0 1 4.38 7.41M5.83 5.59A8.9 8.9 0 0 1 10.84 3.18" /><path d="M12 7.6l1.25 3.150 3.150 1.25-3.150 1.25L12 16.400l-1.25-3.150L7.6 12l3.150-1.25Z" fill="currentColor" stroke="none" /></>,
    houses: <><path d="M2.5 12.900C5 9.300 8.900 7.900 9.900 5.700h4.200C15.100 7.900 19 9.300 21.500 12.900Z" /><path d="M4.100 12.900V20.700H19.900V12.900" /><path d="M9.700 20.700V17c0-1.100 1-1.700 2.300-1.700s2.300.6 2.300 1.700v3.700" /><path d="M9.900 5.700c.2-2.300 4-2.300 4.200 0" /></>,
    season: <><path d="M2.300 20.300L9.300 9.600l3.800 5.700 2.600-3.700 6 8.700Z" /><path d="M17.400 2.700l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1Z" fill="currentColor" stroke="none" /></>,
    awards: <><path d="M12.00 2.30L13.89 4.23L16.60 4.20L16.57 6.91L18.50 8.80L16.57 10.69L16.60 13.40L13.89 13.37L12.00 15.30L10.11 13.37L7.40 13.40L7.43 10.69L5.50 8.80L7.43 6.91L7.40 4.20L10.11 4.23Z" /><circle cx="12" cy="8.800" r="2.300" /><path d="M8.500 14.600L7.100 21.800 12 19.100l4.900 2.700-1.400-7.200" /></>,
    jamaat: <><circle cx="12" cy="7.200" r="2.800" /><path d="M6.800 20.300v-1.700c0-3.700 2.300-5.700 5.200-5.700s5.200 2 5.200 5.700v1.700Z" /><circle cx="4.700" cy="9.700" r="1.900" /><circle cx="19.300" cy="9.700" r="1.900" /><path d="M1.500 18.700c0-2.900 1.200-4.500 3.300-4.600M22.500 18.700c0-2.900-1.200-4.500-3.300-4.600" /></>
};
const FULL: Record<TabIconName, React.ReactNode> = {
    day: <>{rays(.25)}<circle cx="12" cy="12" r="5" /></>,
    prayer: <><path fillRule="evenodd" d="M6.9 21.400v-7.500c0-2.9 2.7-3.9 5.1-6.5 2.4 2.6 5.1 3.6 5.1 6.500v7.500h-3V18c0-1.3-1-1.9-2.1-2.9-1.1 1-2.1 1.6-2.1 2.900v3.400Z" /><path d="M3.1 21.400V8.400L4.5 5.500l1.4 2.900v13ZM18.1 21.400V8.400l1.4-2.9 1.4 2.900v13Z" /><path d="M11.6 5h.8v3h-.8Z" /><circle cx="12" cy="3.6" r="1.2" /></>,
    quran: <><path d="M11.3 6.700C9.3 5.2 6.2 4.5 2.3 4.700v13.900c3.9-.2 7 .5 9 1.900ZM12.7 6.700c1-.7 2.1-1.2 3.4-1.500v5.900l1.6-1.3 1.6 1.300V4.750c.8-.1 1.6-.1 2.4-.05v13.900c-3.9-.2-7 .5-9 1.900Z" /></>,
    dhikr: <>{BEADS.map(([x, y], i) => <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r="1.55" />)}<circle cx="12" cy="17.6" r="2.3" /><path d="M11.5 19.500h1V22.800h-1ZM10.3 19.200l.9.3-.9 3-.9-.3ZM13.7 19.200l-.9.3.9 3 .9-.3Z" /></>,
    calendar: <path fillRule="evenodd" d={`M8 1.700a.7.7 0 0 1 .7.700v1.400h6.600V2.400a.7.7 0 0 1 1.4 0v1.400H18a3 3 0 0 1 3 3v1.300H3V6.800a3 3 0 0 1 3-3h1.300V2.400A.7.7 0 0 1 8 1.700ZM3 9.500h18v8.900a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z${MOON}`} />,
    week: <><path d="M13.16 3.18A8.9 8.9 0 0 1 18.17 5.59M19.62 7.41A8.9 8.9 0 0 1 20.86 12.83M20.34 15.10A8.9 8.9 0 0 1 16.88 19.45M14.78 20.45A8.9 8.9 0 0 1 9.22 20.45M7.12 19.45A8.9 8.9 0 0 1 3.66 15.10M3.14 12.83A8.9 8.9 0 0 1 4.38 7.41M5.83 5.59A8.9 8.9 0 0 1 10.84 3.18" fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="butt" /><path d="M12 6.300l1.600 4.100 4.100 1.600-4.100 1.600-1.600 4.100-1.600-4.100L6.300 12l4.100-1.600Z" /></>,
    houses: <><path d="M9.500 5.100c.3-2.900 4.700-2.900 5 0Z" /><path d="M9.300 6.200h5.400C15.700 8.300 19.600 9.800 22 13.100H2C4.400 9.800 8.300 8.300 9.300 6.200Z" /><path fillRule="evenodd" d="M3.700 14.300H20.300V21.200H14.300V17.500c0-1.200-1-1.800-2.300-1.800s-2.300.6-2.300 1.800v3.700H3.700Z" /></>,
    season: <><path d="M9.300 8.700l3.900 5.800 2.500-3.600 6.800 10H1.300Z" /><path d="M17.400 2.200l1.100 2.900 2.900 1.100-2.900 1.100-1.100 2.900-1.100-2.900-2.900-1.100 2.900-1.100Z" /></>,
    awards: <><path fillRule="evenodd" d="M12.00 2.30L13.89 4.23L16.60 4.20L16.57 6.91L18.50 8.80L16.57 10.69L16.60 13.40L13.89 13.37L12.00 15.30L10.11 13.37L7.40 13.40L7.43 10.69L5.50 8.80L7.43 6.91L7.40 4.20L10.11 4.23ZM12 6.400a2.400 2.400 0 1 0 0 4.800 2.400 2.400 0 0 0 0-4.800Z" /><path d="M8 15.100l1.700.300 2.300 1.100 2.300-1.100 1.700-.3 1.500 7.300-5.500-3-5.500 3Z" /></>,
    jamaat: <><circle cx="12" cy="7" r="3.200" /><path d="M6.300 20.800v-2c0-4 2.500-6.300 5.700-6.300s5.700 2.300 5.700 6.300v2Z" /><circle cx="4.600" cy="9.700" r="2.200" /><circle cx="19.400" cy="9.700" r="2.200" /><path d="M5.200 19.200H1V18c0-2.900 1.700-4.600 4.200-4.700.5 0 .9.100 1.200.2-.8 1.400-1.200 3.100-1.200 5.700ZM18.800 19.200H23V18c0-2.900-1.700-4.600-4.200-4.700-.5 0-.9.100-1.200.2.8 1.400 1.200 3.100 1.200 5.700Z" /></>
};

/** The five of the bar are the world of the first screen: Ala-Too over its lake, a dome, an open book, a string of beads and the moon of the month.
    Each has a line and a soft body; the body fills when the section is open. */
const BEAD = Array.from({ length: 11 }, (_, i) => { const a = ((i + 1) / 12) * 2 * Math.PI; return [12 - 6.9 * Math.sin(a), 9.2 + 6.7 * Math.cos(a)] as const; });
const WORLD: Partial<Record<TabIconName, { body: React.ReactNode; line: React.ReactNode }>> = {
    day: { body: <><path d="M2.6 17.2 8.9 7.700l3.900 5.500 2.200-2.800 6.400 6.800Z" /></>, line: <><path d="M2.600 17.200 8.900 7.700l3.900 5.500 2.200-2.800 6.400 6.800Z" /><circle cx="17" cy="5.400" r="1.900" fill="currentColor" /><path d="M6.500 20.400h4.500M14 20.400h3.500" /></> },
    prayer: { body: <path d="M4.800 20.200v-6.600c0-4.500 4.700-5 7.200-8.700 2.500 3.700 7.200 4.200 7.200 8.700v6.600Z" />, line: <><path d="M4.800 20.200v-6.600c0-4.500 4.700-5 7.200-8.700 2.500 3.700 7.200 4.200 7.200 8.700v6.600M2.800 20.200h18.400M12 4.900V2.700" /><path d="M9.700 20.200v-3.400c0-1.500 1.300-2 2.300-3.200 1 1.200 2.300 1.700 2.300 3.200v3.400" /></> },
    quran: { body: <path d="M12 6.600C9.800 5 6.400 4.500 2.900 4.900v12.800c3.500-.4 6.900.1 9.100 1.800 2.200-1.700 5.600-2.200 9.100-1.800V4.900C17.600 4.500 14.200 5 12 6.600Z" />, line: <><path d="M12 6.600C9.800 5 6.400 4.500 2.900 4.900v12.800c3.500-.4 6.900.1 9.100 1.800 2.200-1.700 5.600-2.200 9.100-1.800V4.900C17.600 4.500 14.200 5 12 6.600ZM12 6.600v12.900" /><path d="M5.800 8.700c1.200 0 2.300.200 3.300.600M5.800 12c1.200 0 2.300.200 3.300.600M18.200 8.700c-1.200 0-2.300.200-3.300.600M18.200 12c-1.200 0-2.300.200-3.300.600" /></> },
    dhikr: { body: <circle cx="12" cy="9.200" r="6.800" />, line: <>{BEAD.map(([x, y], i) => <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r="1.420" fill="currentColor" stroke="none" />)}<path d="M12 14.300v3.100M12 17.400l-1.700 4.200M12 17.400l1.700 4.200M12 17.400v4.300" /><circle cx="12" cy="15.700" r="1.750" fill="currentColor" stroke="none" /></> },
    calendar: { body: <rect x="3.600" y="4.700" width="16.800" height="15.700" rx="3.400" />, line: <><rect x="3.600" y="4.700" width="16.800" height="15.700" rx="3.400" /><path d="M8 2.700v3.600M16 2.700v3.600" /><path d="M14.900 15.900a4.100 4.100 0 1 1 0-6.300 3.300 3.300 0 1 0 0 6.300Z" fill="currentColor" stroke="none" /></> }
};

export const TabIcon: React.FC<{ name: TabIconName; full?: boolean; className?: string }> = ({ name, full, className }) => { const w = WORLD[name]; return w ? (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" data-full={full || undefined} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><g fill="currentColor" stroke="none" opacity={full ? 0.26 : 0}>{w.body}</g>{w.line}</svg>
) : (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" data-full={full || undefined} fill={full ? 'currentColor' : 'none'} stroke={full ? 'none' : 'currentColor'} strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round">{full ? FULL[name] : LINE[name]}</svg>
); };

type P = { className?: string; strokeWidth?: number; full?: boolean };
/** The same signs for the menu and the lists. */
export const DayIcon: React.FC<P> = p => <TabIcon name="day" className={p.className} full={p.full} />;
export const PrayerIcon: React.FC<P> = p => <TabIcon name="prayer" className={p.className} full={p.full} />;
export const QuranIcon: React.FC<P> = p => <TabIcon name="quran" className={p.className} full={p.full} />;
export const DhikrIcon: React.FC<P> = p => <TabIcon name="dhikr" className={p.className} full={p.full} />;
export const CalendarIcon: React.FC<P> = p => <TabIcon name="calendar" className={p.className} full={p.full} />;
export const WeekIcon: React.FC<P> = p => <TabIcon name="week" className={p.className} full={p.full} />;
export const HousesIcon: React.FC<P> = p => <TabIcon name="houses" className={p.className} full={p.full} />;
export const SeasonIcon: React.FC<P> = p => <TabIcon name="season" className={p.className} full={p.full} />;
export const AwardsIcon: React.FC<P> = p => <TabIcon name="awards" className={p.className} full={p.full} />;
export const JamaatIcon: React.FC<P> = p => <TabIcon name="jamaat" className={p.className} full={p.full} />;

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
