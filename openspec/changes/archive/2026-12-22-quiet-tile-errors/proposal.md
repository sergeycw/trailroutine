# Proposal

## Why

Owner report of 2026-12-22: the toast `Map tiles failed to load` comes often, for different layers, and the map looks right at the same time. The app shows the toast on the first tile error of a layer. A single failure is frequent and harmless: a network change, a wake from sleep, one `5xx` of a provider. The next tiles load, but the toast stays.

## What Changes

- The toast `Map tiles failed to load` follows the rule of the basemap fallback (archive `openfreemap-default-basemap`). The toast comes at once when the layer has no tile yet, when the service refuses access (`401`, `403`, `429`, `503`) or when its tile description does not load. A layer that already shows tiles gets the toast only when its failures repeat: 3 failures in 60 s that last at least 5 s.
- No toast while the browser is offline.
- The gate of the fallback becomes a general gate of layer failures (`web/src/layers/basemap-fallback.ts`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: the toast on tile errors.

## Impact

`web/src/App.tsx`, `web/src/layers/basemap-fallback.ts` and their tests.
