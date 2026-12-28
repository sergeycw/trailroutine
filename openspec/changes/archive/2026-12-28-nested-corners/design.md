# Design

## Context

Two rounded corners look parallel when they have the same center: inner radius = outer radius - padding. Before this change the values were, for example, 28 - 4 with an inner radius of 16 px in a menu, and 28 - 6 with 20 px in `All layers`.

## Decisions

- **20 / 8 / 12 for menus and popovers.** All three values are steps of the kit (`rounded-lg`, `p-2`, `rounded-sm`), and the outer radius is the same as in the panels of the route zone. A radius of 28 px needs a padding of 16 px, which is too much for a menu.
- **28 / 16 / 12 for dialogs.** A dialog is larger than a menu, and its padding of 16 px stays. A radius of 20 px would need an inner radius of 4 px.
- **The panel of a shared route: 28 px with a padding of 20 px.** The exact inner radius is 8 px. The photos and rows have 12 px, as in the other panels: they are not in the corners of the panel.
- **The change is in `components/ui/` first**, thus a new menu, popover, dialog or field gets the correct corners. Class overrides of the padding in single popovers are removed.
- **The scale in `index.css` does not change.** The buttons and the map controls use the same steps, and the owner did not decide on them.
- **The glass border adds 1 px.** The real distance from the edge is 9 px with a padding of 8 px. The difference is not visible, and a value of 11 px is not a step of the kit.
- **`All layers` is 4 px wider**, thus the names of the layers keep their width with the larger padding.

## Risks

- A popover with its own padding breaks the rule again. The browser test checks one popover, one menu and one dialog, not each surface.
