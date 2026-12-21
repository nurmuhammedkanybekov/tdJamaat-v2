export const LOCAL_EVENT = 'tdjamaat-local';
export const localChanged = () => { try { window.dispatchEvent(new Event(LOCAL_EVENT)); } catch { /* not in a browser */ } };
