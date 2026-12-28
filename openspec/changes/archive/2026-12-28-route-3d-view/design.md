# Design

## Context

The page looks for photos of Commons and shows one or more of them (`PHOTOS_MIN`, change `relevant-route-photos`). The approved mock has one picture in the place of the photo grid: the full width of the column, 2:1 on a wide window and 200 px high on a phone, no caption, the attribution on the picture. There is no mock for a page with one or two photos and a view.

The measurements below are from 2026-12-28: 20 routes, from 1 to 68 km across, headless Chromium with a GPU on the Mac of the owner, a picture of 640×320 with a pixel ratio of 2. Other programs used the same Mac, so the times have outliers. No real phone took part.

## Goals / Non-Goals

Goals: a picture that shows the whole route and its terrain; little traffic; no WebGL context that stays; no trace of a failure.

Non-goals: a 3D mode of the main map, a view that the reader turns, own photos of the author, a view on the messenger card.

## Decisions

### One still picture

A hidden MapLibre map draws one frame, the app copies the frame to a canvas and removes the map. A browser has a limit of WebGL contexts, and the main map already has one. A live map also keeps its memory while the reader reads the page. The mock is a still picture, and there is no motion to turn off for `prefers-reduced-motion`. The price: the reader cannot turn the view.

One view, not several: each view costs about 1–2 MB and a map start, and the mock has one. A second camera shows the same line from another side.

### Fewer than three photos, after the search

One or two photos show single places, and the reader still does not see the route. Three photos usually come from different parts of the line. The limit is a constant of the page (`PHOTOS_ENOUGH`), not `PHOTOS_MIN`: that number decides if the found photos are good enough to show, and it went from 3 to 1 in `relevant-route-photos`. With one or two photos the view goes after them, because a photo of the place says more. The view waits for the end of the search, or it would appear and go away.

### Our relief grid feeds the map

The app needs the heights before the map: for the flat test and for the camera. It loads the relief around the line (margin of one route length, 4 km at least, four tiles at most) and a coarse relief to the horizon. A MapLibre protocol gives the same grids to the map, so the map loads no relief of its own.

| Relief of the picture | Requests | Traffic |
|---|---|---|
| MapLibre loads its own tiles | 41–58 | 2.6–4.9 MB |
| our grids | 23–41 | 0.6–2.1 MB |

`maxzoom`, `tileSize` and the LOD settings of MapLibre did not help: the LOD settings save 5–25 % and make the foreground blurred.

The relief is from Mapterhorn, as in the basemap `Of`: one tile takes 0.07–0.45 s, and a tile of AWS Terrain Tiles takes 0.76–1.06 s without a cache header. Mapterhorn answers `404` for some tiles of the sea, and that is a height of zero.

### Flat route

The app takes the heights within 2 km of the line, without the lowest and the highest 2 %. The route is flat when the range is less than 250 m, or less than 1.5 % of the extent of the route.

| Route | Range, m | Extent, km | Range / extent | Result |
|---|---|---|---|---|
| Novgorod region | 50 | 5.7 | 0.009 | flat |
| Lisbon | 84 | 1.0 | 0.083 | flat |
| Český Krumlov | 166 | 0.6 | 0.264 | flat |
| Passau – Linz | 330 | 68.3 | 0.005 | flat |
| Catbells | 318 | 4.7 | 0.067 | view |
| Tbilisi, town | 322 | 1.6 | 0.206 | view |
| Sabaduri, bike | 1041 | 31.2 | 0.033 | view |
| 13 mountain routes | 564–1872 | 2–14 | > 0.1 | view |

Both limits are in a gap of the data: between 166 and 318 m, and between 0.005 and 0.033. The test costs two to four relief tiles (160–840 KB) and 4 ms. A flat route starts no second map.

### Camera

Pure functions try 24 directions with 4 pitches (72°, 66°, 58°, 50°). For each direction the nearest camera that has the whole line in its part of the picture has an exact solution, because each edge of the picture is a plane. The line takes at most 82 % of the half width, 50 % up and 78 % down: the mountains behind the route need the place at the top.

The score is the visible part of the line (rays over the relief), plus 0.25 × the filled part of the picture, plus 0.2 for a low camera, plus 0.08 for the sun behind the camera. The sun of the imagery is in the south in the northern hemisphere. The weights come from a look at the pictures of the 20 routes. The choice takes 8–13 ms. The terrain has an exaggeration of 1.4: from this distance the real one looks flat.

### Order of the steps and the place on the page

An empty element watches for the screen (`IntersectionObserver`). Then the app loads the code and the relief and does the flat test, and only a route with a relief gets a block. The block has its final size at once, so the text below moves one time. A flat route moves nothing.

### Failures

Each step rejects, and the component removes the block: no WebGL, a failed tile, 15 s without the relief or 15 s without the picture. One failed imagery tile is enough, because a picture with a hole looks like an error of the app. There is no message and no report to Sentry: the reader did not ask for the picture and can do nothing.

### Attribution

The text of EOX and the link to Mapterhorn are on the picture, from the same constants as the attribution of the map. The attribution of the map itself does not list them when the map shows another basemap.

## Risks / Trade-offs

- [The imagery is 10 m for one pixel] → steep faces look stretched, and the camera is 3.5 km from the line or more.
- [One picture costs up to 2.1 MB on a phone network] → the code and the tiles load only when the place comes near the screen; the pixel ratio is 2 at most.
- [A slow phone draws the frame for some seconds] → the block shows a quiet background until then. A real phone was not measured.
- [The attribution of EOX takes three lines on a phone and can cover the lower end of the line] → the license needs the text; the camera keeps the line above the lowest 11 % of the picture.
