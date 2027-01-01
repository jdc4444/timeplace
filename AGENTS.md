# Rules for anyone working on The World

These come from the owner. They hold for every agent, page, screen size and state. Read them before a change, and check a screenshot against them before publishing.

## Hard rule: no little fades behind bits of text

Never put a gradient, blur, tint, glow, halo, shadow or plate behind a credit, a label, a caption or any other small piece of text. It stands on the picture as it is: plain white on a dark one, plain black on a light one.

This does not change the design of the site. The globe softens into the page beside the list and under the search. That is how the site looks, and it stays. The large 3D map has clean edges and ends where the words begin.

`.github/pack-release.mjs` stops a release that puts a shadow on text, or a fade on anything but the globe (`.stage`).

## Also settled

- A 3D map marks only the one event or place its page is about. Its building gets an outline and keeps its own look; pointing at it or pressing it colors it. Without a known building shape it is one plain dot. A famous landmark in a detailed city needs no mark. Whole cities and lists have none. No pins, stems or names.
- No glow, outline or shadow on text. No cards behind it.
- Raleway at 400 to 500. 600 only for small capitals.
- Nothing holds empty space while it loads.
- No notes about sources or checks on visitors' pages.
- A 3D city shows the real hour and weather there when the day is today.
