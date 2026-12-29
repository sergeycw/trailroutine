[![deploy pages](https://github.com/sergeycw/trailroutine/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/sergeycw/trailroutine/actions/workflows/deploy-pages.yml)

# trailroutine

A free web map to plan outdoor routes: hiking, road bike, gravel, mountain bike and touring bike.

- Routes follow roads and trails, with the ascent and the estimated time. The [BRouter](https://github.com/abrensch/brouter) engine runs in your browser.
- The outdoor basemap shows relief, contour lines and the main trails, also huts, campsites, water and viewpoints.
- Other topographic maps, satellite imagery (also by date), Strava heatmap and custom layers. Google Street View.
- Elevation profile with slope.
- Open GPX, KML, KMZ, GeoJSON and OziExplorer files. Save tracks as GPX with elevations or as KML.
- Share tracks with a link. No account: the app saves your tracks in your browser.
- Works on a computer and on a phone.

Open it: https://trailroutine.com.

![A hiking route from Stepantsminda to the Sabertse Pass in the editor, with its elevation profile](docs/screenshot.jpg)

| Satellite imagery by date | All layers in one list |
| --- | --- |
| ![The same route on the satellite image of 2026-10-12](docs/screenshot-satellite.jpg) | ![The list of basemaps and overlays over the outdoor map](docs/screenshot-layers.jpg) |

Maps in the screenshots: OpenFreeMap © OpenMapTiles, data from OpenStreetMap, relief from Mapterhorn. Satellite imagery: HLS from NASA GIBS, contains modified Copernicus Sentinel data 2026.

It started as a fork of [wladich/nakarte](https://github.com/wladich/nakarte), the code of nakarte.me by Sergey Orlov, and is developed as a separate product: the app in [web/](web/) is a rewrite on React and MapLibre. Links from nakarte.me open here: replace `nakarte.me` with `trailroutine.com`, and the map position, the layers and the tracks in the link stay. The search box also accepts these links. MIT license, see [LICENSE](LICENSE).

## Stack

- The app: React 19, MapLibre GL JS, shadcn/ui on Tailwind, built with Vite. It is a static site on Cloudflare Pages.
- Routing: BRouter (Java) runs in a Web Worker in the browser through CheerpJ. The routing tiles come from Cloudflare R2.
- Services on Cloudflare Workers: a CORS proxy, the track storage and the feedback form (JavaScript), and the elevation API (Rust). The tracks and the elevation data are in R2. An optional sign-in service (JavaScript, D1) is ready, but the app does not use it yet.

The [architecture docs](docs/architecture/README.md) show how the parts connect.

## Run locally

You need Node 22.12+ and Docker (BRouter runs in a container).

```bash
docker compose up -d
cd web
npm ci
npm run dev
```

The map opens at http://localhost:8769. Routing tiles and everything else about development are in [AGENTS.md](AGENTS.md).

## Docs

- [AGENTS.md](AGENTS.md): setup, environment, pitfalls and a map of the repository (in Russian).
- [docs/architecture/](docs/architecture/README.md): architecture diagrams from the system context down to each area, and a registry of technical decisions.
- [openspec/](openspec/): behaviour specs (`specs/`), plans and decisions (`changes/`). Older specs and decisions are in Russian, new ones are in English.

## Roadmap

Ideas, open work and known risks are in [openspec/backlog.md](openspec/backlog.md) (in Russian).
