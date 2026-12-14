# Duas

`hisn.json` — the chapters of Hisn al-Muslim ("Fortress of the Muslim", Sa'id
ibn Wahf al-Qahtani) that the Duas page shows, from the book's own site
(`hisnmuslim.com/api/ar/<id>.json` and `/api/en/<id>.json`), stored as
received: per chapter its Arabic and English titles, and per dua the Arabic
text (`ar`), its reading in Latin letters (`tr`), the English meaning (`en`)
and how many times it is said (`n`). Built by `scripts/build-dua.mjs`; never
edit by hand.

The duas of the Quran are not stored here: the page reads them by verse from
`public/quran` (the Madinah mushaf text and its translations).
