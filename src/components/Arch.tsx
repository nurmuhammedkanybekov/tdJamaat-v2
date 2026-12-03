// An engraved arch (a door): the frame of the gates at the end of My Day
// and on the sign-in page.
import React from 'react';

export const Arch: React.FC = () => (
    <svg className="dg-arch" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
        <path className="dg-fill" d="M3 140V58C3 30 26 12 50 3C74 12 97 30 97 58V140Z" />
        <path className="dg-out" d="M3 140V58C3 30 26 12 50 3C74 12 97 30 97 58V140" vectorEffect="non-scaling-stroke" />
        <path className="dg-in" d="M10 140V60C10 36 29 21 50 12C71 21 90 36 90 60V140" vectorEffect="non-scaling-stroke" />
    </svg>
);
