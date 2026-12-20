# Design

## Decisions

- **A snowfall at the start, not all the time.** [владелец] Snow for 6 s after the map loads, then a fade of 3 s. A user who builds a route sees a still map. The owner chose it from video of three variants: quiet snow all the time, sparse snow all the time, a snowfall at the start.
- **The season: December 20 to January 7, local time.** [владелец] Out of the season the snow does not start, so a forgotten removal is harmless. The removal is in the backlog, «Сопровождение».
- **A 2D canvas in the map container.** [агент] The canvas has `z-index: 1`: above the map, under the containers of the map controls (`z-index: 2`) and under all panels of the app, which come after the map. `pointer-events: none`: the clicks go to the map. A canvas does not touch the style of MapLibre, so the snow does not change the map, the tests of the map or the tiles.
- **A fade instead of falling out.** [агент] A slow flake needs about 40 s to cross a window of 800 px. A fade of 3 s gives a sure end.
- **30 frames per second, about 110 flakes on 1280×800, fewer on a smaller window.** [агент] A slow flake looks the same at 30 frames, and a phone spends less battery. A white flake has a faint dark rim: without it, the flake is not visible over the light basemap.
- **No snow with `prefers-reduced-motion: reduce`.** [агент] The app does the same for its other animations (`index.css`).
- **One snowfall for a page load.** [агент] The effect depends only on the map. A new `now` of a render does not start the snow again.
- **Easy removal.** [владелец] All code is in `web/src/seasonal/`: `snow.ts` (the canvas, no React), `season.ts` (the dates), `NewYearSnow.tsx` (the start after the load of the map) and their tests. `App.tsx` mounts `NewYearSnow` with one line. The browser tests start out of the season (`NAME_DATE`), so the other tests do not see the snow.

- **Two paths for all flakes.** [агент] One fill for each flake gave 220 fills a frame. Two `Path2D` objects give two fills a frame.
- **No snow in e2e.** [агент] The e2e context has `reducedMotion: 'reduce'`, so a run in the season does the same work as a run out of it. Each load would otherwise draw the snow for 9 s, and the tests reload the page often. The browser test of the snow checks the snow.

## Risks

- A weak phone draws a full-window canvas for 9 s after each load. The snow runs at 30 frames a second and has two fills a frame.
