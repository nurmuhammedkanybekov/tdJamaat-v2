// Drawn signs for the kinds of plans (in place of stock icons): a fine gold
// line, the same hand as the ornaments. 24×24, stroke = currentColor.
import React from 'react';
import type { PlanKind } from '../utils/planKind';

const P: Record<PlanKind, React.ReactNode> = {
    // An open mushaf on its stand, a small star above.
    quran: <><path d="M3.5 8.5c3-1.2 5.8-1 8.5 1 2.7-2 5.5-2.2 8.5-1v9c-3-1.1-5.8-.9-8.5 1-2.7-1.9-5.5-2.1-8.5-1z" /><path d="M12 9.5v9" /><path d="M6 21l6-2.5 6 2.5" /><path d="M12 3.2l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z" /></>,
    // A scroll, rolled at both ends, with lines of writing.
    hadith: <><path d="M7 4.5h10.5a2 2 0 0 1 0 4H17v10a2 2 0 0 1-2 2H6.5a2 2 0 0 1 0-4H7z" /><path d="M7 16.5V4.5a2 2 0 0 0-2 2v1.5h2" /><path d="M10 9.5h4.5M10 12h4.5M10 14.5h3" /></>,
    // Two open palms raised.
    dua: <><path d="M11 20H9a4.5 4.5 0 0 1-4.5-4.5V10a1.3 1.3 0 0 1 2.6 0v3.5" /><path d="M11 20V9.5a1.4 1.4 0 0 0-2.8 0v4" /><path d="M13 20h2a4.5 4.5 0 0 0 4.5-4.5V10a1.3 1.3 0 0 0-2.6 0v3.5" /><path d="M13 20V9.5a1.4 1.4 0 0 1 2.8 0v4" /><path d="M12 3v3M10.6 4.5h2.8" /></>,
    // Prayer beads in a ring, with the tassel.
    zikr: <>{Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; return <circle key={i} cx={12 + Math.cos(a) * 6.5} cy={10.5 + Math.sin(a) * 6.5} r="1.15" />; })}<path d="M12 17v3.5M10.8 21.5L12 20.5l1.2 1" /></>,
    // An eight-pointed star.
    names: <><path d="M12 3l2.6 3.4 4.3-.3-.3 4.3L22 13l-3.4 2.6.3 4.3-4.3-.3L12 23l-2.6-3.4-4.3.3.3-4.3L2 13l3.4-2.6-.3-4.3 4.3.3z" transform="translate(0 -1) scale(1 .95) translate(0 .6)" /><circle cx="12" cy="12" r="2.2" /></>,
    // A knot: a diamond around a circle.
    other: <><path d="M12 3.5l8.5 8.5-8.5 8.5L3.5 12z" /><circle cx="12" cy="12" r="3.2" /></>,
    // A closed book with a ribbon.
    reading: <><path d="M5.5 5.5A2 2 0 0 1 7.5 3.5H19v14H7.5a2 2 0 0 0-2 2z" /><path d="M5.5 19.5a2 2 0 0 0 2 2H19v-4" /><path d="M14 3.5v6.5l-1.75-1.3-1.75 1.3V3.5" /></>,
    // Books on a shelf, one leaning.
    book: <><path d="M3.5 20.5h17" /><path d="M5 20.5V6h3.5v14.5M8.5 20.5V8.5H12v12" /><path d="M13.6 8l3.4-.9 3.2 12.6-3.4.9z" /><path d="M5 9h3.5M8.5 11H12" /></>
};

export const KindGlyph: React.FC<{ kind: PlanKind; className?: string }> = ({ kind, className }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{P[kind]}</svg>
);
