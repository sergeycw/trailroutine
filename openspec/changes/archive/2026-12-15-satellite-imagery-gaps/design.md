# Design

## Context

«Satellite by date» (`Hls`) draws the HLS tiles of NASA GIBS for one date. The archive `add-dated-imagery` took the dates from Earth Search: each Sentinel-2 and Landsat scene above the map center. HLS is a product that NASA makes from these scenes, and it does not have all of them.

Measurements of 2026-12-15:

- Kazbegi: Earth Search had 16 days in the last month; GIBS answered with transparent tiles for 2026-12-13, 2026-12-09, 2026-11-29, 2026-11-21 and 2026-11-19, and with `404` for 2026-12-14. The default date was 2026-12-09 (cloud cover 4 %), a day without imagery.
- Tiles with imagery at `m=11` for the default date, production against this change: Kazbegi 5 and 20 of 20, Altai 1 and 17, Khibiny 0 and 20. Tbilisi, Svaneti, the Pamirs, Crimea, the Fann Mountains and the Tatras have the same date and the same result. In the Alps the date changed from 2026-12-11 (20 tiles) to 2026-12-08 (16 tiles).
- Sentinel-2 cloudless (`S2`): all tiles answer `200` with imagery and CORS at zooms 6 to 14 in seven regions, the median is 120 to 240 ms. This layer has no fault. The proxy is not involved in either layer.

## Decisions

- **The dates come from the granules HLSS30 and HLSL30 of NASA CMR [агент].** GIBS draws its layers from these products. CMR needs no key, answers with `Access-Control-Allow-Origin: *`, and one request for 90 days is about 40 KB. Alternative: keep Earth Search and probe a GIBS tile for each date; that is 30 to 40 tile requests for one list.
- **The date button says «No imagery here» [агент].** A date stays when the map moves, and the satellites pass over different regions on different days. The app does not change the date itself: the date can come from a link or from the user. One click on the button opens the dates of the new place.
- **The notice reads the GIBS tiles of the map center, not the granule list [агент].** CMR misses some granules that GIBS draws (Landsat of 2026-11-25 over Tbilisi), so a notice from the list would be false above a visible image. The check loads the two tiles that the map shows at its center, so they are usually in the browser cache. It waits 400 ms after the map stops.
- **ESRI Satellite and Bing Satellite are removed [владелец 2026-12-15].** Their gaps at zoom 18 are not fixed.
- **The satellite circle is Google Satellite [агент].** It was the next layer of the menu and has details up to zoom 18; Sentinel-2 cloudless has 10 m per pixel.
- **The codes `E` and `I` open Google Satellite [агент].** Without a replacement, an old link with `l=E` would open the topo map. The replacement is in `REPLACED_LAYERS` of the catalog.
- **Two scenarios of the spec get the topo circle OpenFreeMap Outdoor [агент].** They still had Tracestrack Topo from the time before `openfreemap-default-basemap`; the tests already checked OpenFreeMap Outdoor.

## Risks

- A satellite pass covers a part of the screen at small zooms: a part of the map can stay gray at the edge of the pass, and the notice is only about the center.
- A day that GIBS has and CMR does not have is not in the list. The field «Other date» still opens it.
- Google Satellite has no license for this use, as Google Map (backlog, «Лицензии слоёв и поиска»). It is now the first satellite layer.
