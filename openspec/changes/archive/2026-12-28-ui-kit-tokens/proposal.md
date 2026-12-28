# Proposal

## Why

The owner has a UI kit («sergeycw UI») and wants trailroutine to use it. The full move is large. This change is step 1: it changes only colors, fonts and corner radii. The owner looks at the result on the live site and then decides on the other steps.

## What Changes

- The interface takes the colors of the kit: petrol accent, cool light panels, warm red for destructive actions.
- Headings are in Jost, other text is in Golos Text. The site serves both fonts itself.
- Panels stay glass over a map and become solid over satellite imagery.
- The steepness steps of the elevation profile take shades of petrol.

Not in this change: button sizes (they stay 36 px), list rows (24 px), the default track color (blue), a dark theme, the component shapes of the kit.

## Capabilities

### Modified Capabilities

- `web-client`: colors and fonts of the kit, glass over imagery, confirm buttons, geolocation button
- `tracks`: accent of the ruler button
- `route-editing`: accent of the routing indicator

## Impact

`web/src/index.css`, the headings of three panels, `web/privacy.html`, font packages in `web/package.json`.
