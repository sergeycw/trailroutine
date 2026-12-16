## Context

The basemap `Of` has three MapLibre sources: the vector map (OpenFreeMap), the relief and the contour lines (archive `quiet-outdoor-style`). Production, 1200×800, the first load near Kazbegi: the vector tiles came in 0.6–0.7 s, the relief tiles in 1.3–2.9 s. The relief source and the contour library loaded the same tiles twice: 42 requests.

## Decisions

### One handler gives the three parts of a tile

**[агент]** The three sources go through one MapLibre protocol, `trailroutine-outdoor` (`outdoor-tiles.ts`). The map tile waits for the data of its relief and contour lines. The relief and the contour lines wait until MapLibre draws the map tile (`sourcedata`): MapLibre parses a vector tile longer than a relief tile, and with a wait for the data only the relief was first, by 5–100 ms in Chromium and up to 450 ms in WebKit. Now the gap is 1–2 frames, and up to 0.1 s at the first load in WebKit.

Alternatives:
- Hide the whole map until all tiles are ready: the map would be empty at each move.
- Show the relief with a fade: the switch stays, only softer.

The vector tile address is in the TileJSON, so `transformRequest` sends the tile to the handler.

### One tile grid

**[агент]** For a map zoom, MapLibre rounds the tile zoom of a relief source and cuts the one of a vector source. Between whole zooms the parts would have different tiles. The relief source has `tileSize` 724 (512 · √2): the rounding gives the same number as the cut. The maximum zoom of the three sources is 14, as in OpenFreeMap.

### Mapterhorn for the quiet terrain

**[агент]** With the AWS tiles, the wait was correct but long: the first map came after 2–2.5 s, and a move showed empty areas. [Mapterhorn](https://mapterhorn.com/faq/) gives open Terrarium tiles through a CDN, without a key and without a request limit, also for commercial use. The first map with the relief comes in 0.5–1 s. A Mapterhorn tile is 512 px, so one tile of the previous zoom serves four map tiles: 12 requests, not 42. The relief has the same detail as before in the mountains of Georgia and more detail in the Alps.

The world has tiles up to zoom 12 (about 14 m per pixel at the latitude of Georgia, the source data are 30 m). Deeper tiles exist only for some countries and give `404` in the others, so the app does not ask for them.

`Hs` and `Ct` stay on AWS Terrain Tiles (owner decision in `record-new-ui-decisions`), and they do not wait for the map.

### The wait has a limit

**[агент]** 3 s after the part is ready. Then the map comes alone, and the relief comes later. An error of the relief ends the wait at once. A tile that MapLibre drops also ends the wait: MapLibre loads 16 images at a time, and a waiting tile holds a place.

## Risks / Trade-offs

- Mapterhorn has no SLA. If it fails, the map has no quiet relief and no message, as with AWS before. The weekly `layer tiles check` sends a letter.
- The first map comes later than the map without the relief did: 0.5–1 s, not 0.4–0.7 s.
- The relief at zooms 15 and more is softer where AWS had better data.
