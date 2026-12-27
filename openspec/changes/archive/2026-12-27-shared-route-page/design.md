# Design

## Context

A link `nktl=` is a snapshot: the key is the hash of the track strings. The owner chose the look (a panel over the live
map, prototype of 2026-12-26), a description in each link without a sign-in, and no photos in the first step.

## Decisions

- **The description is a field of the track.** It is the optional field 4 of `Track` in `nktk.proto`, so a link, the
  autosave and a saved route keep it with no change in the services. A track without a description gives the same bytes
  as before, and an old client skips the field. An alternative, a record of its own in the storage, needs a new contract.
- **Plain text, 2000 characters at most.** No HTML and no links: a link to our site must not carry a page of another
  person. React writes the text as a text node.
- **The description cannot change after it is sent.** A link is a snapshot. A change gives a new link.
- **The panel opens for `nktl=` with one track only.** Several tracks and the other parameters (`nktk`, `nktu`, …) keep
  the card: the panel tells about one route. The panel opens with no description too, because the numbers and the
  profile are useful alone.
- **The panel replaces the top bar.** The search and the list are not a part of the page of a route. The close button
  gives them back with the card of the track. The panel closes when another track is selected or a line is in editing.
- **The profile of the panel is the profile of the app.** The panel opens the profile through the same controller and
  draws the same graph, so the marker on the map works. The bottom panel of the profile does not show at that time.
- **«Edit a copy» edits the track of the list.** The track from a link is already a copy in the browser of the reader.
  The label tells that the route of the author does not change.
- **No `m=` in a link to one track.** The view of the author can be far from the route, and the window of the reader has
  another size. The map fits the route next to the panel. A link to all tracks keeps `m=`.
- **The sheet on a phone has three heights**: the title, about half of the window, and almost the full window. The height
  goes into `--bottom-inset`, so the buttons, the attribution and the notices stand above the sheet.

## Risks

- A person can write anything in the description. The text shows only to a person who opened the link, as plain text.
- The profile needs the elevation service. Without it, the panel shows the numbers of the router and no graph.
