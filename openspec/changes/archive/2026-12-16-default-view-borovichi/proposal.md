# Proposal

## Why

A new user sees the village Omalo in Georgia. The owner wants the town Borovichi, Novgorod oblast, Russia, as the first view (2026-12-16).

## What Changes

- The initial view without a valid `m=`, without tracks in the address and without a remembered position is Borovichi: 58.38901, 33.90683, `m=13`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: the initial view in the requirement «Полноэкранная карта».

## Impact

`web/src/config.ts` and the e2e tests of the first visit. No change for links with `m=` and for users with a remembered position.
