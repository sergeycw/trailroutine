# Design

## Context

A circle is a type with a memory: a press selects the last selected basemap of its group (`circleTarget`). Until now its image was always the first basemap of the group (archive `quick-layer-menus`), so the memory was invisible. Research and mockups: [basemap-circles.md](../../research/basemap-circles.md).

## Decisions

- **The image of the circle is its basemap.** [владелец] Direction 1 of the research: the circle behaves as a pop-up button, which shows the current choice (Apple HIG), and as a split button with a memory, which takes the image of the last command. This replaces the decision of 2026-10-29 «the image is the first basemap of the group». A circle stays a type: it is marked for any basemap of its group.
- **The group opens at the circle.** [владелец] Direction 2: as a tool group of an image editor, the user changes the circle where the circle is. `All layers` stays the catalog with the search.
- **The group replaces the name label of a circle.** [агент] The group shows the names of all basemaps of the group, so the label would repeat one of them. The heatmap button and the dated imagery button keep the label.
- **Base UI popover with a hover trigger.** [агент] `openOnHover` with the delay of the labels (150 ms) and a close delay of 200 ms, so that the pointer crosses the gap to the group. A press on the circle does not open the group (`trigger-press` is ignored): a press selects the basemap, as before. The group opens on keyboard focus only with `:focus-visible`, so a mouse press does not open it. The focus stays on the circle (`initialFocus={false}`).
- **Long press for a finger.** [агент] 500 ms, as the long press of the map. The click after the long press selects nothing, and the context menu of the image does not open.
- **Corner mark.** [агент] A white disc with a dark triangle in the bottom right corner of the circle, in the padding of the column, as the triangle of a tool group. Only a circle with more than one basemap in its group has it.
- **The group items.** [агент] The basemaps that the circle can select (`choices`: the basemaps listed in Configure layers, the first basemap of the group and the basemap on the map). The basemap of the circle has the outline of a marked circle and a medium name. In a narrow window the row wraps and stays to the left of the column.
- **The ring in `All layers` is removed.** [агент] The circle is next to the open list and changes with each choice in it, so the mark in the list repeats it. The label of a section takes the image of its circle.

## Risks

- The images of Google Map and Yandex map look alike. The group and the name in `aria-label` tell them apart.
- The group covers a part of the map while the pointer is over a circle. It closes 200 ms after the pointer leaves.
