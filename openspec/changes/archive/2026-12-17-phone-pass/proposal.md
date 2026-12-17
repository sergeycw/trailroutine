## Why

On a phone, the buttons are 24–36 px, and a finger needs about 44 px. The button column takes two thirds of the height. The editor row cuts the track name to «Omalo …» and hides the ascent and the time. The screen keyboard can cover the name field of a track point. This is change 12 of the design audit of 2026-12-14.

## What Changes

- With a finger as the pointer, the buttons, the menu items and the list rows are 44 px high, and the text fields have a 16 px font. With a mouse nothing changes.
- On a phone, the layer buttons stay at the top right. Street View and the geolocation go down to the feedback button. The zoom buttons go away: two fingers zoom.
- Below 640 px, the editor row and the ruler have two lines: the name with the numbers and the check mark, and under them the tools.
- The name field of a track point stays above the screen keyboard.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: the sizes for a finger, the button column on a phone, the height of menu items, the zoom buttons.
- `route-editing`: the editor row on a narrow screen.
- `tracks`: the name field and the screen keyboard.
- `map-layers`: the buttons that stay above the bottom panels on a phone.

## Impact

- `web/src/index.css` (the variant `touch`, the variables of the button size, the rules of a phone) and the components of `web/src/components/ui/`.
- `web/src/routing/EditPanel.tsx`, `RulerPanel.tsx`, `RoutingButton.tsx`; `web/src/map/at-point.ts`; the right column in `web/src/layers/`.
