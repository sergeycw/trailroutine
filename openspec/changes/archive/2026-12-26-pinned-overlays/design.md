# Design

## Context

The column has the circles of the pinned basemaps and a capsule with the heatmap, dated imagery and `All layers`
(archive `pinned-basemaps`). The owner approved the look, the list of overlays, the default and the limit on
2026-12-26, from mockups on the live map.

## Decisions

- **An icon button in the capsule.** [владелец] A pinned overlay looks and works as the heatmap button: a press turns
  it on or off, the blue fill shows that it is on, the name is in the tooltip. A circle with a preview would look like
  a basemap, but a basemap replaces the map and an overlay goes on top of it.
- **Six overlays have a pin.** [владелец] They are useful in all countries. The maps of one country (Mapy.cz trails,
  Norway, Finland, Great Britain and others) do not have a pin: a permanent button would show nothing in other
  places. The heatmap already has its button. A custom overlay does not have an icon, and its code changes with each
  edit, so a pin would be lost.
- **No overlay is pinned by default.** [владелец] The interface changes only after the user presses a pin.
- **2 pins at most, no minimum.** [владелец] The capsule with two pinned overlays fits on a phone of 390×664 with
  three circles.
- **The pin and the overlay on the map are independent.** [агент] A pin does not turn the overlay on, and the removal
  of a pin does not turn it off. The pins of the basemaps work in the same way.
- **A separate field `pinnedOverlays`.** [агент] The limits and the defaults of the two kinds are different. An older
  version of the application ignores the unknown field.
- **The icons are in the code of the button.** [агент] `OVERLAY_ICONS` in `QuickLayers.tsx` has an icon for each code
  of `PINNABLE_OVERLAYS`. `quick-layers.ts` stays without imports: `scripts/layer-thumbnails.mjs` reads it.

## Risks

- On a phone of 375×553 with four circles, only the heatmap and the first pinned overlay fit. The second one stays in
  `All layers`, as the dated imagery does now.
