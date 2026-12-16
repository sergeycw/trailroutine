# Polish the controls above the map

## Why

The design audit of 2026-12-14 (change 8) found small defects of the controls. System tooltips come after about a second. The right column is ten equal circles. The glass is hard to read above satellite imagery. The button that ends a mode has three different looks and words. Panels appear without a transition. After a key press a focus frame goes around the full map.

## What Changes

- Each icon button of the app has its own tooltip after 150 ms, with the key if there is one.
- The right column has groups: three basemap circles; the heatmap, dated imagery and all layers; Street View; the zoom with geolocation.
- The glass is more opaque above satellite imagery.
- The editor, the ruler and the point mode end with a blue button «Done» with a check mark. Dialogs end with the verb «Save».
- The top row, the track list, the track card and the profile appear with a short transition.
- The map canvas has no focus frame.
- `Configure layers` has a search field. Topo layers of countries have one letter case.

## Capabilities

### Modified Capabilities

- `web-client`: new requirements for tooltips, the column groups, the glass, the confirm buttons and the transitions.
- `map-layers`: a new requirement for the search in `Configure layers`; the button «Save» and the layer names change in three requirements.

## Impact

Only `web/`: components, `index.css`, tests. No new network requests.
