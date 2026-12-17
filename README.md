<p align="center">
  <img src="public/favicon.svg" width="72" alt="">
</p>

<h1 align="center">tdJamaat</h1>

<p align="center">
  <em>A quiet place for the day's worship: prayer, Quran, dhikr.</em><br>
  <sub>Kyrgyz · Русский · English</sub>
</p>

<p align="center">
  <a href="https://tdjamaat.vercel.app">tdjamaat.vercel.app</a>
</p>

<p align="center">
  <img src="docs/readme-signin.jpg" alt="The opening page at night: the name under a slowly turning medallion, the Bismillah, and the sign-in card" width="100%">
</p>

---

This is a personal project. It began as something small for a circle of
friends and grew, one evening at a time, into the page we open first in
the morning and last at night. It is shared here as it is.

## What it holds

- **My Day.** The prayer whose time it is, inside a dial that fills as its
  time passes, and the day laid out from Fajr to Isha.
- **Prayer times** for many cities or the phone's own place, worked out on
  the device, with Tahajjud, Ishraq and Duha.
- **Quran.** The Madinah mushaf, the meaning in Kyrgyz, Russian or English,
  recitation, tajweed colours, and a quiet record of where you stopped and
  how far a khatm has come.
- **Tasbihat** after each prayer, **dhikr** with a counter, the
  **Jawshan** read in a hundred parts, and **duas** from the Quran and
  Hisn al-Muslim.
- **Calendar and fasting.** Hijri months, the holy nights, sunnah fasts,
  make-up fasts, and a plan for each day.
- **Challenges.** Seventy nights of Tahajjud across Rajab, Sha'ban and
  Ramadan; a challenge for each month, at the level you choose.
- **Notes.** A notebook of pages, typed or written by hand.

Everything above opens without an account and works offline. An account
only keeps your own counts the same on every device.

<p align="center">
  <img src="docs/readme-day.jpg" alt="My Day by day: the prayer whose time it is, inside the dial" width="24%">
  <img src="docs/readme-quran.jpg" alt="The Quran page at night: where you stopped, the khatm" width="24%">
  <img src="docs/readme-prayer.jpg" alt="Prayer times as the sun's path across the day" width="24%">
  <img src="docs/readme-challenges.jpg" alt="Challenges: Tahajjud and the month of Rajab" width="24%">
</p>

## How it looks

The look comes from two places: a printed programme (one serif family,
small capitals, thin gold rules) and the шырдак, the Kyrgyz felt carpet.
Its ram's horn, кочкор мүйүз, is the mark, the border under every title
and the medallion that turns slowly behind the name.

Each page has a form of its own: the prayer times are drawn as the sun's
path, the dhikr hangs like beads on a thread, the moon on the calendar is
tonight's moon. There are two themes, made separately rather than
inverted: warm porcelain by day, black and gold at night, with the sky
tinted by the hour where you are, and at night the stars, Үркөр and
Жетиген among them.

The rules behind the design are written down in
[docs/NURISSIMO.md](docs/NURISSIMO.md), and the rules for its words in
[docs/WRITING.md](docs/WRITING.md).

## Made with

React and TypeScript on Vite, Tailwind CSS, Supabase for accounts and
storage, hosted on Vercel. Prayer times come from
[adhan](https://github.com/batoulapps/adhan-js), on the device. Fonts are
self-hosted; the Arabic is set in the King Fahd Complex's Uthmanic font.

```bash
npm install
npm run dev      # the app, locally
npm test         # tests
npm run build    # type check and production build
```

Running your own copy needs a Supabase project: see [SETUP.md](SETUP.md).

## Sources

- Quran text: the Madinah mushaf (Hafs), King Fahd Complex.
- Kyrgyz meaning: Shamsuddin Hakimov, via [QuranEnc](https://quranenc.com).
- Recitations: [everyayah.com](https://everyayah.com).
- Tasbihat text: [Санарип тасбихат](https://addua.vercel.app), used unchanged.
- Duas: the Quran and Hisn al-Muslim.

Religious texts are used exactly as received from these sources and are
never typed or altered by hand.

## Thanks

The first tdJamaat, and the idea itself, came from Muslim
([@Muslim04](https://github.com/Muslim04)). This is a rewrite, with much
love for the original.

<p align="center"><sub>Made by Nur Kanybekov.</sub></p>
