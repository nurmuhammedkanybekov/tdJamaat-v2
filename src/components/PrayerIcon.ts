import { createLucideIcon } from 'lucide-react';

/** A small mosque like the one under the clock: a dome between two minarets and an open door. The sign of everything about the prayers. */
export const PrayerIcon = createLucideIcon('Mosque', [
    ['path', { d: 'M1.8 21h20.4', key: 'ground' }],
    ['path', { d: 'M7 21v-5.8h10V21', key: 'walls' }],
    ['path', { d: 'M7.9 15.2C5.6 11.4 8.9 9.6 12 6.8c3.1 2.8 6.4 4.6 4.1 8.4', key: 'dome' }],
    ['path', { d: 'M12 6.8V4', key: 'finial' }],
    ['path', { d: 'M10.4 21v-1.7a1.6 1.6 0 0 1 3.2 0V21', key: 'door' }],
    ['path', { d: 'M3 21V9.4l1.2-2.3 1.2 2.3M21 21V9.4l-1.2-2.3-1.2 2.3', key: 'minarets' }]
]);
