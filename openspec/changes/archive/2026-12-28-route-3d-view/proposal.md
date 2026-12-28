# Proposal

## Why

The page of a route shows photos from Wikimedia Commons, and many routes have fewer than three photos near the line. These pages have only numbers and a profile, so the reader does not see what the place looks like. The product owner approved a 3D view of the terrain with the route line for these pages.

## What Changes

- The page of a route with fewer than three photos shows one 3D view: a picture of the terrain with Sentinel-2 imagery and the line of the route.
- The app chooses the camera from the line and the relief. The view shows the whole route.
- A flat route has no view. Each failure (no WebGL, no network, a slow network) has no view and no message.
- The browser of each reader draws the view. The link, the account and the saved tracks do not hold it, so old links get it too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `route-page`: two new requirements, «3D view of a route» and «Page without a 3D view».

## Impact

- `web/src/route-3d/`: a new module in its own chunk. One element in `web/src/route-page/RoutePage.tsx`.
- New requests from the page: relief tiles of Mapterhorn and imagery tiles of EOX, 0.2–2.1 MB for one route. The app already uses both services.
- No change of a Worker, a stored format or a dependency.
