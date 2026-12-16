## Context

The tiles of OpenFreeMap follow the OpenMapTiles schema. The schema permits `poi` from zoom 11, but in real tiles huts, campsites, water and viewpoints come only at zoom 14 (Kazbegi, Chamonix, Borovichi checked).

OpenStreetMap has (2026-12-16): 31 thousand huts, 159 thousand campsites, 373 thousand drinking water points, 267 thousand viewpoints.

## Decisions

### The sign of the kind with a number

**[владелец]** The owner chose variant B from three variants on a sheet with real places of the Caucasus:

- A. One gray circle with the number of all places. It is the classic pattern ([Google Maps](https://developers.google.com/maps/documentation/javascript/marker-clustering), [MapLibre](https://maplibre.org/maplibre-gl-js/docs/examples/create-and-style-clusters/)), but the number does not say what is there, and from far it is several hundred.
- B. The icon of the kind with the number of its places.
- C. Icons of the important places, small dots for the others. From far, the dots are noise.

**[владелец]** From far, only huts and campsites: where to sleep. The other kinds come when an area fills the screen.

**[агент]** The first zoom of the address is 6. At zoom 5, the names of countries hide most of the icons, and the Alps look empty.

### The groups are ready in the tiles

**[агент]** The build makes the groups (`supercluster`, 60 px), and the browser loads only the tiles of the screen: about 24 KB for a view. With the groups made in the browser, it would load all places first.

### The data come from QLever

**[агент]** [QLever](https://qlever.dev/osm-planet) is a public SPARQL service over the whole OpenStreetMap. One query for each tag value gives all places with names in less than a minute, without a key.

Alternatives:
- The planet file is 80 GB.
- The Overpass API was overloaded for an hour on the day of the research, with queries for one region.
- Tiles of our own from Planetiler: needed only if OpenFreeMap closes (backlog).

The counts agree with taginfo (14 139 and 14 264 alpine huts). The build stops if a kind has less than about 80 % of the present count, and the old file stays.

**[агент]** Shelters are only `basic_hut`, `lean_to`, `weather_shelter` and `rock_shelter`. Most of the 705 thousand `amenity=shelter` are bus stops and picnic roofs.

### One PMTiles file in the bucket of the BRouter tiles

**[агент]** 640 thousand tiles are one file of 86 MB. `functions/tiles` already reads parts of files from R2, so the app needs no new service, no new key and no new limit. The npm package `pmtiles` only reads, so `scripts/places/archive.mjs` writes the format by its specification, and the test reads the result with that package.

**[агент]** The build runs once a month. Huts and campsites do not change faster.

### The basemap takes over at zoom 14

**[агент]** From MapLibre zoom 14 the `poi` layer of the basemap shows each place as before. The icons and the order of names are the same.

### The click on a group

**[агент]** A click zooms the map to the zoom where the group opens; the tile has this zoom. The click works only when no line is edited and no track is under it: a click during drawing still adds a point. The selected track stays selected.

### Errors are silent

**[агент]** The source has its own code `places`, as the terrain does: without the file, the map is as before, without a message and without a fallback to another basemap.

## Risks / Trade-offs

- QLever has no SLA. A failed build leaves the file of the previous month, and GitHub sends a letter.
- Places of two kinds can have two signs side by side. Where there is no room, a hut or a campsite stays, and a group stays before a single place.
- The requests for the file count to the limit of `/tiles/` (1200 per minute per IP). A view needs 4–8 requests.
