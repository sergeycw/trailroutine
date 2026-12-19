# Design

## Context

The circles remember the last basemap of their group (`rememberQuickLayer`), and a click on a circle selects it (`quickTarget`). The sections of `All layers` (archive `basemap-sections`) show which basemaps belong to a circle, but not which of them the circle selects now.

## Decisions

- **Variant 3: the image of the circle basemap is a small circle.** [владелец] Mockups on prod: first five variants (circle image, a mark at the right of the row, a strip of circles, text in the section label), then three marked radio buttons, then four marks with one radio button. The owner selected the 24 px image with the ring and the medium name.
- **One radio button.** [владелец] Three marked radio buttons do not show which basemap is on the map.
- **The outline of the marked circle.** [агент] The image of the circle basemap that is on the map gets the same primary outline as the marked circle on the right. So the row on the map looks as its circle, and the other two rows look as unmarked circles.
- **One function for the circle and the list.** [агент] `circleTarget` in `QuickLayers.tsx` gives the circle target for the button and for the list, with the same fallback rule: during the OpenFreeMap fallback the list marks OpenFreeMap, not Tracestrack.
- **The text stays in line.** [агент] The 24 px image has a negative margin of 2 px on each side, so the names of all rows start at the same place.
- **The circle image does not change.** [агент] A circle is a type (archive `quick-layer-menus`); the list shows the link from its side.

## Risks

- The image of Google Map and of Yandex map look alike, so the mark is the ring, not the picture.
