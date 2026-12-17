## Context

The tiles of OpenFreeMap have trails from zoom 12 of MapLibre (13 of the address). The rule is in the [OpenMapTiles schema](https://github.com/openmaptiles/planetiler-openmaptiles/blob/main/src/main/java/org/openmaptiles/layers/Transportation.java): at zoom 12 only the trails of national routes, at zoom 13 the trails with a name or a difficulty, at zoom 14 the rest. Tiles of Tbilisi, Kazbegi, Omalo, Zermatt, Chamonix and the Khibiny agree with it.

In Georgia, OpenStreetMap has 15 775 km of trails, and only 13 % of them are in marked routes (2026-12-17).

## Decisions

### Marked routes and long trails

**[владелец]** The owner chose variant B from three variants on real maps of Tusheti, Tbilisi and Zermatt:

- A. Only marked routes, as Waymarked Trails does. Clean in the Alps, almost empty in Georgia.
- B. Marked routes and long trails; the limit of length grows as the map zooms out, so the density on the screen stays the same.
- C. The same with pale middle trails under them. More depth, but a denser map and more data.

Length and connection are the usual signs to thin out a road network on a small scale ([ICA, 2021](https://ica-abs.copernicus.org/articles/3/139/2021/ica-abs-3-139-2021.pdf)).

### A whole trail, not a way

**[агент]** A mapper cuts a trail at each bridge and crossing, so the length of a way says nothing. The build joins ways by the straightest continuation at each node. It also joins through tracks: in the prototype without them, the trails near Tbilisi were cut into pieces. A track is drawn only as a part of a trail that is mostly not a track: else the forest roads of Europe would fill the map.

### 55 px and a third for routes

**[агент]** The numbers come from the variants that the owner saw. The Caucasus, the Alps and the Black Forest have a similar density with them at zooms 9–14.

### The basemap pieces go away

**[агент]** At zooms 13 and 14 of the address, the basemap tiles have a part of the trails. Two line patterns at one place are noise, so the trails of the tiles start at zoom 15. If the file does not load, these two zooms have no trails.

### Two open sources

**[агент]** The ways and their geometry come from [Layercake](https://layercake.openstreetmap.us/), the weekly GeoParquet extract of OpenStreetMap US. DuckDB reads only the needed columns, about 25 GB of 29. The routes are relations, and Layercake does not have them. In the planet file the relations are at the end, so the build reads only its last gigabyte of 96 from the [open bucket of AWS](https://registry.opendata.aws/osm/) and finds the start by halving. Of 33 659 ways that Overpass gave for two regions, 33 634 are in this list; the planet file is ten days older.

Alternatives:
- QLever, as for the places: it answers `403` to the servers of GitHub.
- Overture: no hiking routes.
- The whole planet file with Planetiler: 96 GB for a runner with 16 GB of memory.

### tippecanoe

**[агент]** It cuts and simplifies lines well, writes PMTiles and is a package of Ubuntu. Version 2.49 drops most of the lines that have the mark `tippecanoe: {minzoom}`, without a message. So the zoom of a trail is the property `z`, and a filter compares it with the zoom of the tile.

### The same way to the browser as the places

**[агент]** One PMTiles file in the bucket of the BRouter tiles, read in parts by Range. The handler of the places is now common (`pmtiles-protocol.ts`). A view needs 20–130 KB. The first file of the world (2026-12-17) has 544 MB and 2.5 million ways; the build takes 78 minutes, 70 of them for the ways.

## Risks / Trade-offs

- Layercake calls itself experimental. A failed build leaves the file of the previous month, and GitHub sends a letter.
- The parks of a big city show their long paths: in Moscow, the forest parks have a grid of them.
- A town path that a mapper marked as `highway=path` can show as a trail if it is long.
- A new trail of OpenStreetMap comes to the far zooms in a month, and to the near zooms with the weekly tiles of OpenFreeMap.
