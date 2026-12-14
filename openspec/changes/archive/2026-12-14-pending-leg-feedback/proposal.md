# Proposal

## Why

The design audit of 2026-12-14 found that the first route looks hung. A leg that waits for the router is a gap in the line, and the cold start of the engine in the browser takes 10 to 20 s. The editor row shows the straight-line length as if it were final. On a phone there is no pointer, so the wait badge at the pointer does not show.

## What Changes

- A leg that waits for the router shows running dots in the track color on the straight line between its waypoints, instead of a gap.
- While the engine loads during a line edit, a text below the editor row says «Loading routing… The first route takes a few seconds».
- While a leg of the edited track waits, the length in the editor row is dimmed and has the sign «≈».

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `route-editing`: «Разрыв на ожидающем отрезке» becomes «Пунктир на ожидающем отрезке»; «Вид ожидания прокладки» gets the dots with reduced motion; new requirements for the approximate length and the engine loading text.

## Impact

`web/src/routing/PendingLegsOnMap.tsx` and `pending-legs.ts` (new), `web/src/routing/EditPanel.tsx`, `web/src/map/BaseMap.tsx`, `web/src/index.css`.
