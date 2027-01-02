# Nurissimo — the design of tdJamaat

*Nur* is light. Nurissimo is the way tdJamaat is drawn: an engraved page in
gold, lit from one place, where every ornament means something and nothing is
there only to fill space.

## The wall

Every page is one plaster wall in the light of the hour. `src/utils/hour.ts` holds the colours of the day (dusk and dawn
over Ala-Too), `src/theme.ts` paints them once a minute as CSS variables, and `src/wall.css` draws with them. It loads
after `index.css` and has the last word.

- A person chooses **by the hour** (the default), **light** or **dark** in the menu. Light and dark also follow the hour,
  but stay on their side.
- Any real day is laid over the same canonical day, so Maghrib looks like Maghrib in June and in December.
- Ink, muted ink and the accent are chosen for contrast against the wall of that minute. Never write a colour by hand:
  use `--text-*`, `--gold` (the accent), `--border*`, `--wall-*`, `--sh` (the shadow).
- The reading papers (sepia, dusk) are the wall at one fixed hour: `setPaper`.

## Three materials

- **A niche** (`--niche`, `--niche-in`) is cut into the wall. What is read on its own stands in it: the Quran one is
  reading, the ayah of the day, the tasbihat, the login form. One on a page, two at most.
- **A slab** (`--sheet`, `--sheet-in`) lies on the wall: lists, months, counts.
- **Glass** (`--glass`, `--lens`) is for what is touched: the bar, the menu button, switches. The lens shows the choice.
- The shadow falls away from the sun (`--dx`, `--dy`). No gold frames, no arches round things, no ornament without meaning.

## The stone watch

The first screen (`src/app/StoneWatch.tsx`) is a ring cut in stone that turns under a ray that stands still. It carries
the colours of its own hours, and the prayers are dots on its edge. Under it stands Ala-Too, drawn by
`src/app/windowView.ts` from the real place of the sun, the moon and the stars. The name of the prayer and the time left
stand in the sky, the six times below in a grid. The sky goes over into the wall without an edge, also when a dark wall
meets a bright day. `src/app/HourView.tsx` is the same view for other places (the login page).

## The menu

A page of the same wall. Groups in two columns: icon, name, and one line that says what is there. What the bar already
has is not repeated. At the foot: the light, the language, the search.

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

- Does it stand on the wall, with no background of its own?
- Is each surface a niche, a slab or glass, for the right reason?
- Is it right at dawn, at noon, at sunset and at night, and in light and dark chosen by hand?
- Phone 360, 430, tablet 820, laptop 1440; Kyrgyz, Russian, English.
- Is anything said twice?

## Designs kept

The ideas that led here are in `docs/design`: ten ideas, the light tells the time, and two rounds of the window on
Ala-Too. Open the files in a browser.
