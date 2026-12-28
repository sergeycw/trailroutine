# Design

## Context

`--radius` is 20 px, and `rounded-xl` is 1.4 times this value. The components kept `rounded-xl` from the time when `--radius` was smaller.

## Decisions

- **Variant C: radius 20 px, padding 14/16/12 px in the track card** (owner 2026-12-28). The other variants were 28 px with the old padding, 28 px with a padding of 18 px, and 16 px. With 28 px the card needs much more padding and hides more of the map. A radius of 16 px is not a value of the kit.
- **`rounded-lg` in the components, not a new token.** A change of the scale in `index.css` also changes menus, dialogs and the bottom panels, and the owner did not decide on them.
- **One radius for the whole route zone.** The panels replace each other in the same place, so a different radius is visible as a jump.
- **The rows of the editor, of the ruler and of the points keep their padding.** They are one line high, and their buttons are round.
