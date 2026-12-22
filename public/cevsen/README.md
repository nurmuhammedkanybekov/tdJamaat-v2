# Жевшен (al-Jawshan al-Kabir)

`cevsen.json` — the Sunni text as read by the students of the Risale-i Nur
(Cevşen-i Kebîr), 100 sections and the closing prayer (101), from Hayırhah
(https://hayirhah.com/cevsen), a free, ad-free service of the KuranTime
non-profit. Per section: `ar` the Arabic lines, `tr` their reading in Turkish
letters, `meal` their Turkish meaning, each stored exactly as received (only
the page's markup was taken away). Built by `scripts/build-cevsen.mjs`.
Never edit by hand.

`cevsen-cyr.json` — the reading in Cyrillic letters, made letter by letter from
the voweled Arabic by `scripts/build-cevsen-cyr.mjs`, which also compares every
line with the Turkish reading. Never edit by hand, change the script.
