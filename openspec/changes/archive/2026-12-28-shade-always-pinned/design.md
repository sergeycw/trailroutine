# Design

## Context

The archive `pinned-overlays` gave six overlays a pin, and `Mountain shade` was one of them. No overlay is pinned by
default, so the column did not show the shade to a new user.

## Decisions

- **A permanent button, not a default pin.** [владелец] A default pin can be removed, and the user must then know about
  pins to get the button back. The heatmap has a permanent button already, and the shade now works in the same way.
- **The button is directly under the heatmap.** [агент] The two permanent overlay buttons stand together, and the pinned
  overlays come after them. The column does not move the shade when the user pins an overlay.
- **The limit of 2 pins stays.** [агент] The shade is not a pin, so the user can still pin two other overlays.
- **An old pin is dropped when the settings are read.** [агент] `normalizeOverlayPins` keeps only the codes of
  `PINNABLE_OVERLAYS`. No migration is necessary.
- **The permanent overlays are a list, `COLUMN_OVERLAYS`.** [агент] `isColumnButton` uses it, so `Configure layers` does
  not show a check box for the shade.

## Risks

- The capsule is one button higher. In a low window the lower buttons of the capsule go away first, as before. They stay
  in `All layers`.
