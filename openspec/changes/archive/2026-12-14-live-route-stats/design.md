# Design

## Context

`parseRoute` of `brouter.ts` read only the coordinates of the response. The same GeoJSON has `features[0].properties` with strings: `track-length`, `filtered ascend`, `plain-ascend`, `total-time`, `total-energy`, `cost`. The ascent of a track came only from the elevation API: the profile panel, and since `selected-track-card` the track card. `newTrack` gave each track the name «New track». The vector basemap OpenFreeMap Outdoor (`Of`, the default) has the layers `place` and `mountain_peak` of the OpenMapTiles schema with names.

## Decisions

- **The router returns `Route { points, stats? }` [агент].** `stats` is `LegStats { ascent, descent, time }`. The ascent is `filtered ascend`, the time is `total-time` in seconds. BRouter has no descent field: `plain-ascend` is the height of the finish above the start, so the descent is `filtered ascend − plain-ascend`, not below 0. A response without an ascent or with a time of 0 gives no `stats`.
- **The numbers live on the routed leg and in its markup [агент].** `Leg` and `LegMark` of `line.ts` get the optional `stats`. The autosave writes the markup as it is, so the numbers survive a reload; `isRouteShape` checks their shape.
- **The link carries the numbers [агент].** `SegmentRoute` of `nktk.proto` gets `repeated uint32 stats = 4`: ascent, descent, time for each routed leg, in the order of the legs. The field is written only when each routed leg has numbers. A list of another length is ignored. A link without numbers stays byte for byte as before. Without this the person who opens a link would see other numbers than the sender.
- **An operation that splits or turns a leg drops its numbers [агент].** A new waypoint on a routed leg, Cut, Reverse and the reverse of a track keep the geometry and make no request. The numbers of the whole leg do not fit a half, and the time uphill is not the time downhill. `withoutStats` removes them; the track then has no router numbers.
- **Numbers of a track only when each leg has them [агент].** `routeStats` returns null when a line has a straight leg, a failed leg, a leg in calculation or a routed leg without numbers. A sum over a part of the legs would look like the numbers of the whole track.
- **The editor row shows `· ↑ 610 m · ~3 h` after the length [агент].** No descent: the row is narrow.
- **The name is above the numbers in the editor row [агент].** In one line, the numbers left the name field 4 letters of «Stepantsminda → Gergeti». The row is 52 px high instead of 44 px, as the first line of the track card: the name, then the length, the ascent and the time in small muted text. On a phone the line of numbers is cut with «…»; the card shows all numbers after «Finish editing».
- **The time is rounded [агент].** `formatDuration`: to 5 minutes under an hour, to 10 minutes from an hour, with «~». The time is an estimate of the routing profile.
- **The card of a routed track uses the router numbers and sends no elevation request [агент].** It adds the time and the activity title (one activity for all legs, else no title). A track from a file, or with a straight leg, keeps the numbers of the elevation API.
- **One ascent on the screen [агент].** BRouter and the elevation API use different elevation data and filters, so their ascents differ. With a calculated profile of the full track, the editor row and the card show the ascent of the profile (`useProfileAscent`, the same number as the profile button). The time stays from the router.
- **The name follows the line while it is the name that the app gave [агент].** `editing.ts` marks the session of «New track» (not of the ruler). After each write of the line it builds the name again, if the track still has the last name that the app gave. Another name means that the user gave one: the app stops. The mark lives in the memory of the page: after a reload the name stays.
- **The form of the name [агент].** Two different places: «Omalo → Dochu». One place or a loop: «Omalo, 8.42 km». No place: «Dec 14, 8.42 km». The length makes two loops from one village different. The date is in English, as the interface.
- **The places come from the loaded vector tiles [агент].** `loadedPlaces` of `map/places.ts` reads `querySourceFeatures` of the layers `place` and `mountain_peak` (the audit named `queryRenderedFeatures`; that one returns only the labels that are drawn, and a label hidden by a collision would be lost). A settlement reaches 3 km, a peak or a pass 500 m. Regions (country, state) are not places of a route. The name is in the browser language, then Latin, then local, as the labels of the map. A raster basemap has no such tiles: the name is the date.
- **The place of an end is found one time [агент].** The lookup runs when the end point changes: the user has just put it there, so the map shows that area. Later the map can show another area.
- **A text that the user did not change is not a rename [агент].** `TrackNameInput` compares the draft with the name at the focus. Without this, a router response that changes the name while the field has the focus would make the old text «a name of the user».

## Risks

- The name depends on the tiles in memory. A start that the map never showed at a zoom with its place gets no place, and the name is the date and the length.
- `plain-ascend` can be absent in a future BRouter: then a leg has no numbers and the card falls back to the elevation API.
- The ascent of the router and of the profile differ by some percent. The rule «one ascent on the screen» hides the difference, but the number can change when the user opens the profile.
