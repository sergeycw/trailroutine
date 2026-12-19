# Proposal

## Why

Owner feedback of 2026-12-19 (screen recording): a choice in a section of `All layers` also changes the basemap that the circle of the section selects, and nothing shows it. The circle has the image of the first basemap of its group, so after a choice of Yandex map the map circle still looks like Google Map. The owner rejected text, a strip of circles and three marked radio buttons (three marked radio buttons do not show which basemap is on the map), and selected variant 3 of the last mockup sheet.

## What Changes

- In each section of a circle, the basemap that the circle selects has its image as a small circle: 24 px with the ring of the circles on the right, and its name in medium weight.
- When that basemap is on the map, its image also has the primary outline, as the marked circle.
- The radio button stays only at the basemap on the map.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: a new requirement «The basemap of each circle in its section».

## Impact

`web/src/layers/QuickLayers.tsx` (the circle target is shared), `web/src/layers/LayerSwitcher.tsx`.
