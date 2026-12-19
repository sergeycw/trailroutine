## Context

The old client (`git show 015be893:src/lib/leaflet.layer.yandex/index.js`) used the same open tile addresses without a key. It moved each Yandex tile down by the difference of the two projections.

Answers of the servers (2026-12-19):

- `core-renderer-tiles.maps.yandex.net` with `projection=web_mercator` gives Web Mercator tiles. Rivers, forests and the road E30/M-5 match the tiles of OpenStreetMap at zoom 11 and 14. Without the parameter, the tiles are in EPSG:3395.
- `core-sat.maps.yandex.net` ignores `projection`: the bytes are the same. A tile without imagery is `404`.
- Both servers send `Access-Control-Allow-Origin: *`.
- The official Tiles API needs a key, has no satellite, and does not let an app keep tiles.

## Decisions

- **As the old client: the open addresses without a key [владелец 2026-12-19].** Alternative: the official Tiles API with a key from the owner; it has only the map.
- **The map asks the server for Web Mercator [агент].** `projection=web_mercator` removes the work in the browser for the map. `scale=2` gives a 512 px tile with the same look: sharp on a retina screen. The language is the language of the browser, as in the old client.
- **The satellite goes through a tile handler [агент].** For a Web Mercator tile, the handler gets the one or two Yandex tiles under it and draws them in 16 strips. In one strip the difference of the projections is less than a pixel. A `404` of a source tile makes the whole tile a `404`, so MapLibre enlarges a tile of a smaller zoom, as for ESRI and Bing.
- **The places in the groups [агент].** The map is after Google Map in the circle of maps, the satellite is after Bing Satellite. In the order of drawing, the map is before Google Map and the satellite is after «Satellite by date».

## Risks

- Yandex can close the open addresses or change them at any time. The weekly `layer tiles check` finds that.
- The terms of Yandex for the open addresses are not clear. The old client used them for years.
