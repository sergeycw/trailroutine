# Design

## Context

The engine runs BRouter in CheerpJ in a Web Worker (archive `spike-engine-in-worker`). `warmUp` of the router starts the engine when the user selects an activity, points at «New track», starts an edit, or opens the page with an activity that the user selected before. The first leg still waits for two things: the warm-up of the BRouter code in CheerpJ, and the first reads of the road tiles (`*.rd5` by Range) near the leg.

### Measurements

Engine bench of the local build, with the engine files and the tiles from prod, headless Chromium, route of 2.8 km in Tbilisi (`hiking-mountain`):

| Before the route | Route time |
|---|---|
| nothing (first route) | 3084 ms |
| the same route (second and third) | 158 ms, 127 ms |
| a route of 170 m at the start of the route | 248 ms |
| a route of 2.5 km in Kazbegi, ~100 km away, the same tile file | 805 ms |
| a route in the Alps (other tile file, no road found) | 1637 ms |

The app on prod and on the local build with the change, saved activity Hiking, two clicks on the map at z15 in Tbilisi:

| Wait after the page load | Before | After |
|---|---|---|
| 12 s | 3085, 3591, 3318 ms | 462, 449 ms |
| 6 s | 3016 ms | 476 ms |
| 3 s (the warm-up is not finished) | 2783 ms | 1892 ms |

## Decisions

- **A short route at the map center.** [агент] The warm-up near the place removes almost all of the first-route time; a warm-up 100 km away removes about two thirds. The first leg is usually inside the visible map, so the map center is the best place that is known before the first click. The end point is 0.002° of longitude away (~150 m): a real route, but a fast one.
- **One time per page load, and none after a leg of the user.** [агент] After any route the engine is warm. A new warm-up after a pan to another region would help less (the code is already warm) and costs tile reads.
- **The warm-up goes through the engine queue.** [агент] A leg that the user requests during the warm-up waits for it. The wait is not longer than without the warm-up: the leg would pay for the same warm-up itself (1892 ms against 2783 ms above).
- **The options of the next leg.** [агент] The warm-up route uses the selected activity with the hiking options, so the engine also reads the same profile.
- **No warm-up on the server router.** [агент] The local BRouter server has no cold first route for the user.

## Risks

- The map center is in the sea or far from roads: BRouter does not find a route. The engine is still partly warm (the Alps row above), and the error is not shown.
- The warm-up adds a few `/tiles/` requests for each visitor who starts the engine. They go to the same Pages Function as the routes, under the same limits (spec worker-limits).
