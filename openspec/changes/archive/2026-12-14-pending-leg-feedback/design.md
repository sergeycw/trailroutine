# Design

## Context

`edit-style.ts` and `tracks/style.ts` leave a gap for a pending leg. The wait shows only as the thread on the routing button and as the badge at the mouse pointer (archives `editor-routing-indicator` and `route-thread-loader`). `tracksRouting` reads the wait from the tracks in the store, because «Finish editing» does not cancel the request.

## Decisions

- **The dots are SVG over the map, not a MapLibre layer [агент].** A CSS animation of `stroke-dashoffset` does not repaint the map: the map still becomes idle while a leg waits, and the browser tests wait for idle. `prefers-reduced-motion` is a media query. An animated `line-dasharray` in a layer would need a repaint loop from JavaScript. `PendingLegsOnMap` projects the ends again on each map move.
- **The dots come from the tracks in the store, not from the editor [агент].** The wait continues after «Finish editing», and the dots stay until the response, as the badge does. A hidden track has no dots.
- **The canvas sources keep the gap [агент].** The dots take no clicks. A click on them is a click past the line, as a click on the gap was: the editor has no rule to split a leg that waits.
- **A dot is a dash of length 0 with a round cap [агент].** The colored line is 5 px, a white line of 8 px under it gives each dot a white ring, so the dots show on satellite imagery. The period is 12 px, and one animation cycle moves the pattern by one period. The dots start at the edge of the waypoint circles.
- **The loading text is below the editor row, not in it [агент].** The row is 44 px high and on a phone it is full: color, name, length, activity, undo, redo, share, check mark. The text shows while the engine status is `loading` and an activity is selected, also before the first leg: the user sees the reason of the wait before the first click.
- **The length gets «≈» and 60% opacity while a leg waits [агент].** The number is the same `tracksLength`: a pending leg counts as a straight line. The sign is `aria-hidden`, the `title` explains it.
- **The badge at the pointer stays [агент].** It shows the wait where the user looks while the next point is placed. The dots give the wait a place on a touch screen.

## Risks

- The profile button at the bottom still shows the straight-line length without «≈». The change `profile-cleanup` of the audit puts the length in one place.
