## Context

The owner asked for the hand over all controls. The design guides of Apple and Microsoft keep the hand for links, but on the web users expect it over all controls.

## Goals / Non-Goals

**Goals:** one rule for all controls, also for the controls that come later.

**Non-Goals:** the pointers of the map, of the color picker and of the profile graph.

## Decisions

- One rule in `@layer base` of `index.css`, not a class on each component. A bare `<button>` gets the hand too, and a utility class can still replace it.
- The menu items get the class in `dropdown-menu.tsx`: shadcn sets `cursor-default` there, and a utility wins over the base layer.
- A button with `aria-disabled` keeps the arrow. The pin of a basemap at the limit is such a button: a press only shows the reason.
- The label of a text field keeps the arrow: a press on it only moves the focus.
