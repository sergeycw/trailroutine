# Proposal

## Why

The design audit of 2026-12-14 found two gaps in a new route. The ascent shows only after the user opens the elevation profile, and the travel time shows nowhere, although each BRouter response already has the fields `filtered ascend` and `total-time` (backlog, «Данные из ответа BRouter»). Each new track has the name «New track»: three routes in the list look the same, and each file is `New track.gpx`.

## What Changes

- The router response gives the ascent, the descent and the travel time of each routed leg. The numbers stay in the route markup: they survive a reload and the link «Copy link».
- The editor row shows the ascent and the time next to the length while each leg of the track is routed.
- The track card shows the ascent, the descent, the time and the activity of such a track from the router. It sends no request to the elevation API for it.
- A track that «New track» made gets its name from the places at its two ends («Omalo → Dochu»). The places come from the vector tiles that the map has loaded. Without places the name is the date and the length («Dec 14, 8.42 km»). The name follows the line until the user gives a name.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `routing`: new requirement «Route numbers of a leg».
- `route-editing`: new requirements «Route numbers in the editor row» and «Route numbers in the markup».
- `tracks`: new requirements «Name of a new track» and «Source of the card numbers»; the requirement «Track card» no longer names the elevation API as the one source of the ascent.

## Impact

`web/src/routing/brouter.ts` (`parseRoute` returns `Route`), `router.ts`, `editor.ts`, `line.ts` (`LegStats`, `routeStats`), `line-tools.ts`, `editing.ts` (the name), `EditPanel.tsx`, `format.ts` (new), `TrackNameInput.tsx`; `web/src/tracks/nktk.ts` and `nktk.proto` (field 4 of `SegmentRoute`), `auto-name.ts` (new), `TrackCard.tsx`; `web/src/map/places.ts` (new); `web/src/elevation/profile-ascent.ts` (new); `web/src/App.tsx`. No new network request. A link with route numbers is a few bytes longer; a parser without field 4 skips it.
