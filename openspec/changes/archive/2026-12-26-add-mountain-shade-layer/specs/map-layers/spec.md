## ADDED Requirements

### Requirement: Mountain shade

The overlay «Mountain shade» (`Sh` in `l=`) SHALL darken the places where the relief hides the sun at the chosen date and time, at any place in the world. Between sunset and sunrise the whole land SHALL be dark. The shade SHALL be above the basemap and under the contour lines, the Strava heatmap and the tracks, and SHALL show the attribution of Terrain Tiles. Trees and buildings SHALL NOT make a shade. While the overlay is off, the app SHALL NOT request relief for it.

#### Scenario: Shade of a mountain

- **WHEN** «Mountain shade» is on and the sun is low in the east
- **THEN** the land to the west of a mountain is dark, and the slope that looks at the sun is not

#### Scenario: High sun

- **WHEN** the sun is higher than every slope
- **THEN** the map has no shade

#### Scenario: Night

- **WHEN** the chosen time is before sunrise or after sunset
- **THEN** the whole map is dark

#### Scenario: Shade across the edge of a tile

- **WHEN** a mountain is in one map tile and its shade goes into the next tile
- **THEN** the shade continues in the next tile without a gap

#### Scenario: Shade at a far zoom

- **WHEN** «Mountain shade» is on and the zoom is less than 8 (`m=` of the address)
- **THEN** the map has no shade, relief is not requested, and the control shows «Zoom in to see the shade»

#### Scenario: Old link with Relief shading

- **WHEN** the user opens a link with `l=O/Hs/Ct`
- **THEN** the map has OpenStreetMap and «Contour lines», without a message

### Requirement: Control of the shade

While «Mountain shade» is on, the bottom of the map SHALL have a control with the date and a time slider. The slider SHALL go from one hour before sunrise to one hour after sunset, and its color SHALL show the day and the night. A change SHALL redraw the shade, and the old shade SHALL stay on the map until the new one is ready.

#### Scenario: Shade control shows

- **WHEN** the user turns on «Mountain shade» in `All layers`
- **THEN** the control with today and the local time of the map center shows at the bottom of the map; without the overlay there is no control

#### Scenario: Other time

- **WHEN** the user moves the slider
- **THEN** the control shows the new time and the map shows the shade of that time

#### Scenario: Other date

- **WHEN** the user selects another date in the control
- **THEN** the control and the shade are of that date, and the time stays

#### Scenario: Polar day and polar night

- **WHEN** the sun does not rise or does not set on that date at the map center
- **THEN** the slider covers the whole day

### Requirement: Local time of the shade

The date and the time of the shade SHALL be the local time of the map center, with the summer time of that place. The first value SHALL be today and the current time there. At night, the first time SHALL move into the daylight. The date and the time SHALL NOT go into the address.

#### Scenario: Turned on at night

- **WHEN** the user turns on «Mountain shade» after sunset
- **THEN** the time is one hour before sunset

#### Scenario: Place in another time zone

- **WHEN** the map moves to a place in another time zone
- **THEN** the date and the time stay the same and are the local time of the new place

## MODIFIED Requirements

### Requirement: Каталог слоёв

Приложение SHALL предлагать слои старого клиента с теми же кодами, группами и названиями (без учёта регистра), кроме удалённых (`W`, `Ng`, `Q`, `Z`), и SHALL добавлять оверлеи «Mountain shade» (`Sh`) и «Contour lines» (`Ct`), подложку «Tracestrack Topo» (`Tt`, первой в группе `Default layers`), подложки «Sentinel-2 cloudless» (`S2`) и «Satellite by date» (`Hls`) сразу после «ESRI Satellite». Каждый показанный слой SHALL иметь свою атрибуцию в подписи карты.

#### Scenario: Список слоёв

- **WHEN** пользователь открывает настройку списка слоёв
- **THEN** в ней 31 слой по группам старого клиента — 36 слоёв каталога без пяти кнопок столбца, первые — «Tracestrack Topo», «OpenStreetMap», «ESRI Satellite»; слоёв Slazav, Wikimapia и сетки советских топокарт нет

#### Scenario: Атрибуция слоя

- **WHEN** включён оверлей «Waymarked Hiking Trails» поверх OpenStreetMap
- **THEN** в подписи карты есть атрибуция обоих слоёв

#### Scenario: Атрибуция Tracestrack

