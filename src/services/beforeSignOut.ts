// Before signing out, what is still waiting goes up: the camp's queue and
// the account's own copy of the app's data. Signing out then clears this
// device (src/services/deviceOwner.ts), so nothing counted in the last
// minutes is lost. A slow or missing network holds it back at most 6 s.
import { flushCamp } from './campService';
import { syncCloud } from './cloudStore';

export const saveBeforeLeaving = async (extra: Array<Promise<unknown>> = []) => {
    const wait = new Promise(resolve => window.setTimeout(resolve, 6000));
    await Promise.race([Promise.allSettled([flushCamp(), syncCloud(), ...extra]), wait]);
};
