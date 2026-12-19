# Proposal

## Why

The first run of «places tiles» after the change `places-from-layercake` (2026-12-19) read Layercake from the GitHub runner, but the Overpass API answered `502` for the shelters in less than a second. The same query from a Mac went through two times. A busy gateway must not stop the monthly build.

## What Changes

- The shelter query gets two tries on each public Overpass instance, with a pause of one minute, and then goes to the next instance: overpass-api.de, overpass.kumi.systems, overpass.private.coffee.
- If no instance answers, the build stops as before, and the old file stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: the behavior of spec `places-data` does not change.

## Impact

`scripts/places/overpass.mjs` and its test.
