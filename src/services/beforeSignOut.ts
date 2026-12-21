import { flushCamp } from './campService';
import { syncCloud } from './cloudStore';

export const saveBeforeLeaving = async (extra: Array<Promise<unknown>> = []) => {
    const wait = new Promise(resolve => window.setTimeout(resolve, 6000));
    await Promise.race([Promise.allSettled([flushCamp(), syncCloud(), ...extra]), wait]);
};
