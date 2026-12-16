# Design

## Context

`LabelTooltip` is in the right column from the change `layers-one-list`. The owner asked on 2026-12-16 for a clean interface without extra information.

## Decisions

- **`LabelTooltip` instead of `title` on each icon button [агент].** Cut texts (a track name, the attribution of elevation data) and the hint of the saved state keep `title`: they are texts, not buttons. The search field keeps `title` too: Base UI opens a tooltip on keyboard focus, and it would cover the search hint. The geolocation button and the attribution button belong to MapLibre and keep its `title`.
- **Circles only for the basemaps [агент].** The preview needs a circle of its own. The other buttons stand in capsules, so the column shows what belongs together.
- **The zoom and the geolocation stay two MapLibre controls [агент].** CSS joins them into one capsule. One control would need a copy of the MapLibre geolocation.
- **In a low window the buttons of the layers capsule go away first [агент].** `All layers` stays, and it has the same layers. The height is a multiple of the button height: no half of an icon shows.
- **White glass with opacity 0.9 above imagery, not dark glass [агент].** Dark glass needs a second set of icon, text and border colors. The attribute `data-imagery` on `<html>` also reaches the portals.
- **«Done» keeps the long name for screen readers [агент].** The accessible name is «Done, finish editing»: it starts with the visible word. On a phone only the check mark fits.
- **Only appearance has a transition [агент].** 150–200 ms, and none with `prefers-reduced-motion`. A transition on close would keep dead panels above the map. The class is `animation-duration-*`: `duration-*` also starts a transition of all properties.

## Not done

- **Collapsible sections in `Configure layers` [агент].** The dialog has 27 catalog rows, and the search is faster. Sections would hide the check boxes.
- **A drawn-in route line and a morph of the top row [агент].** The running dots already show a pending leg. A morph of two different rows needs a layout animation library.
