# Proposal

## Why

Step 1 of the UI kit changed the accent color of the site to petrol. The site icon kept the old blue, so the browser tab and the phone screen do not match the site. The owner reported this on 2026-12-28 and chose the new color from a sheet of variants.

## What Changes

- The site icon has the accent color of the UI kit and a trail in the light color of the kit: the SVG, the ICO and the iPhone icon.
- The common messenger picture of the site shows the new icon.

Not in this change: the shape of the trail, the messenger card of a route, and the other parts of steps 2-6 of the UI kit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: color of the site icon

## Impact

Four files in `web/public/`, a comment in `scripts/favicon.mjs`, one unit test. No code of the app and no services change.
