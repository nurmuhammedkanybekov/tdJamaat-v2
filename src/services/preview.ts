// How a message reads in a list of chats: a photo sent while photos were kept
// (they are no longer) as a short mark with its caption.
export const previewOf = (body: string) => (body.startsWith('[photo]') ? `📷 ${body.split('\n').slice(1).join(' ').trim()}`.trim() : body);
