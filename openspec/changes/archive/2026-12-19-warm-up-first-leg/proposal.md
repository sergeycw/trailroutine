# Proposal

## Why

Owner feedback of 2026-12-19: the first leg of auto routing takes 2 to 5 s, the next legs take less than 1 s. The engine runtime already starts before the first click (spec browser-routing-engine, «Запуск движка при выборе активности»). But the first route on a started engine is slow: the engine bench on prod gives 2.4 to 3.1 s for it and 0.13 to 0.25 s for the next routes.

## What Changes

- When the engine warms up and an activity is selected, the engine also calculates one short route at the map center in the background, one time per page load.
- The warm-up route does not show on the map and its error is not shown. After a leg of the user there is no warm-up route.
- The engine bench (`/engine-bench.html`) can route several queries in one run, so that a warm-up in one place and a route in another place can be measured.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `browser-routing-engine`: a new requirement «Прогрев маршрутом в центре карты».

## Impact

`web/src/routing/router.ts`, `web/src/routing/editing.ts`, `web/src/bench/engine-bench.ts`. The warm-up route reads road tiles near the map center: a few more requests to `/tiles/` for a visitor who starts the engine.
