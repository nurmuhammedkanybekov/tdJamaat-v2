import type { DataFile } from '../types';

/** The newest week somebody has filled in. A week that has only just been opened says nothing yet. */
export const lastFilled = (data: Pick<DataFile, 'weeks'>): number => {
    for (let i = data.weeks.length - 1; i >= 0; i--) if (data.weeks[i].teams.some(x => x.submitted)) return i;
    return data.weeks.length - 1;
};
