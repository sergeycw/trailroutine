## ADDED Requirements

### Requirement: Terrain appears with the map

The quiet relief and the quiet contour lines of OpenFreeMap Outdoor SHALL appear together with the map tile under them, at the first load and when the map moves. A map tile that is ready SHALL wait for its terrain not longer than 3 seconds. A failure of the terrain data SHALL end the wait at once.

#### Scenario: Map and terrain appear together

- **WHEN** the map tiles of a place are loaded, and its relief is not
- **THEN** the place stays empty, and then the map, the relief and the contour lines appear together

#### Scenario: Slow terrain data

- **WHEN** the terrain data do not come in 3 seconds after the map tile
- **THEN** the map appears without them, and they appear when they come

## MODIFIED Requirements

### Requirement: Подложка OpenFreeMap Outdoor

Подложка «OpenFreeMap Outdoor» (`Of` в `l=`) SHALL рисовать свой туристический векторный стиль по тайлам OpenFreeMap напрямую с `tiles.openfreemap.org` и рельефу Mapterhorn, без шрифтов и значков с других адресов. Тропы и грунтовки SHALL отличаться от дорог, вершины и перевалы SHALL подписываться высотой в метрах. Подпись карты SHALL называть источники данных. С зума 14 SHALL быть значки хижин, приютов, кемпингов, воды и смотровых.

#### Scenario: Ссылка с OpenFreeMap Outdoor

- **WHEN** приложение открыто по адресу с `l=Of`
- **THEN** включена подложка «OpenFreeMap Outdoor», описание тайлов и тайлы запрошены у `tiles.openfreemap.org`, кроме рельефа Mapterhorn других внешних запросов ради подложки нет, тайлы Tracestrack Topo не запрашиваются, в адресе `l=Of`

#### Scenario: Атрибуция OpenFreeMap

- **WHEN** включена подложка «OpenFreeMap Outdoor»
- **THEN** в подписи карты — «OpenFreeMap © OpenMapTiles Data from OpenStreetMap» со ссылками на `https://openfreemap.org`, `https://www.openmaptiles.org/` и `https://www.openstreetmap.org/copyright` и ссылка на атрибуцию Mapterhorn

#### Scenario: Вершина с высотой

- **WHEN** на карте с «OpenFreeMap Outdoor» видна вершина Казбек
- **THEN** под её названием — высота «5054» без единицы

#### Scenario: Значки мест для похода

- **WHEN** на подложке `Of` с зума 14 видны горная хижина, приют, кемпинг, питьевая вода и смотровая площадка из тайлов OpenFreeMap
- **THEN** у каждой свой значок, нарисованный приложением (без спрайта и запросов значков), а гостиницы, гостевые дома и магазины значков не получают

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

- **WHEN** Mapterhorn answers with an error
- **THEN** OpenFreeMap Outdoor stays on the map, without a fallback to another basemap and without a message
