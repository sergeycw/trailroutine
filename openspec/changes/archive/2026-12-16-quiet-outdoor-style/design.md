# Design

## Context

The basemap `Of` is an own style (`web/src/layers/outdoor.ts`) on the OpenFreeMap tiles. The relief `Hs` and the contour lines `Ct` are overlays that are off by default. The owner named mapmagic.app as an example of a crowded map.

Real tiles were checked on 2026-12-16. `name:latin` is there for 92 of 93 places and 55 of 67 named peaks at Kazbegi, and for 712 of 736 streets in Tbilisi. In Borovichi it is there for 6 of 27 places and for no street out of 273.

## Decisions

- **Variant «A. Quiet»** **[владелец]**. The sheets had the current style and three variants: quiet, classic topo, almost monochrome. The quiet one keeps the land cover readable and leaves the color to the trails and the tracks.
- **Latin script, and the local name in small text under towns and villages** **[владелец]**. Peaks, rivers and streets have one line. Without a Latin name, the local name is the label: there is no transliteration in the browser.
- **The relief and the contour lines are a part of the basemap, not overlays that are on by default** **[агент]**. With `DEFAULT_SELECTION = Of/Hs/Ct`, users who saved `Of` would not get the new look, each link would have `l=Of/Hs/Ct`, and the overlays would also stay on over a satellite image. As a part of the style, they come and go with the basemap.
- **`Hs` and `Ct` replace their quiet part** **[агент]**. They draw the same data stronger: both at the same time would give double shadows and double lines.
- **The terrain sources have their own code `terrain`** **[агент]**. With the code `Of`, an error of the relief would start the fallback of the full basemap to Tracestrack. Errors of `terrain` give no toast: the user did not turn it on, and the map is good without it.
- **The relief source has `tileSize: 512`** **[агент]**. It loads the tiles of one zoom less: four times fewer tiles, and the same ones that the contour lines load. The shadows are softer, which fits the quiet look. At 640×480 a view is 66 to 202 KB of relief.
- **No elevation on the contour lines** **[агент]**. The numbers were a part of the crowded look. `Contour lines` has them.
- **The name of a new track is in Latin script** **[агент]**. The rule was «as on the map labels», and it stays. The browser language is not used for it any more.
- **The thumbnail of `Of` has its own place** **[агент]**. At the place of the topo group, the pale style was a gray-green spot on the 36 px circle.

## Risks

- AWS Terrain Tiles now get requests from each visitor of the default map. It is the public dataset of the AWS Open Data program, without a key. If it fails, the map has no relief and no contour lines, and the rest works.
- The contour lines load the library `maplibre-contour` and its worker on the default map from zoom 11 of the address.
