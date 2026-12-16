## ADDED Requirements

### Requirement: Search in Configure layers

`Configure layers` SHALL have a search field with the same rules as the search of `All layers`. The query SHALL NOT change the check boxes of the hidden rows. The query SHALL be empty when the dialog opens again.

#### Scenario: Find a layer in the settings

- **WHEN** the user types `topo swe` in the search field, selects the check box of Sweden topo and presses «Save»
- **THEN** Sweden topo is in the list of `All layers`, and the other layers of the list stay

## MODIFIED Requirements

### Requirement: Каталог слоёв

Приложение SHALL предлагать слои старого клиента с теми же кодами, группами и названиями (без учёта регистра), кроме удалённых (`Y`, `S`, `W`, `Ng`, `Q`, `Z`, `E`, `I`), и SHALL добавлять оверлеи «Relief shading» (`Hs`) и «Contour lines» (`Ct`), подложку «Tracestrack Topo» (`Tt`, первой в группе `Default layers`), подложки «Sentinel-2 cloudless» (`S2`) и «Satellite by date» (`Hls`) сразу после «OpenStreetMap». Каждый показанный слой SHALL иметь свою атрибуцию в подписи карты.

#### Scenario: Список слоёв

- **WHEN** пользователь открывает настройку списка слоёв
- **THEN** в ней 27 слоёв по группам старого клиента — 32 слоя каталога без пяти кнопок столбца, первые — «Tracestrack Topo», «OpenStreetMap», «Sentinel-2 cloudless»; слоёв Яндекса, Slazav, Wikimapia, ESRI Satellite, Bing Satellite и сетки советских топокарт нет

#### Scenario: Атрибуция слоя

- **WHEN** включён оверлей «Waymarked Hiking Trails» поверх OpenStreetMap
- **THEN** в подписи карты есть атрибуция обоих слоёв

#### Scenario: Атрибуция Tracestrack

- **WHEN** включена подложка «Tracestrack Topo»
- **THEN** в подписи карты — подпись из условий Tracestrack «Data: © OpenStreetMap contributors, SRTM, GEBCO, SONNY's LiDAR DTM, NASADEM, ESA WorldCover; Maps © Tracestrack», где «Maps © Tracestrack» — ссылка на `https://www.tracestrack.com/`, а «© OpenStreetMap contributors» — на `https://www.openstreetmap.org/copyright`

### Requirement: Настройка списка слоёв

Пользователь SHALL мочь скрыть или показать слой каталога в списке `All layers` и вернуть список по умолчанию кнопкой «Reset». Кнопок столбца — первых слоёв групп и снимков по датам — в настройке SHALL NOT быть: они в столбце и в списке всегда. Слои групп SHALL быть в списке по умолчанию. Снятая галочка такого слоя без умолчания каталога в настройках, записанных раньше, — прежнее умолчание и SHALL NOT скрывать его.

#### Scenario: Скрыть слой из списка

- **WHEN** пользователь снимает «CyclOSM» в настройке списка и нажимает «Save»
- **THEN** CyclOSM пропадает из `All layers` и остаётся скрытым после перезагрузки

#### Scenario: Кнопок столбца в настройке нет

- **WHEN** пользователь открывает Configure layers без настроек
- **THEN** в нём нет OpenFreeMap Outdoor, Google Map, Google Satellite, «Strava heatmap (all)» и «Satellite by date»; Tracestrack Topo, OpenTopoMap и «Strava heatmap (run)» отмечены

#### Scenario: Слои меню отмечены по умолчанию

- **WHEN** настроек слоёв нет
- **THEN** OpenTopoMap и «Strava heatmap (run)» в списке, хотя в каталоге они не по умолчанию; Norway topo — нет

#### Scenario: Старые настройки галочек

- **WHEN** сохранённые настройки прежнего формата (или старого клиента) снимают OpenTopoMap, «Strava heatmap (run)» и CyclOSM
- **THEN** OpenTopoMap и «Strava heatmap (run)» в списке, CyclOSM скрыт

#### Scenario: Hidden layer on the map

- **WHEN** the user selects «OpenTopoMap», clears its check box in Configure layers, reloads the tab and selects «Google Satellite»
- **THEN** after the reload OpenTopoMap is on the map and in the list, after the choice of the satellite it is not in the list

### Requirement: Региональные слои

Региональные слои (Норвегия, Финляндия, Швеция, Великобритания, Словакия, Испания, Швейцария, Tsvetkov) SHALL запрашивать тайлы только внутри прямоугольника своего покрытия и только с зума, с которого слой показывался в старом клиенте.

#### Scenario: Региональный слой вне покрытия

- **WHEN** включён «Norway topo», а карта показывает Тбилиси
- **THEN** тайлы Norway topo не запрашиваются

#### Scenario: Слой с минимальным зумом

- **WHEN** включён «Great Britain topo» на зуме старого клиента 10
- **THEN** его тайлы не запрашиваются, в переключателе у слоя подпись «zoom ≥ 12»
