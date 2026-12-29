# Client

One level up: [overview](README.md#overview), block ①.

A single-page app in [web/](../../web/). The stack: React 19, MapLibre GL JS 6 through `@vis.gl/react-maplibre`, shadcn/ui on Base UI and Tailwind 4, state in Zustand, build with Vite. The app opens on `https://trailroutine.com/`. The old address `https://nakarte-routing.pages.dev/` serves the same build, and the app there moves the visitor to the new domain with the data of the browser ([Move to the own domain](#move-to-the-own-domain)). Old links to `/next/` get a redirect to the same path from the root ([web/public/_redirects](../../web/public/_redirects)). The entry point is [main.tsx](../../web/src/main.tsx), the root component is [App.tsx](../../web/src/App.tsx). Reasons for the stack: [register: platform and stack](decisions.md#platform-and-stack).

## Main modules

The `web/src/` directories with their own logic or network access. Each directory keeps pure modules without React and the map (parsing, model, requests) apart from the components. The store connects the components and the map. The diagram does not show the helper directories (`components/ui` of shadcn, `lib/`, `test/`).

```mermaid
flowchart LR
    app["App.tsx"]
    store["state/<br/>Zustand store, address #"]
    map["map/<br/>BaseMap, map buttons"]
    layers["layers/<br/>catalog, custom layers"]
    tracks["tracks/<br/>list, parsers, links"]
    routing["routing/<br/>editor, router"]
    engine["engine/<br/>CheerpJ in a Web Worker"]
    autosave["autosave/<br/>IndexedDB"]
    account["account/<br/>sign-in, saved routes"]
    page["route-page/<br/>page of a route, /r/key"]
    route3d["route-3d/<br/>3D view of a route"]
    elevation["elevation/<br/>elevation profile"]
    search["search/<br/>search, placemark r="]
    streetview["streetview/<br/>Street View"]
    errors["errors/<br/>Sentry"]
    move["move/<br/>move to the own domain"]

    app --> store
    app --> map
    app --> autosave
    app --> account
    account --- tracks
    app --> page
    page --- tracks
    page --> elevation
    page --> route3d
    route3d --> layers
    map --> layers
    map --> tracks
    map --> routing
    map --> streetview
    tracks --> elevation
    routing --> engine
    app --> search
    store --- tracks
    store --- routing
    store --- layers
    main["main.tsx"] --> errors
    main --> move
    main --> app
```

| Directory | Sends requests to | Details |
|---|---|---|
| `state/` | `location.hash`, `localStorage` | `hash.ts` parses the address parameters in the nakarte.me format (`m=`, `l=`, `r=`, `n2=` …), `sync.ts` connects store ↔ address ↔ `localStorage`; spec [web-client](../../openspec/specs/web-client/spec.md) |
| `layers/` | tile providers directly; the vector basemap OpenFreeMap Outdoor (`Of`): TileJSON and tiles from `tiles.openfreemap.org` directly, with its own style and labels ([outdoor.ts](../../web/src/layers/outdoor.ts)), a quiet relief and contour lines from Mapterhorn ([terrain.ts](../../web/src/layers/terrain.ts)), which appear together with the map tile ([outdoor-tiles.ts](../../web/src/layers/outdoor-tiles.ts)), huts, campsites, water and viewpoints on the far zooms from `/tiles/places.pmtiles` ([far-places.ts](../../web/src/layers/far-places.ts)), the main trails there from `/tiles/trails.pmtiles` ([far-trails.ts](../../web/src/layers/far-trails.ts)); ESRI and Bing satellites, enlarged where they have no detailed imagery ([sparse-tiles.ts](../../web/src/layers/sparse-tiles.ts)); the Yandex map in Web Mercator from its server, and Yandex Satellite drawn in Web Mercator from its EPSG:3395 tiles ([yandex-tiles.ts](../../web/src/layers/yandex-tiles.ts)); Strava, Tsvetkov (`Mt`), the basemap Tracestrack Topo (`Tt`, the key is in the proxy) and custom layers with the proxy flag go through `corsProxyUrl`; `maplibre-contour` builds the contour lines (`Ct`) in the browser, in its own Web Worker, from the AWS Terrain Tiles relief tiles; the shade of the mountains (`Sh`) is drawn in the browser too, in a Web Worker, from the same relief tiles and the position of the sun ([shade/](../../web/src/layers/shade/protocol.ts)); dated imagery (`Hls`): HLS NASA GIBS tiles for the date from `d=`, dates with imagery and their cloud cover from the HLS granule list of NASA CMR ([dated.ts](../../web/src/layers/dated.ts)) | spec [map-layers](../../openspec/specs/map-layers/spec.md), [cors-proxy.md](cors-proxy.md) |
| `tracks/` | `tracksStorageServer` (`nktl=`, the link of the list menu), track sites through `corsProxyUrl` | [track-storage.md](track-storage.md), specs [tracks](../../openspec/specs/tracks/spec.md), [track-files](../../openspec/specs/track-files/spec.md) |
| `routing/` | the server BRouter (`routingServer`) or `engine/` | [route-editor.md](route-editor.md), [routing.md](routing.md) |
| `engine/` | the CheerpJ runtime from the Leaning Technologies CDN, `/brouter-wasm/` and `routingTilesPath` of the same origin | [routing.md](routing.md), spec [browser-routing-engine](../../openspec/specs/browser-routing-engine/spec.md) |
| `autosave/` | IndexedDB `nakarte-web`; reads `sessions` of the old nakarte client one time | archives `add-web-autosave`, `switch-to-web-app` |
| `account/` | `accountUrl`, only in a browser that had a sign-in; the link of a track to its saved route is in the autosave record | spec [account-interface](../../openspec/specs/account-interface/spec.md), archive `add-saved-routes-interface` |
| `route-page/` | `tracksStorageServer` (reads a received route; stores a route and its card at the press in the dialog "Share route"), Wikimedia Commons (photos, [photo-search.ts](../../web/src/shared-route/photo-search.ts)) | the page of a route from a link, the dialog "Share route" and the browser history; [track-storage.md](track-storage.md), spec [route-page](../../openspec/specs/route-page/spec.md) |
| `route-3d/` | Mapterhorn (relief) and EOX (Sentinel-2 imagery), directly, only for a page with fewer than three photos | one still 3D picture of a route from a hidden second map, which is removed after the drawing; spec [route-page](../../openspec/specs/route-page/spec.md) |
| `elevation/` | `elevationsServer` (profile, GPX with elevations) | [elevation.md](elevation.md) |
| `search/` | mapy.cz and short links through `corsProxyUrl`, photon.komoot.io directly | spec [map-search](../../openspec/specs/map-search/spec.md) |
| `streetview/` | Google Maps JavaScript API, coverage tiles | spec [street-view](../../openspec/specs/street-view/spec.md) |
| `map/` | — | spec [web-client](../../openspec/specs/web-client/spec.md) |
| `move/` | `tracksStorageServer` (the moved data, encrypted) | [Move to the own domain](#move-to-the-own-domain) |
| `errors/` | Sentry ingest (`o….ingest.sentry.io`): only for a build with `sentryDsn` and only with an error. The errors are unhandled exceptions, render errors, and an engine backend failure (`onBackendError` in `engine/`). The report has no address with `#…`, no request addresses and no console | spec [clone-monitoring](../../openspec/specs/clone-monitoring/spec.md), design [add-error-tracking](../../openspec/changes/archive/2026-10-30-add-error-tracking/design.md) |

The editor, the placemark and Street View share one map click handler: `routing/MapEditor.tsx` (`onClick`). On a phone, a long press opens the map menu ([route-editor.md](route-editor.md)).

## Service addresses

One module, [config.ts](../../web/src/config.ts), gives the addresses: `makeConfig(mode, googleMapsApiKey, sentryDsn)` from the Vite mode. Mode `clone` (`vite build --mode clone`, the script `build` and the deploy) turns on the in-browser engine. Any other mode (`npm run dev`) uses the server BRouter from `docker-compose.yml`. The Google key is the build variable `VITE_GOOGLE_MAPS_API_KEY`. The deploy gives the secret `GOOGLE_MAPS_API_KEY` only to the build step ([deploy-pages.yml](../../.github/workflows/deploy-pages.yml)). Without the key, the app uses the keyless mode.

```mermaid
flowchart LR
    mode["Vite mode<br/>clone / development"]
    key["VITE_GOOGLE_MAPS_API_KEY, VITE_SENTRY_DSN<br/>secrets only for the step web build"]
    make["makeConfig(mode, googleMapsApiKey, sentryDsn)<br/>web/src/config.ts"]
    config["config"]
    mode --> make
    key --> make
    make --> config
```

| Field | Who reads it | Value in mode `clone` |
|---|---|---|
| `corsProxyUrl` | `layers/`, `tracks/`, `search/` | `https://nakarte-cors-proxy.nakarte-routing.workers.dev/` |
| `tracksStorageServer` | `tracks/` | `https://nakarte-tracks.nakarte-routing.workers.dev` |
| `elevationsServer` | `elevation/`, `tracks/` (GPX with elevations) | `https://nakarte-elevation.nakarte-routing.workers.dev/` |
| `routingEngine` | `routing/`, `App.tsx` | `'browser'` (in other modes `'server'`) |
| `routingEngineRuntimeUrl` | `engine/` | the CheerpJ 4.3 loader from `cjrtnc.leaningtech.com` |
| `routingServer` | `routing/` | `http://localhost:17777`, not used in mode `clone` |
| `routingTilesPath` | `engine/` | `'/tiles/'` (in other modes `'/brouter-wasm/segments4/'`) |
| `googleMapsApiKey` | `streetview/` | the secret or an empty string |
| `sentryDsn` | `errors/` | the secret `SENTRY_DSN` (`check-web` uses a fake DSN) or an empty string, which turns off the tracker |
| `siteOrigin` | `move/` | `https://trailroutine.com`: where the old address sends visitors |
| `movedFromHosts` | `move/` | `['nakarte-routing.pages.dev']`: the hosts that move visitors and their data to `siteOrigin` |

## Build and serving

`vite build --mode clone` puts the app and the engine test bench (`engine-bench.html`) in the root of `build/`. The plugin `engineFiles` ([vite/engine-files.ts](../../web/vite/engine-files.ts)) adds the engine files to `build/brouter-wasm/`. The files of `web/public/` are copied as they are: `_redirects` and the site icons `favicon.svg`, `favicon.ico` and `apple-touch-icon.png` from [scripts/favicon.mjs](../../scripts/favicon.mjs). The build puts source maps next to the bundle files (`sourcemap: 'hidden'`, without a link in the bundle). The deploy uploads them to Sentry and deletes them before the publication. Pages publishes `build/` together with [functions/](../../functions/) ([ci-cd.md](ci-cd.md)).

## Move to the own domain

The browser keeps the data of the app per origin: the autosave record in IndexedDB `nakarte-web` and the settings in `localStorage`. The site is on `trailroutine.com`, so the old origin `nakarte-routing.pages.dev` hands its data to the new one. The module is [web/src/move/](../../web/src/move/), and both sides run in [main.tsx](../../web/src/main.tsx) before the render. Decisions: archive [move-to-trailroutine-domain](../../openspec/changes/archive/2026-11-07-move-to-trailroutine-domain/design.md). Behavior: spec [clone-hosting](../../openspec/specs/clone-hosting/spec.md), requirements ["Move from the old address"](../../openspec/specs/clone-hosting/spec.md#requirement-move-from-the-old-address) and ["Import of moved data"](../../openspec/specs/clone-hosting/spec.md#requirement-import-of-moved-data).

```mermaid
sequenceDiagram
    participant old as nakarte-routing.pages.dev
    participant store as Track storage Worker
    participant new as trailroutine.com
    old->>old: read the autosave record and the settings allowlist
    old->>old: gzip, then AES-GCM with a random key
    old->>store: POST /track/KEY (ciphertext)
    old->>new: location.replace, same fragment + move=KEY.SECRET
    new->>new: remove move from the address
    new->>store: GET /track/KEY
    new->>new: decrypt, add the tracks to IndexedDB before the autosave restore
    new->>new: copy the absent settings if Referer is the old address
```

- The encryption key is only in the URL fragment, so the Worker never sees it.
- The old origin remembers its `move` value, and the new origin remembers the imported keys. So a second visit does not upload or import again.
- If the upload fails, the app renders on the old address. If the import fails, the app shows a toast.

## Checked against

[web/src/config.ts](../../web/src/config.ts), [web/src/App.tsx](../../web/src/App.tsx), [web/vite.config.ts](../../web/vite.config.ts), the directories `web/src/*/` (`grep -rhoE "config\.[A-Za-z]+" web/src`, `grep -rl "fetch(" web/src`), [deploy-pages.yml](../../.github/workflows/deploy-pages.yml), [web/src/move/](../../web/src/move/), [web/src/main.tsx](../../web/src/main.tsx): `master` on 2026-11-07.
