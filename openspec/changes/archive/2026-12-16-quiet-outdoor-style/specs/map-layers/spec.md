## ADDED Requirements

### Requirement: Latin labels of OpenFreeMap Outdoor

The labels of the basemap OpenFreeMap Outdoor SHALL be in Latin script at any zoom. A city, a town, a village and a hamlet SHALL also have the local name under it in smaller text, if it is different. Other objects SHALL have one line. An object without a Latin name SHALL have its local name. The browser language SHALL NOT change the labels.

#### Scenario: Town in Georgia

- **WHEN** the map shows Stepantsminda, with a browser in Russian or in English
- **THEN** the label is «Stepantsminda» and under it «სტეფანწმინდა» in smaller text

#### Scenario: Peak, river or street

- **WHEN** the map shows the peak Kazbegi, which has a local name and a Latin name
- **THEN** its label has only the Latin name and the elevation

#### Scenario: No Latin name

- **WHEN** a place or a street has only the local name «Прогресс»
- **THEN** the label is one line «Прогресс»

### Requirement: Quiet terrain of OpenFreeMap Outdoor

The basemap OpenFreeMap Outdoor SHALL have its own pale relief at any zoom and thin contour lines without numbers from zoom 11 (`m=` of the address), both under the water, the roads and the labels. «Relief shading» SHALL replace the pale relief, and «Contour lines» SHALL replace the thin lines. A failure of the terrain data SHALL leave the basemap on the map without a message.

#### Scenario: Terrain of the default map

- **WHEN** the map has the basemap OpenFreeMap Outdoor without overlays
- **THEN** the relief and the contour lines are above the forest and under the water and the roads, and the address has `l=Of`

#### Scenario: Strong versions replace the quiet ones

- **WHEN** the user turns on «Relief shading» and «Contour lines» on OpenFreeMap Outdoor
- **THEN** the map has only the strong shadows and the lines with numbers, without the quiet ones under them

#### Scenario: Terrain only on this basemap

- **WHEN** the user changes the basemap to a satellite image
- **THEN** there is no relief and there are no contour lines

#### Scenario: Terrain data not available

- **WHEN** AWS Terrain Tiles answer with an error
- **THEN** OpenFreeMap Outdoor stays on the map, without a fallback to another basemap and without a message

### Requirement: Quiet details of OpenFreeMap Outdoor

OpenFreeMap Outdoor SHALL show small objects only on the detailed zooms: peaks without a name, the parts of a town and the footways of a town from zoom 15 of the address. Outlines of parks SHALL NOT be on the map.

#### Scenario: Peak without a name

- **WHEN** a ridge has peaks without a name
- **THEN** they have no label at zoom 14 of the address, and at zoom 15 the label is the mark and the elevation

#### Scenario: Footways of a town

- **WHEN** a town has footways and steps, and a trail goes from the town to the mountains
- **THEN** at zoom 14 of the address the map has the trail without the footways, and at zoom 15 it has them all

## MODIFIED Requirements

### Requirement: Подложка OpenFreeMap Outdoor

Подложка «OpenFreeMap Outdoor» (`Of` в `l=`) SHALL рисовать свой туристический векторный стиль по тайлам OpenFreeMap напрямую с `tiles.openfreemap.org` и рельефу AWS Terrain Tiles, без шрифтов и значков с других адресов. Тропы и грунтовки SHALL отличаться от дорог, вершины и перевалы SHALL подписываться высотой в метрах. Подпись карты SHALL называть источники данных. С зума 14 SHALL быть значки хижин, приютов, кемпингов, воды и смотровых.

#### Scenario: Ссылка с OpenFreeMap Outdoor

- **WHEN** приложение открыто по адресу с `l=Of`
- **THEN** включена подложка «OpenFreeMap Outdoor», описание тайлов и тайлы запрошены у `tiles.openfreemap.org`, кроме рельефа AWS Terrain Tiles, других внешних запросов ради подложки нет, тайлы Tracestrack Topo не запрашиваются, в адресе `l=Of`

#### Scenario: Атрибуция OpenFreeMap

- **WHEN** включена подложка «OpenFreeMap Outdoor»
- **THEN** в подписи карты — «OpenFreeMap © OpenMapTiles Data from OpenStreetMap» со ссылками на `https://openfreemap.org`, `https://www.openmaptiles.org/` и `https://www.openstreetmap.org/copyright` и ссылка на атрибуцию Terrain Tiles

#### Scenario: Вершина с высотой

- **WHEN** на карте с «OpenFreeMap Outdoor» видна вершина Казбек
- **THEN** под её названием — высота «5054» без единицы

#### Scenario: Значки мест для похода

- **WHEN** на подложке `Of` с зума 14 видны горная хижина, приют, кемпинг, питьевая вода и смотровая площадка из тайлов OpenFreeMap
- **THEN** у каждой свой значок, нарисованный приложением (без спрайта и запросов значков), а гостиницы, гостевые дома и магазины значков не получают

### Requirement: Relief inside OpenFreeMap Outdoor

When «Relief shading» is on and no other overlay is between it and the basemap OpenFreeMap Outdoor, the shadows SHALL be drawn inside the basemap style: above the land cover, under the water, the roads, the trails, the icons and the labels. «Relief shading» SHALL still turn these strong shadows on and off. With another overlay between them, the shadows SHALL stay above that overlay.

#### Scenario: Relief under the roads of the basemap

- **WHEN** the map has the basemap OpenFreeMap Outdoor and «Relief shading»
- **THEN** the shadows are above the forest and under the water, the trails and the place labels of the basemap; without «Relief shading» only the quiet relief of the basemap stays

#### Scenario: Relief above an overlay

- **WHEN** the map has the basemap OpenFreeMap Outdoor, an opaque map overlay and «Relief shading»
- **THEN** the shadows are above the overlay

## REMOVED Requirements

### Requirement: Подписи OpenFreeMap Outdoor

**Reason**: the owner wants names in Latin script, with the local name only under towns and villages (2026-12-16).
**Migration**: the requirement «Latin labels of OpenFreeMap Outdoor».
