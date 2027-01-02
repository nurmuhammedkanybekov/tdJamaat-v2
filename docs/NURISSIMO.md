# Nurissimo — the design of tdJamaat

*Nur* is light. Nurissimo is the way tdJamaat is drawn: an engraved page in
gold, lit from one place, where every ornament means something and nothing is
there only to fill space.

## The light

- **One source.** A page has one light at most: the sun on My Day, a soft
  glow behind a medallion, a halo around the one thing that matters now.
  Light moves with meaning — the sun crosses the sky by the hour and leaves
  its road on the dial behind it; the moon does the same by night. Nothing
  is lit ahead of where we are.
- **Gold is earned.** Gold marks what is now, what is chosen, what is done.
  Everything else is ink and paper.
- **Shafts, not beams.** Light falls in soft, uneven shafts that sway
  slowly; never hard straight lines.

## The page

- **Flat ruled leaves.** No rounded cards, no pills, no drop shadows on
  everything. Content sits on the page, separated by hairlines.
- **Gold hairlines.** A rule is 1px, gold or ink at low strength, often
  fading at both ends. A section begins with a gold rule ending in a diamond.
- **Diamonds.** The one shape: a square turned 45°. A diamond is a bullet,
  a checkbox, the mark under the current tab, a prayer on the dial, the
  frame around a language code. Filled = done/now; outlined = not yet.
- **Engraving.** Medallions, ram's-horn bands, arches — drawn as thin lines
  at low strength, behind the content, turning very slowly if at all.
- **Paper.** Light mode is warm paper (cream), dark mode is warm night
  (never pure black, never blue-grey).

## Frame, arch and glass

- **The frame** (`--frame`) is the border of an old mushaf: cut-in corners, two
  gold lines, the ram's horn. One on a page, for the thing the page is about.
- **The mihrab** (`--mihrab`) holds the prayer of this hour, and nothing else.
- A prayed prayer turns gold and filled. One dot is alone, two are with the jamaat.
- **Glass** is for what is touched: the bar, the menu, tabs, buttons, plans.
- **Lists lie open on the page**, with hairlines. Do not put every block in a
  rounded box: that is what makes a page look like a template.
- The horn stands before a section's name.

## The horizon and the cloth

- **The sky and the clock lead.** Stars, constellations and the moon are what one
  loves here. What stands below them helps and asks for no attention.
- Far behind the clock stands the real Kyrgyz Ala-Too with its many peaks, as seen south
  of Bishkek, rendered from open elevation data (Mapzen terrain tiles, SRTM). Kept as
  masks: the body, and the light on the snow from the east before noon and from the west
  after it. The snow is seen, the foot melts into mist, and no peak is brighter than a word.
- **The mosque is built of the prayers.** Six arches are the six times of the day, and each time
  is written in its own arch. A lamp hangs in the arch of now; the arches behind it keep a little
  of its light, the ones ahead wait. The light of the hour walks along the ground. It is wide and
  low, drawn in one fine line (`DayMosque.tsx`), never a small icon and never a 3D model.
- The land behind it has one great mountain, a smaller mass across the valley and low ridges
  between. Peaks of one size in a row look like teeth.
- No row of icon, label, icon, label. A thing stands where it belongs: the city in the date,
  the prayer times open their own page, and the qibla is a real needle under the mosque,
  turned to the true bearing of the city.
- The clock says one prayer and how long is left. White is for reading, gold is for now.
  Tahajjud has its own fine line inside the ring, and its name and time are written along it.
  The names of the prayers are in capitals, here and under the arches.
- Kyrgyz and Russian have display letters of their own, as slim and as tall as the Latin ones
  (`Nur Display`, and the finer `Nur Large` for the two biggest words). Never let them fall back.
- A word to a newcomer is one short line. It never repeats the question under it.
- **An instrument, not a poster.** The clock stands alone in the sky; nothing touches it.
  Around the ring goes a scale of hours; on the face the twenty-four hours are joined into one
  faint star, which leaves the middle open. The light of this prayer gathers toward the hour.
- The sky is quiet: stars, constellations and the moon. No star trails, no lines around the clock.
- One gold line. The clock, the mosque and the horizon are drawn by one hand
  in one tone. Whole is what has passed of the day, dotted is what is to come, on the clock
  and on the line alike. Prayers are small upright diamonds; the one of now wears a second
  outline; the time of this prayer is a band of light that fills. No colour ring, no numerals.
- Waiting is the emblem alone, with a light going round its ring. At the start the horn draws
  itself and the moon rises over it. No arch here: an arch with a lamp looks like a prayer rug.
  The picture lives in index.html and in `Counting.tsx` alike, so change both.
- The login card wears the same mushaf frame as the other pages, and the rosette around
  the emblem is always whole.
- The first screen fits one screen on a phone, a tablet and a laptop.
- The login keeps its emblem, the basmala and the framed card.
- **The cloth** (`Weave.tsx`) is a faint pattern behind a page, and it means
  something: star and cross for the Quran, twelve points for the calendar,
  mihrabs for the prayer, beads for the tasbihat, the kerege for the house, the
  shyrdak's horn for the jamaat, tumar for the challenges.
- Duas, the counter, fasting, notes, the account and everything one reads in
  full have no cloth. The plain pages are what makes the others special.
- Nothing behind runs through the words: cloth and stars keep to the sides, and
  there is no medallion behind a title, an ayah or a number.
- No six-pointed stars: they are read as another sign.

## Type

- **Display** (the serif) for names: a page's title, a prayer, a house, a
  number that is the point of the screen.
- **Text** for reading and for labels. No capitals with wide spacing: they are hard
  to read and make a page look like a template. Nothing smaller than .72rem.
- Numbers are tabular wherever they line up.

## Motion

- Slow and few: a sun that drifts, stars that breathe, a diamond that turns
  when opened. Everything stops for people who ask for reduced motion.

## Words

- Plain and warm, in the person's language (see WRITING.md).
- **Privacy first.** Anything a visitor can see speaks of the app only —
  never of the jamaat, its houses, its people or how it is run.

## Checklist for a new screen

1. Is there exactly one thing in gold that says "here, now"?
2. Are the separations hairlines, not boxes?
3. Is every ornament engraved (thin, faint) and meaningful?
4. Does it fit a phone without sideways scrolling, in both themes?
5. Would a stranger learn anything private from it?