- **WHEN** включена подложка «Tracestrack Topo»
- **THEN** в подписи карты — подпись из условий Tracestrack «Data: © OpenStreetMap contributors, SRTM, GEBCO, SONNY's LiDAR DTM, NASADEM, ESA WorldCover; Maps © Tracestrack», где «Maps © Tracestrack» — ссылка на `https://www.tracestrack.com/`, а «© OpenStreetMap contributors» — на `https://www.openstreetmap.org/copyright`

### Requirement: Выбор переживает перезагрузку

Приложение SHALL сохранять последний выбор слоёв и настройки списка в `localStorage` под своими ключами, не трогая `leafletLayersSettings` старого клиента, и SHALL применять сохранённый выбор при открытии без годного `l=`.

#### Scenario: Перезагрузка без l=

- **WHEN** пользователь включил подложку «Google Satellite» и оверлей «Contour lines», затем открыл `/` без параметров
- **THEN** включены Google Satellite и Contour lines

### Requirement: Переключатели оверлеев справа

Под кругами подложек приложение SHALL показывать круглую кнопку тепловой карты Strava, даже если «Strava heatmap (all)» снят в сохранённых настройках; кнопки тени гор в столбце нет. Нажатие SHALL включать хитмэп Strava вида, отмеченного в `All layers`, или выключать включённый; кнопка с включённым хитмэпом SHALL быть отмечена. Название хитмэпа, который включит или выключит нажатие, — подсказкой и в `aria-label`.

#### Scenario: Оверлей кнопкой

- **WHEN** пользователь нажимает переключатель «Strava heatmap (all)»
- **THEN** тепловая карта Strava включена, переключатель отмечен; второе нажатие её выключает

#### Scenario: Отмывки в столбце нет

- **WHEN** приложение открыто без настроек слоёв
- **THEN** кнопки «Mountain shade» в столбце нет, тень включается в `All layers`

#### Scenario: Кнопка хитмэпа при снятом в настройках

- **WHEN** в сохранённых настройках «Strava heatmap (all)» снят (так у пользователей старого клиента)
- **THEN** кнопка хитмэпа «Strava heatmap (all)» в столбце на месте

### Requirement: Горизонтали

Оверлей «Contour lines» (`Ct` в `l=`) SHALL рисовать горизонтали, построенные в браузере по данным AWS Terrain Tiles, с шагом, который мельчает с зумом; основные горизонтали SHALL быть толще и подписаны высотой в метрах. Слой SHALL лежать над «Mountain shade» и показывать атрибуцию Terrain Tiles. На зуме ниже 11 (`m=` адреса) горизонтали SHALL не строиться, а данные рельефа ради них SHALL не запрашиваться.

#### Scenario: Горизонтали из рельефа

- **WHEN** приложение открыто по адресу с `l=O/Ct` на зуме 14 (`m=14`) над склоном
- **THEN** на карте горизонтали через 20 м, каждая пятая — основная, с подписью высоты; рельеф запрошен у AWS Terrain Tiles, в подписи карты — ссылка на атрибуцию Terrain Tiles

#### Scenario: Горизонтали над отмывкой

- **WHEN** включены «Contour lines» и «Mountain shade»
- **THEN** горизонтали лежат над тенью и под тепловой картой Strava

#### Scenario: Горизонтали на мелком зуме

- **WHEN** приложение открыто по адресу с `l=O/Ct` на зуме 10 (`m=10`)
- **THEN** горизонталей нет, рельеф у AWS Terrain Tiles не запрашивается

### Requirement: All layers in one list

Under the column buttons there SHALL be the button `All layers`. It opens one flat list: under `Basemaps`, radio buttons of the catalog basemaps, dated imagery and custom basemaps; under `Overlays`, first the Strava heatmap, then check boxes of the other overlays. Each catalog basemap of a circle group SHALL have a preview from the build. A choice SHALL NOT close the list. At the bottom are `Configure layers` and `Add custom layer`. The list SHALL NOT be higher than the window, the rest scrolls.

#### Scenario: Полный список

- **WHEN** пользователь без своих слоёв нажимает `All layers`
- **THEN** в списке под `Basemaps` — OpenFreeMap Outdoor (отмечена), Tracestrack Topo, Google Map, Google Satellite, «Satellite by date» и остальные подложки групп, под `Overlays` — сначала Strava heatmap, потом Mountain shade, внизу — `Configure layers` и `Add custom layer`

#### Scenario: Basemap from the list

- **WHEN** the user selects «Sentinel-2 cloudless» in `All layers`
- **THEN** the basemap is Sentinel-2 cloudless, the address has `l=S2`, no circle is marked (Sentinel-2 cloudless is not pinned), the list stays open

#### Scenario: Heatmap from the list

