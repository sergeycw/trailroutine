## Context

The page of a route is an overlay on the full-size map (design `route-page`). The CSS variables `--page-inset` and `--sheet-inset` move the scale, the attribution and the panorama away from it, and `fitPadding` gives the map the free part of the window. The owner selected variant A of the mock-ups of 2026-12-29.

## Goals / Non-Goals

**Goals:** a readable title of any length; one look with the other panels of the app; more map around the page; a profile that says where a climb is.

**Non-Goals:** the set of buttons and the time when the page opens. The owner decided on 2026-12-29 that the page stays only for a received link, and other changes do that. For this reason the row of buttons is one component, `Actions`, and the panel does not know its content.

## Decisions

**Width `clamp(360px, 32vw, 440px)`.** It gives the widths of the mock-ups: 440 px at 1440 px and 410 px at 1280 px. A fixed 440 px takes more than half of a tablet in portrait. The old column took 40 % of the window, up to 640 px.

**`--page-inset` is the width and the gap.** Each reader of the variable adds its own margin of 12 px, so the gap between the panel and the scale is the same 12 px as at the window edge.

**The dense glass of the profile panel.** The page has text and a graph, and the usual glass is too clear for them above a colorful map. Above satellite imagery both glasses are solid already, so the page needs no rule of its own.

**The row of buttons is outside the scroll area.** «Back to the map» and the main button stay in reach in a low window.

**A cut title is a button inside the heading.** The heading keeps the name of the route for a screen reader, and the button gives the keyboard and `aria-expanded`. A title that fits is plain text: a button without an effect is noise for a keyboard. The measure is the number of lines of the text, not `scrollHeight > clientHeight`, because an open title has no difference between them.
Alternative: a tooltip with the full name. A phone has no tooltip.

**A sheet is not higher than its content.** The sheet measures its content and takes the smaller of the two heights. A CSS `max-height` with an automatic height has no transition between the positions. A drag to the map gets its own threshold for a short sheet: without it, a short sheet is already below the threshold and each small drag closes it.

**The sheet keeps 12 px gaps.** The mock-up has 8 px on a phone; the profile card of the full map and all other panels have 12 px.

**The lowest position stays the full map with the profile card.** The mock-up shows the title and the numbers there. The card with the profile is in the spec, and it is the only place to see the profile and the full route together on a phone.

**One block of photos for all windows.** The strip on a phone hid all photos but two and did not say how many there are. The block shows five and the number of the others; a press opens the viewer with all of them.

**The scale of distance is in the graph, not under it.** The labels are in the same SVG as the line, so they follow the zoom and the scroll. The step is a round number, and labels are 48 px apart or more. Only the last label has the unit. The graph takes its height from the scroll area and not from the frame around it: a classic scroll bar of a zoomed graph covered the lowest pixels, where the labels are now.

## Risks / Trade-offs

- [The graph of the bottom panel loses 10 px of its height to the labels] → the panel keeps its height, and the lines of the elevation scale stay readable at 35 % of a low window.
- [Text over glass has less contrast than on white] → the dense glass is 92 % opaque, and it is solid with `prefers-reduced-transparency`.
