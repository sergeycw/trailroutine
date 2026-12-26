## Context

The owner approved the mock-up on 2026-12-26: only the layer, no change of the elevation profile, no shade of forest and buildings. The measurements of the prototype (Node, one thread, 324 thousand cells): one moment takes 46–132 ms, the first load of the relief 1.1–6.5 s.

## Goals / Non-Goals

**Goals:** a correct shade of the relief in any place, a smooth change of the time, no work and no requests while the overlay is off.

**Non-Goals:** shade of trees and buildings, clouds, hours of sun per day, shade along a route or in the profile, date and time in the address or in `localStorage`.

## Decisions

- **Raster tiles from an own protocol `trailroutine-shade://`.** MapLibre keeps the tiles when the map moves and loads only new ones. A single image of the view has no shade at the edges until the next calculation, and it needs its own life cycle beside the style. A change of the time calls `refreshTiles`: the old tiles stay on the screen until the new ones are ready.
- **The moment is not in the tile address.** An address with the moment changes the source, and MapLibre then removes all tiles before the new ones come: the map flickers.
- **One march along the ray per cell.** From a cell the program goes toward the sun until the relief is above the ray or the ray is above the highest point. The curvature of the earth and the refraction are in the formula. A horizon table for all directions needs a hundred times more work for the first picture.
- **The sun is calculated at the corners of a tile** and is linear between them, so neighbor tiles have no visible seam, and the shade is right for the place and not for the map center.
- **Reach of 20 km**, less for a high sun: a mountain of 5 km above the place cannot throw a longer shade than `5000 m / tan(altitude)`.
- **Terrain from AWS Terrain Tiles**, the same address as the contour lines: the data is worldwide, and the browser shares its cache.
- **Calculation in a Web Worker.** The map stays smooth during the drag of the slider.
- **Time zone by an own file `zones.ts`** and the offset by `Intl`. `scripts/time-zones.mjs` makes the file from `tzf-wasm` 2.0.3 (borders of timezone-boundary-builder, OpenStreetMap data, ODbL; the header of the file has the attribution). The npm library `@photostructure/tz-lookup` gave a wrong zone near borders. A longitude rule (15° per hour) is wrong by up to 3 hours and does not know summer time. A request to a service adds a dependency on a server.
- **The wall clock is the state** (date and minutes), not the moment: when the map moves to another time zone, «9:00» stays «9:00».
- **The control is one row at the bottom, and a card of two rows in a narrow or low window** (less than 48rem wide, or a phone on its side): one row covered the attribution button and the scale bar there.
- **The date and the time stay only in memory**: a link or a reload gives today and the current time.
- **`Hs` is removed without a replacement in links**: the parser of `l=` already skips unknown codes, and the saved selection is filtered by the catalog.

## Risks / Trade-offs

- [At a low sun the first picture needs many relief tiles] → the decoded tiles stay in memory, and the next times need no requests.
- [Within about 1 km of a border of time zones the file can give the other zone] → acceptable: the date and the time are visible in the control.
- [Relief cells of 30 m or more] → the shade edge is soft, small rocks are not in the data.
