# Design

## Context

Research and the history of attempts: [basemap-circles.md](../../research/basemap-circles.md). Until now a circle was a type of `QUICK_BASE_GROUPS` with a memory (`quickLayers`). The memory changed with each basemap choice: in the list, at the circle and from a link (`applyLayersParam`).

## Decisions

- **A circle is a pinned basemap.** [владелец] The pin is the only action that changes the circles, and its name says so. CalTopo, Windy and OsmAnd let the user set the short list in the same way. This replaces the decision of 2026-10-28 «a circle is a type»: two topo maps can be circles now.
- **At least 1, at most 4, 3 by default.** [владелец] The default is the three first basemaps of the types: OpenFreeMap Outdoor, Google Map, Google Satellite.
- **The pin is in the rows of `All layers`.** [владелец] Configure layers would be cleaner, but the user would not find it.
- **The heatmap: a check box and radio buttons of the kind, the first overlay.** [владелец] The check box is the heatmap button: it turns the heatmap on and off. The radio is the kind, so the kind that the button turns on is always visible. A choice of a kind turns the heatmap on, else the click looks dead. No «Off» item: the button would then have to remember the kind out of sight again. While the heatmap is off, the radio is muted.
- **The circles go in the order of `All layers`.** [агент] A new pin does not move the other circles to the end: the order is fixed, as Windy users asked.
- **A circle is marked while its basemap is on the map.** [агент] As the radio in the list. During a fallback (Of → Tt) the circle of Of is not marked, and a press tries Of again: `selectBase` resets the fallback.
- **The limit: `aria-disabled`, a label and a toast.** [агент] Not `disabled`, so the focus and the label with the reason work. A finger has no label, so a press shows the reason in a toast (`notify` of `App`).
- **The pin shows under the pointer, under the focus and always for a finger.** [агент] A pinned row always shows a filled pin. The button is 24 px, 44 px for a finger.
- **Only the basemaps of the three sections have a pin.** [агент] Dated imagery has its own button. A custom basemap has no image and changes its code with each edit.
- **A pinned basemap ignores Configure layers.** [агент] It is always in the column and in the list, as a column button. After an unpin the row obeys its check box again.
- **Old settings.** [агент] Without the field `pinned`, the pins are the faces of the circles of `circle-face-and-group`: in each section the saved basemap, else the remembered one, else the first. `sync.ts` writes the settings at the start, so the pins are made one time. The basemap keys of `quickLayers` stay in the storage for a rollback, and nothing writes them.
- **The section labels have no image.** [агент] A section is a heading of the catalog, not a circle.

## Risks

- To pin Tracestrack Topo is one click from a map with a quota. It is an explicit action.
- A finger sees 15 outline pins in the list. They are muted and small, but they add noise.
- On a phone the kind of the heatmap is visible only in the list: the flame icon does not show it.
