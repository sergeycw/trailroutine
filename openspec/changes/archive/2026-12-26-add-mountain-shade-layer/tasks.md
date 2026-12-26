## 1. Shade without the map

- [x] 1.1 Position of the sun, sunrise and sunset, local time of a place (`web/src/layers/shade/sun.ts`, `zone.ts`), unit tests against known values
- [x] 1.2 Shade of a tile from relief tiles (`web/src/layers/shade/shader.ts`), unit tests on a synthetic mountain: shade, high sun, night, seam between tiles

## 2. Layer

- [x] 2.1 Protocol `trailroutine-shade://` with a Web Worker, registration in `maplibre.ts`
- [x] 2.2 `Sh` in the catalog and in the style, `Hs` and its code removed, unit tests updated
- [x] 2.3 Date and time in the store, refresh of the tiles in `BaseMap`

## 3. Control

- [x] 3.1 `ShadeControl` in `MapActions` for desktop and phone, browser tests of the scenarios
- [x] 3.2 e2e: turn on the layer, move the slider, relief only from the fixture

## 4. Finish

- [x] 4.1 `scripts/layer-tiles-check.mjs`, `docs/architecture/`, `AGENTS.md`, `openspec/backlog.md`
- [x] 4.2 Speed in a real browser and a look at the map on desktop and phone sizes
- [x] 4.3 All tests of `web/` green (`check-web.yml` runs them), `openspec validate --all --strict`
