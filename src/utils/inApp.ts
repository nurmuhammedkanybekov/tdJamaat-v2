// The browser built into Telegram, WhatsApp, Instagram, Facebook… Google
// refuses to sign anyone in there ("disallowed_useragent"), and that is where
// an invitation link usually opens.
export const inAppBrowser = () => typeof navigator !== 'undefined' && /Instagram|FBAN|FBAV|Telegram|WhatsApp|Line\/|Snapchat|MicroMessenger|; wv\)/i.test(navigator.userAgent);
export const isIos = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);
