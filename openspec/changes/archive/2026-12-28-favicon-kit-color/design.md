# Design

## Context

`favicon.svg` is the source. `scripts/favicon.mjs` makes `favicon.ico` and `apple-touch-icon.png` from it. An SVG icon cannot read the CSS variables of the page, so it holds its own copy of the colors.

## Decisions

- **Variant A: background `#0f5663` (`--primary`), trail `#fafcfc` (`--primary-foreground`)** (owner 2026-12-28). These are the colors of the main buttons. A lighter petrol `#1b7f90` is easier to see in a dark tab, but the site does not use it. A light background with a petrol trail almost disappears in a light tab.
- **A unit test compares the icon with `index.css`.** The colors are a copy, and the next change of the accent color must not leave the icon behind again.
- **The icon in `card.jpg` is replaced in the picture.** The rest of the picture is the same. No script makes this file, and a new screenshot of the map is not necessary.

## Risks

- Browsers keep an icon in their cache. A returning user can see the blue icon for some time. A new file name is not worth it: the effect is only visual.
- Messengers keep the preview of a link. An old message keeps the old picture.
