# Design

## Context

`quick-layer-menus` and `custom-bases-in-list` (2026-10-29) put each layer in one place: catalog basemaps and heatmaps in the menus of the column, the rest in `All layers`. The owner replaced this decision on 2026-12-14.

## Decisions

- **All layers are one flat list in one popover, not groups behind chevrons [владелец].** The list has two parts with the labels `Basemaps` and `Overlays`, because one basemap is on the map and many overlays can be. There are no group sections.
- **The circles, the heatmap button and the dated imagery button stay [агент].** They are the quick choice of one click. A circle still remembers the last basemap of its type, now from the list.
- **The order of the basemaps is the order of the circles: topo maps, maps, satellite, dated imagery, custom [агент].** The stacking order of the catalog has no meaning for basemaps, because only one is on the map.
- **A preview for each catalog basemap, none for the overlays [агент].** The images are from the build, as those of the circles, so the list requests no tiles. Overlay tiles are transparent, and an image of 20 px shows nothing. Within a type, the images are of one place, so the rows show the difference of the maps.
- **The search looks in the whole catalog [агент].** A regional map is hidden by default, and the user who types `Norway` wants it now. Without a query, the list obeys `Configure layers`, else 32 rows hide the useful ones.
- **A heatmap in the list replaces the heatmap on the map [агент].** This is the rule of the heatmap button: two heatmaps of one color cannot be told apart.
- **The name of a button is a glass label, 150 ms after the pointer comes [агент].** It is a Base UI tooltip, on the left, where the map is. Touch has no hover, and there the list has the names. The other buttons get the same labels in `chrome-polish`.
- **The message of an empty dated layer is not here.** It is in `satellite-imagery-gaps`.

## Risks

- The list is about 550 px high. In a low window it scrolls, and the overlays are below the fold; the search is always at the top.
- The new images are parts of tiles of third parties, as `G` and `L` before (backlog, the item about thumbnails).