- **WHEN** «Strava heatmap (all)» is on, the user selects the kind «Ride» in `All layers`, clears the check box «Strava heatmap» and selects the kind «Run»
- **THEN** after «Ride» only «Strava heatmap (ride)» of the heatmaps is on, the address has `l=Of/Sb`, the heatmap button is marked; the check box turns the heatmap off, and «Ride» stays marked; «Run» turns on «Strava heatmap (run)»

#### Scenario: Своя подложка в списке

- **WHEN** пользователь добавил свою подложку «My winter map» и выбрал Google Satellite кругом спутника
- **THEN** в `All layers` есть радиокнопка «My winter map» без отметки; нажатие на неё выбирает свою подложку

#### Scenario: List without tile requests

- **WHEN** the user opens `All layers` with the basemap OpenStreetMap
- **THEN** the previews are visible, no tiles of the other basemaps are requested

### Requirement: Quiet terrain of OpenFreeMap Outdoor

The basemap OpenFreeMap Outdoor SHALL have its own pale relief at any zoom and thin contour lines without numbers from zoom 11 (`m=` of the address), both under the water, the roads and the labels. «Contour lines» SHALL replace the thin lines. A failure of the terrain data SHALL leave the basemap on the map without a message.

#### Scenario: Terrain of the default map

- **WHEN** the map has the basemap OpenFreeMap Outdoor without overlays
- **THEN** the relief and the contour lines are above the forest and under the water and the roads, and the address has `l=Of`

#### Scenario: Strong versions replace the quiet ones

- **WHEN** the user turns on «Contour lines» on OpenFreeMap Outdoor
- **THEN** the map has only the lines with numbers, without the quiet lines under them, and the pale relief stays

#### Scenario: Terrain only on this basemap

- **WHEN** the user changes the basemap to a satellite image
- **THEN** there is no relief and there are no contour lines

#### Scenario: Terrain data not available

- **WHEN** Mapterhorn answers with an error
- **THEN** OpenFreeMap Outdoor stays on the map, without a fallback to another basemap and without a message

### Requirement: ESRI Satellite and Bing Satellite

The app SHALL have the basemaps ESRI Satellite (`E`) and Bing Satellite (`I`) in the group of the satellite circle, after Google Satellite. Where a provider has no detailed imagery, the map SHALL show the enlarged image of a smaller zoom, without a gap and without a message. If a server does not answer, the usual message SHALL show.

#### Scenario: Link with ESRI or Bing Satellite

- **WHEN** the user opens a link with `l=E/Ct` or `l=I/Ct`
- **THEN** the basemap is ESRI Satellite or Bing Satellite, «Contour lines» is on, and the address keeps the code

#### Scenario: Place without detailed imagery

- **WHEN** the map has the basemap ESRI Satellite or Bing Satellite at a zoom that the provider does not have for this place
- **THEN** the map shows the image of a smaller zoom, and there is no message about tiles

### Requirement: Yandex map and Yandex Satellite

The app SHALL have the basemap Yandex map (`Y`) in the group of the map circle after Google Map, and Yandex Satellite (`S`) in the group of the satellite circle after Bing Satellite. Roads and rivers of both layers SHALL be in the same place as on the other basemaps. Where Yandex has no detailed imagery, the map SHALL show the enlarged image of a smaller zoom, without a message. The attribution SHALL be a link to Yandex Maps.

#### Scenario: Link with a Yandex layer

- **WHEN** the user opens a link with `l=Y` or `l=S/Ct`
- **THEN** the basemap is Yandex map or Yandex Satellite, the address keeps the code, and the map has the attribution «Yandex»

#### Scenario: Yandex Satellite in the right place

- **WHEN** the map has the basemap Yandex Satellite at 42°N
- **THEN** each tile is made from the Yandex tiles that cover the same latitudes, moved by the difference of the projections

#### Scenario: Place without Yandex imagery

- **WHEN** the map has the basemap Yandex Satellite at a zoom that Yandex does not have for this place
- **THEN** the map shows the image of a smaller zoom, and there is no message about tiles

## REMOVED Requirements

### Requirement: Отмывка рельефа

**Reason**: OpenFreeMap Outdoor has its own relief, and «Mountain shade» shows the real shade (owner, 2026-12-26).
**Migration**: None. The code `Hs` in a link or in a saved selection is ignored.

### Requirement: Relief inside OpenFreeMap Outdoor

**Reason**: It was about the overlay «Relief shading», which is removed. The pale relief of the basemap stays in «Quiet terrain of OpenFreeMap Outdoor».
**Migration**: None.
