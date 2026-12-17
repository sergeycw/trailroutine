## Context

Answers of the servers for a place without imagery (2026-12-17):

- ESRI: `200` with a gray picture «Map data not yet available». With `?blankTile=false` it is `404`, but without CORS headers, so a browser sees a network error.
- Bing with `n=z`: `200` with no bytes.

Forty random tiles for each region and zoom: ESRI had no imagery at zoom 18 for 12 tiles in the Caucasus, 23 in Central Asia and 29 in Siberia; at zoom 16, for none of them. Bing had imagery for all tiles in the Caucasus and Central Asia, and no imagery for 11 tiles in Siberia at zoom 16.

## Decisions

- **The layers come back [владелец 2026-12-17].** This cancels the removal in `satellite-imagery-gaps`.
- **A tile handler makes a missing tile a `404` [агент].** MapLibre takes the tile of a smaller zoom only after an error with the status 404. An empty tile stays a hole, and a network error stays a hole with a toast. The catalog keeps the real addresses, and the requests go to the handler in `transformRequest`, as for the tiles of OpenFreeMap.
- **For ESRI, a second request tells a missing tile from no network [агент].** The address without `blankTile` has CORS. If it answers, only the imagery is missing. This request is only for missing tiles. Alternative: compare the gray picture by its size; this breaks when ESRI changes the picture.
- **The tiles go up to zoom 19 [агент].** Both servers have them in cities, and the other places are now enlarged. The old layers stopped at 18.
- **Google Satellite stays the satellite circle [агент].** It is the circle on production now, and the circle remembers the last choice: after ESRI from the list, the circle is ESRI.
- **`REPLACED_LAYERS` is removed [агент].** It had only these two codes.

## Risks

- The licenses. The official way to ESRI World Imagery is an ArcGIS key. The free accounts of Bing Maps ended on 2025-06-30, and the service itself ends on 2028-06-30. The app uses the open tile addresses without a key, as it did before 2026-12-15, and the providers can close them at any time. The weekly `layer tiles check` finds that.
- A user whose saved selection changed from `E` or `I` to Google Satellite after 2026-12-15 keeps Google Satellite.
