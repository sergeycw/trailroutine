# Design

## Context

One file always gives one track: all `trk` and `rte` of a GPX, and all lines of a KML or KMZ, become segments of this track. Each file in a ZIP gives its own track. The parsers ignored the names inside. Only the OSM import read the first `<trk><name>`.

## Decisions

### Names of lines before the name of the whole file

The order is:

1. the name of the lines (`trk`, `rte`, Placemark with a line), if all lines have the same useful name;
2. the name of the whole file (`<metadata><name>`, `<gpx><name>` of GPX 1.0, the name of the root `Document` or `Folder`);
3. the cleaned file name.

Usually a file has one line, and its name is the name that the person gave to the route. A program often makes the name of the whole file. Files in public repositories show this: Wikiloc writes `Wikiloc - <name>` in metadata, and Google Earth writes `<name>.kml` in Document.

Several lines with different names are parts, for example `Day 1` and `Day 2`. The track has all the parts, thus the name of one part is wrong for it. A line without a useful name counts as a different name. This rule also gives the correct result for our own KML: its lines are `Line 1`, `Line 2`, and `Document` has the name of the track.

Alternative: the first `<trk><name>`, as in the OSM import. It gives `Day 1` to a track of a week. The OSM import does not change here.

Only direct children give a name. `<metadata><author><name>` is a person, and `<rtept><name>` is a point.

### Technical names

A name inside the file does not count if it is empty, has no letters and no emoji, is a time stamp (`2012-05-09 19:09:20 Auto`), or is a default of a program (`Track 1`, `ACTIVE LOG`, `Untitled Path`, `KmlFile`, also in Russian). The list has only whole names with an optional number. `Day 1` and `Morning hike` stay: a person can recognize a route by them. Cost: `Route 66` counts as a default, and the next source replaces it.

### File name

The rules remove the date and the id only if text with letters remains and this text is not a technical name. Thus `2024-05-01_10-20_Wed.gpx` keeps its date, because `10-20 Wed` says less. The number of a second download stays: `Omalo - komoot (1).gpx` gives `Omalo (1)`. The name goes to the NFC form, because archives from macOS have decomposed letters.

### Parsers give facts, the actions choose the name

`parseGeoFile` still gives `name` = file name, and adds `nameInFile`. `withReadableName` in `import-name.ts` chooses the name when the user opens a file or a direct link. The ZIP filter, the messages and the old links need the real file name, thus the parsers do not change it. `prepareImport` uses `fileName` for the messages.

### Links

A direct link to a file in the search box is a new import, thus it follows the same rules. The search result shows the file name from the link, because the file is not loaded yet. Tracks from the parameters `nktu` and `nktj` keep the name that they had before: another person made this link.

### Name of a saved file

`fileBaseName` does not change. A name from inside a file can have `/`, `:` or `?`. Chromium and WebKit replace `/` and `:` in the name of a download (checked with Playwright on 2026-12-29, Firefox not checked). WebKit loses a name with a line break, thus the import changes white space and control characters to one space.

## Risks

- A track can get a name inside the file that the user does not know, for example a name that another person gave. The user can rename the track.
