# Design

## Context

The style has no sprite. A style update compares the data of all GeoJSON sources, so it is slow with long tracks. The lines have an offset to the right from zoom 13 (design `offset-track-lines-by-zoom`).

## Decisions

- **One start and one finish for each track, not for each segment [агент].** A track with several segments is one trip. A marker at each segment would look like several tracks.
- **On a loop, the finish is a dot inside the start [агент].** A loop is a track whose ends are less than 30 m apart. Two equal circles would hide one another.
- **The arrows are chevrons in the track color over a white outline [агент].** White arrows inside a 4 px line are not visible. MapLibre asks for the image of a color, and the app draws it on a canvas, as the POI icons.
- **One arrow for each 200 px of the line [агент].** The owner wants a clean map (2026-12-16), and more arrows hide the bends of the line.
- **The glow under the pointer is a feature state [агент].** It does not rebuild the style. The glow is weaker than the glow of the selected track.
- **No hover while the user draws, measures, uses a tool or is in the Street View mode [агент].** In these modes a click does not select a track. After a tap there is also no hover: the browser sends a `mousemove` after a tap, and the glow would stay.

## Risks

- The hit test runs on each `mousemove`. It uses the spatial index of the drawn frame, as the hover of waypoints.
