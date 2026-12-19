## ADDED Requirements

### Requirement: Yandex map and Yandex Satellite

The app SHALL have the basemap Yandex map (`Y`) in the group of the map circle after Google Map, and Yandex Satellite (`S`) in the group of the satellite circle after Bing Satellite. Roads and rivers of both layers SHALL be in the same place as on the other basemaps. Where Yandex has no detailed imagery, the map SHALL show the enlarged image of a smaller zoom, without a message. The attribution SHALL be a link to Yandex Maps.

#### Scenario: Link with a Yandex layer

- **WHEN** the user opens a link with `l=Y` or `l=S/Hs`
- **THEN** the basemap is Yandex map or Yandex Satellite, the address keeps the code, and the map has the attribution «Yandex»

#### Scenario: Yandex Satellite in the right place

- **WHEN** the map has the basemap Yandex Satellite at 42°N
- **THEN** each tile is made from the Yandex tiles that cover the same latitudes, moved by the difference of the projections

#### Scenario: Place without Yandex imagery

- **WHEN** the map has the basemap Yandex Satellite at a zoom that Yandex does not have for this place
- **THEN** the map shows the image of a smaller zoom, and there is no message about tiles

## MODIFIED Requirements

### Requirement: Каталог слоёв

Приложение SHALL предлагать слои старого клиента с теми же кодами, группами и названиями (без учёта регистра), кроме удалённых (`W`, `Ng`, `Q`, `Z`), и SHALL добавлять оверлеи «Relief shading» (`Hs`) и «Contour lines» (`Ct`), подложку «Tracestrack Topo» (`Tt`, первой в группе `Default layers`), подложки «Sentinel-2 cloudless» (`S2`) и «Satellite by date» (`Hls`) сразу после «ESRI Satellite». Каждый показанный слой SHALL иметь свою атрибуцию в подписи карты.

#### Scenario: Список слоёв

- **WHEN** пользователь открывает настройку списка слоёв
- **THEN** в ней 31 слой по группам старого клиента — 36 слоёв каталога без пяти кнопок столбца, первые — «Tracestrack Topo», «OpenStreetMap», «ESRI Satellite»; слоёв Slazav, Wikimapia и сетки советских топокарт нет

#### Scenario: Атрибуция слоя

- **WHEN** включён оверлей «Waymarked Hiking Trails» поверх OpenStreetMap
- **THEN** в подписи карты есть атрибуция обоих слоёв

#### Scenario: Атрибуция Tracestrack

- **WHEN** включена подложка «Tracestrack Topo»
- **THEN** в подписи карты — подпись из условий Tracestrack «Data: © OpenStreetMap contributors, SRTM, GEBCO, SONNY's LiDAR DTM, NASADEM, ESA WorldCover; Maps © Tracestrack», где «Maps © Tracestrack» — ссылка на `https://www.tracestrack.com/`, а «© OpenStreetMap contributors» — на `https://www.openstreetmap.org/copyright`

### Requirement: Слои в адресе

Приложение SHALL читать `l=` старых ссылок (коды снизу вверх через `/`, свои слои `-cs…`) и SHALL писать в `l=` текущие коды в том же формате при каждой смене слоёв. Если среди кодов нет подложки, `l=` SHALL игнорироваться целиком; неизвестные коды и коды удалённых слоёв SHALL пропускаться без ошибок.

#### Scenario: Ссылка со слоями

- **WHEN** приложение открыто по адресу с `l=Otm/Wp`
- **THEN** включена подложка OpenTopoMap, удалённый `Wp` пропущен, в адресе `l=Otm`

#### Scenario: Ссылка с удалённым слоем

- **WHEN** приложение открыто по адресу с `l=O/F` или `l=O/Wp`
- **THEN** карта открывается со слоем OpenStreetMap без ошибок, удалённый слой не включён

#### Scenario: Ссылка только с удалённым слоем

- **WHEN** приложение открыто по адресу с `l=F` или `l=Q`
- **THEN** карта открывается без ошибок со слоем по умолчанию

#### Scenario: Ссылка со своим слоем

- **WHEN** приложение открыто по адресу с `l=O/-cs<код>`, где код — свой оверлей старого клиента
- **THEN** свой слой добавлен в список и включён поверх OpenStreetMap
