## MODIFIED Requirements

### Requirement: Groups of the right column

Under the basemap circles, the right column SHALL have three groups: a capsule with the Strava heatmap, Mountain shade, dated imagery and `All layers`; Street View; a capsule with the zoom and the geolocation. On a phone, the groups change (requirement «Buttons of a phone»). In a low window, the buttons above `All layers` SHALL go away from the bottom up: dated imagery first, then the pinned overlays, Mountain shade and the heatmap.

#### Scenario: Layers capsule

- **WHEN** the app opens in a window 900 px high
- **THEN** the heatmap, Mountain shade, dated imagery and `All layers` stand in one capsule under the basemap circles
