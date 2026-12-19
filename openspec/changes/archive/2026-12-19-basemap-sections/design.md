# Design

## Context

`All layers` shows one list (archive `layers-one-list`): basemaps under `Basemaps` in the order of the circle groups `QUICK_BASE_GROUPS`, then dated imagery and custom basemaps. The circles remember the last basemap of their group (`rememberQuickLayer`), but the list did not show the groups.

## Decisions

- **Variant A: sections in `All layers`.** [владелец] Of three mockups (sections in the list, a short list at each circle, captions under the circles), the owner selected the sections.
- **The section label has the image of its circle.** [агент] The same image as the circle on the right, 14 px, before the name: the user sees which circle the section belongs to without words.
- **The names are in the groups.** [агент] `QuickLayerGroup.title` keeps the section name next to the codes of the group, so a new group gets its section in one place.
- **«Other» for dated imagery and custom basemaps.** [агент] They belong to no circle. In the satellite section, «Satellite by date» would look like a map of the satellite circle, and it is not.
- **The circle image does not change.** [агент] A circle is a type, and its image is of the first basemap of the group (owner 2026-10-29, archive `quick-layer-menus`). The sections show the link from the list side.
- **Fieldsets.** [агент] Each section is a `fieldset` with a `legend` inside the one radio group: a screen reader reads the section name, and the radio buttons stay one group.

## Risks

- The list is longer by four labels. On a low window it scrolls, as before.
