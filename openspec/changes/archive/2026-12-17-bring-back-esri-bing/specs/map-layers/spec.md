## ADDED Requirements

### Requirement: ESRI Satellite and Bing Satellite

The app SHALL have the basemaps ESRI Satellite (`E`) and Bing Satellite (`I`) in the group of the satellite circle, after Google Satellite. Where a provider has no detailed imagery, the map SHALL show the enlarged image of a smaller zoom, without a gap and without a message. If a server does not answer, the usual message SHALL show.

#### Scenario: Link with ESRI or Bing Satellite

- **WHEN** the user opens a link with `l=E/Hs` or `l=I/Hs`
- **THEN** the basemap is ESRI Satellite or Bing Satellite, «Relief shading» is on, and the address keeps the code

#### Scenario: Place without detailed imagery

- **WHEN** the map has the basemap ESRI Satellite or Bing Satellite at a zoom that the provider does not have for this place
- **THEN** the map shows the image of a smaller zoom, and there is no message about tiles

## MODIFIED Requirements

### Requirement: Каталог слоёв

Приложение SHALL предлагать слои старого клиента с теми же кодами, группами и названиями (без учёта регистра), кроме удалённых (`Y`, `S`, `W`, `Ng`, `Q`, `Z`), и SHALL добавлять оверлеи «Relief shading» (`Hs`) и «Contour lines» (`Ct`), подложку «Tracestrack Topo» (`Tt`, первой в группе `Default layers`), подложки «Sentinel-2 cloudless» (`S2`) и «Satellite by date» (`Hls`) сразу после «ESRI Satellite». Каждый показанный слой SHALL иметь свою атрибуцию в подписи карты.

#### Scenario: Список слоёв

- **WHEN** пользователь открывает настройку списка слоёв
- **THEN** в ней 29 слоёв по группам старого клиента — 34 слоя каталога без пяти кнопок столбца, первые — «Tracestrack Topo», «OpenStreetMap», «ESRI Satellite»; слоёв Яндекса, Slazav, Wikimapia и сетки советских топокарт нет

#### Scenario: Атрибуция слоя

- **WHEN** включён оверлей «Waymarked Hiking Trails» поверх OpenStreetMap
- **THEN** в подписи карты есть атрибуция обоих слоёв

#### Scenario: Атрибуция Tracestrack

- **WHEN** включена подложка «Tracestrack Topo»
- **THEN** в подписи карты — подпись из условий Tracestrack «Data: © OpenStreetMap contributors, SRTM, GEBCO, SONNY's LiDAR DTM, NASADEM, ESA WorldCover; Maps © Tracestrack», где «Maps © Tracestrack» — ссылка на `https://www.tracestrack.com/`, а «© OpenStreetMap contributors» — на `https://www.openstreetmap.org/copyright`

## REMOVED Requirements

### Requirement: Removed satellite basemaps

**Reason**: ESRI Satellite and Bing Satellite are in the catalog again (owner 2026-12-17).

**Migration**: links with `l=E` and `l=I` open their own layers.
