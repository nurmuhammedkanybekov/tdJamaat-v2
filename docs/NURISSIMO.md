# Nurissimo — the design of tdJamaat

*Nur* is light. Nurissimo is the way tdJamaat is drawn: an engraved page in
gold, lit from one place, where every ornament means something and nothing is
there only to fill space.

## The paper

Every page is one sheet of cold pressed paper in the light of the hour. `src/utils/hour.ts` holds the colours of the day (dusk and dawn
over Ala-Too), `src/theme.ts` paints them once a minute as CSS variables, and `src/wall.css` draws with them. It loads
after `index.css` and has the last word.

- A person chooses **by the hour** (the default), **light** or **dark** in the menu. Light and dark also follow the hour,
  but stay on their side.
- Any real day is laid over the same canonical day, so Maghrib looks like Maghrib in June and in December.
- Ink, muted ink and the accent are chosen for contrast against the wall of that minute. Never write a colour by hand:
  use `--text-*`, `--gold` (the accent), `--border*`, `--wall-*`, `--sh` (the shadow).
- The reading papers (sepia, dusk) are the wall at one fixed hour: `setPaper`.

## Three things made of it

- **A pressed place** (`--niche`, `--niche-in`) lies deeper than the sheet. What is read on its own stands in it: the
  Quran one is reading, the ayah of the day, the tasbihat, the login form. One on a page, two at most.
- **A leaf** (`--sheet`, `--sheet-in`) lies on the sheet: lists, months, counts.
- **Glass** (`--glass`, `--lens`) is for what is touched: the bar, switches, the answer to a question. The lens shows the
  choice.
- The shadow falls away from the sun (`--dx`, `--dy`). No gold frames, no arches round things, no ornament without meaning.

## The first screen

One picture (`src/app/DayWatch.tsx`, `src/app/world.ts`). A ring turns under a ray that stands still. Inside it stands
Ala-Too over its lake, and the six times stand on the water: the mountain and the times are one place.

- **Nothing is named twice.** The times are also where a prayer is marked. The question of the hour stands under them,
  and the answer leads on to the tasbihat of that prayer.
- A dot for a prayer on one's own, two for the congregation, an open ring for one that waits.
- The ring can be turned: the sky, the light and the name go with it and come back to now.
- The stars are true, in their own colours. The bright ones are alive, one constellation at a time is drawn and named,
  and now and then a meteor falls. At the edge of the ring a dotted line shows the last third of the night.
- It stands still for people who ask for less motion, and rests when it is not on the screen.

## The side bar

A leaf that slides over the page and leaves the page in sight. One column: a sign, a name, and under it what one wants to
know now (478 left, today 1 / 5), or else what is there. The search is at the top, the light and the language at the foot.

## Type

One family, **Ysabeau** (with true ң ө ү), from 500 for text to 700 for what is now. Names of prayers on the first screen
are written in capitals. Arabic keeps its own faces and is never typed by hand.

## Motion

- Slow and few: a sun that drifts, stars that breathe, a diamond that turns
  when opened. Everything stops for people who ask for reduced motion.

## Words

- Plain and warm, in the person's language (see WRITING.md).
- **Privacy first.** Anything a visitor can see speaks of the app only —
  never of the jamaat, its houses, its people or how it is run.

## Checklist for a new screen

- Does it lie on the paper, with no background of its own?
- Is each surface pressed, a leaf or glass, for the right reason?
- Is it right at dawn, at noon, at sunset and at night, and in light and dark chosen by hand?
- Phone 360, 430, tablet 820, laptop 1440; Kyrgyz, Russian, English.
- Is anything said twice?

## Designs kept

The ideas that led here are in `docs/design`: ten ideas, the light tells the time, and two rounds of the window on
Ala-Too. Open the files in a browser.
