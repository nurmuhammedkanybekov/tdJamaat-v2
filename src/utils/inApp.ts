export const inAppBrowser = () => typeof navigator !== 'undefined' && /Instagram|FBAN|FBAV|Telegram|WhatsApp|Line\/|Snapchat|MicroMessenger|; wv\)/i.test(navigator.userAgent);
export const isIos = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);
