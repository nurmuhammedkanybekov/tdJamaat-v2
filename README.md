<h1 align="center">tdJamaat</h1>

<p align="center"><em>A day that turns around its prayers.</em></p>

<p align="center">
  <a href="https://tdjamaat.vercel.app"><b>Open the app</b></a> · works without an account, offline, on any phone or laptop
</p>

<p align="center">
  <img src="docs/readme-hours.webp" alt="The first screen at four hours of one day: dawn, noon, sunset and night over Ala-Too and its lake" width="100%">
</p>

The same screen, four times in one day. The ring turns with the hours and
carries their colours. Behind it stands Ala-Too, modelled from elevation
data, in the light of the sun where it really is. At night there are the real
stars of that evening and the moon as it is tonight. The six times stand on
the water, and that is also where a prayer is marked.

It began as something small for a circle of friends and grew, one evening at
a time, into the page we open first in the morning and last at night.

<p align="center">
  <img src="docs/readme-day.webp" alt="My Day on a phone at sunset" width="19%">
  <img src="docs/readme-quran.webp" alt="The Quran: where one stopped, and a plan for a khatm" width="19%">
  <img src="docs/readme-tasbihat.webp" alt="The tasbihat after each prayer" width="19%">
  <img src="docs/readme-times.webp" alt="Prayer times as the path of the sun" width="19%">
  <img src="docs/readme-calendar.webp" alt="The Hijri calendar with fasts and plans" width="19%">
</p>

## What it holds

| | |
|---|---|
| **My Day** | the prayer whose time it is, one tap to mark it, and the day laid out around it |
| **Prayer** | times worked out on the device, a journal, missed prayers counted down to zero, the Qibla |
| **Quran** | the Madinah mushaf, tajweed colours, recitation, meaning in three languages, a khatm plan that adapts |
| **Dhikr** | tasbihat after each prayer, a counter, the Jawshan in a hundred parts, 200 duas |
| **Calendar** | Hijri months, holy nights, fasts, tasks; a notebook for typing and for the pen |
| **Jamaat** | a private part for a real community: weekly results, houses, seasons, challenges, roles |

Kyrgyz, Russian and English, each written by hand and not translated word for word.

## How it is built

React 19 and TypeScript on Vite, Supabase (Postgres, Auth, Realtime), Vercel.

- **A sky that is computed, not drawn.** One canvas paints the scene: 1,300
  catalogue stars in their own colours, the Milky Way along the plane of the
  galaxy, the moon's phase, the mountain lit from the side of the sun, and the
  whole picture once more in moving water. It rests when nobody looks.
- **The theme is a function of time.** Any real day is laid over one canonical
  day, so sunset looks like sunset in June and in December. Every text colour
  is chosen for contrast against the paper of that minute.
- **Offline first.** Everything personal lives on the device and is merged with
  the account when there is internet, so two devices never erase each other.
- **Rights live in the database.** Row level security on every table. A page
  that asks for too much gets nothing, whatever the code in the browser says.
- **Tested.** Over 500 tests on the parts where a mistake hurts: prayer times,
  Hijri dates, fasting, points, merging, and that no text lacks a translation.
  Types, lint, tests and a build run on every push.
- **Few dependencies.** The charts aside, the interface is made by hand.

How it is designed: [docs/NURISSIMO.md](docs/NURISSIMO.md). How it speaks:
[docs/WRITING.md](docs/WRITING.md). The ideas that were not chosen are kept in
[docs/design](docs/design).

```bash
npm install
npm run dev      # the app, locally
npm test         # tests
npm run build    # type check and production build
```

## Sources

- Quran text: the Madinah mushaf (Hafs), King Fahd Complex. Religious texts are
  used exactly as received and are never typed or altered by hand.
- Kyrgyz meaning: Shamsuddin Hakimov, via [QuranEnc](https://quranenc.com).
  Recitations: [everyayah.com](https://everyayah.com).
- Tasbihat: [Санарип тасбихат](https://addua.vercel.app). Duas: the Quran and Hisn al-Muslim.
- Prayer times: [adhan](https://github.com/batoulapps/adhan-js). Stars: the Hipparcos
  catalogue via [d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD). Letters: Ysabeau (OFL).

## Thanks

The first tdJamaat, and the idea itself, came from Muslim
([@Muslim04](https://github.com/Muslim04)). This is a rewrite, with much love
for the original.

<p align="center"><sub>Made by Nur Kanybekov. All rights reserved, see <a href="LICENSE">LICENSE</a>.</sub></p>
