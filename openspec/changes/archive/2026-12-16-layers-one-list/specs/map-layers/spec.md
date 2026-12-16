# Delta: map-layers

## ADDED Requirements

### Requirement: Name of a column button

When the pointer is over a button of the layer column or the keyboard focus is on it, the app SHALL show its name in a glass label to the left of it. The name of a basemap circle and of the heatmap button is the layer that a press selects. The label SHALL NOT get clicks of the map.

#### Scenario: Name on hover

- **WHEN** the pointer comes over the satellite circle
- **THEN** the label «Google Satellite» shows to the left of the circle, and it goes away with the pointer

### Requirement: Search in the layer list

`All layers` SHALL have a search field at the top. A query SHALL leave the layers whose name has each word of the query, in any case, with the layers hidden in `Configure layers`. The query SHALL be empty when the list opens again.

#### Scenario: Find a hidden layer

- **WHEN** the user types «norway» in the search of `All layers` without layer settings
- **THEN** the list has Norway topo, Norway roads and Norway paper map, and a check of Norway topo puts it on the map

#### Scenario: Nothing found

- **WHEN** the user types a word that no layer has
- **THEN** the list says `No layers found`, `Configure layers` and `Add custom layer` stay

### Requirement: All layers in one list

Under the column buttons there SHALL be the button `All layers`. It opens one flat list: under `Basemaps`, radio buttons of the catalog basemaps, dated imagery and custom basemaps; under `Overlays`, check boxes of the overlays with the Strava heatmaps. Each catalog basemap of a circle group SHALL have a preview from the build. A choice SHALL NOT close the list. At the bottom are `Configure layers` and `Add custom layer`. The list SHALL NOT be higher than the window, the rest scrolls.

#### Scenario: Полный список

- **WHEN** пользователь без своих слоёв нажимает `All layers`
- **THEN** в списке под `Basemaps` — OpenFreeMap Outdoor (отмечена), Tracestrack Topo, Google Map, Google Satellite, «Satellite by date» и остальные подложки групп, под `Overlays` — Relief shading и Strava heatmap (all), внизу — `Configure layers` и `Add custom layer`

#### Scenario: Basemap from the list

- **WHEN** the user selects «Sentinel-2 cloudless» in `All layers`
- **THEN** the basemap is Sentinel-2 cloudless, the address has `l=S2`, the satellite circle is marked, the list stays open

#### Scenario: Heatmap from the list

- **WHEN** «Strava heatmap (all)» is on, and the user checks «Strava heatmap (ride)» in `All layers`
- **THEN** only «Strava heatmap (ride)» of the heatmaps is on, the address has `l=Of/Sb`, the heatmap button is marked

#### Scenario: Своя подложка в списке

- **WHEN** пользователь добавил свою подложку «My winter map» и выбрал Google Satellite кругом спутника
- **THEN** в `All layers` есть радиокнопка «My winter map» без отметки; нажатие на неё выбирает свою подложку

#### Scenario: List without tile requests

- **WHEN** the user opens `All layers` with the basemap OpenStreetMap
- **THEN** the previews are visible, no tiles of the other basemaps are requested

## MODIFIED Requirements

### Requirement: Настройка списка слоёв

Пользователь SHALL мочь скрыть или показать слой каталога в списке `All layers` и вернуть список по умолчанию кнопкой «Reset». Кнопок столбца — первых слоёв групп и снимков по датам — в настройке SHALL NOT быть: они в столбце и в списке всегда. Слои групп SHALL быть в списке по умолчанию. Снятая галочка такого слоя без умолчания каталога в настройках, записанных раньше, — прежнее умолчание и SHALL NOT скрывать его.

#### Scenario: Скрыть слой из списка

- **WHEN** пользователь снимает «CyclOSM» в настройке списка и нажимает «Ok»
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

### Requirement: Круг помнит выбор типа

Нажатие на круг подложки или на кнопку хитмэпа SHALL включать слой группы, выбранный последним — в списке или по ссылке, — а без такого или если он скрыт в Configure layers — первый слой группы. Нажатие на отмеченный круг SHALL NOT менять подложку. Память SHALL переживать перезагрузку; откат Tracestrack на OpenStreetMap SHALL NOT её менять.

#### Scenario: Круг возвращает выбор

- **WHEN** пользователь в `All layers` выбирает «Sentinel-2 cloudless», нажимает круг топокарты, затем круг спутника
- **THEN** подложка — Sentinel-2 cloudless

#### Scenario: Кнопка хитмэпа помнит выбор

- **WHEN** пользователь в `All layers` включает «Strava heatmap (run)» и дважды нажимает кнопку хитмэпа
- **THEN** включён «Strava heatmap (run)», название кнопки — «Strava heatmap (run)»

#### Scenario: Память после перезагрузки

- **WHEN** пользователь в `All layers` выбирает «Sentinel-2 cloudless», нажимает круг топокарты, перезагружает вкладку и нажимает круг спутника
- **THEN** подложка — Sentinel-2 cloudless

#### Scenario: Отмеченный круг не меняет подложку

- **WHEN** сохранённый выбор — OpenTopoMap, памяти групп нет, и пользователь нажимает круг топокарты
- **THEN** подложка остаётся OpenTopoMap

#### Scenario: Откат не меняет память

- **WHEN** подложка Tracestrack Topo откатилась на OpenStreetMap, пользователь выбирает «Google Satellite» и нажимает круг обычной карты
- **THEN** до выбора отмечен круг обычной карты с названием «OpenStreetMap», после нажатия подложка — Google Map

### Requirement: Контраст кнопок столбца

Круги подложек SHALL иметь тонкое тёмное кольцо и тень, чтобы отделяться и от светлой, и от тёмной карты.

#### Scenario: Контраст кругов и значков

- **WHEN** приложение открыто без настроек слоёв
- **THEN** у трёх кругов подложек тёмное кольцо и тень, значков меню у кругов и у кнопки хитмэпа нет

### Requirement: Снимки по датам кнопкой справа

Под тремя кругами подложек и кнопкой хитмэпа приложение SHALL показывать круглую кнопку «Satellite by date», отмеченную, пока выбрана эта подложка. Нажатие SHALL выбирать «Satellite by date», повторное — возвращать подложку, выбранную до неё, а если её нет — подложку по умолчанию. Название — подсказкой и в `aria-label`.

#### Scenario: Снимки по датам кнопкой

- **WHEN** выбрана подложка OpenStreetMap, и пользователь нажимает кнопку «Satellite by date»
- **THEN** подложка — «Satellite by date», кнопка отмечена, в адресе `l=Hls`, появилась кнопка даты; повторное нажатие возвращает OpenStreetMap и `l=O`

#### Scenario: Ссылка со снимками по датам

- **WHEN** приложение открыто по адресу с `l=Hls&d=2026-10-05`
- **THEN** кнопка «Satellite by date» отмечена, среди превью подложек её нет; нажатие на кнопку выбирает OpenFreeMap Outdoor

#### Scenario: Снимки по датам под кнопками с меню

- **WHEN** приложение открыто без настроек слоёв
- **THEN** в столбце сверху вниз — OpenFreeMap Outdoor, Google Map, Google Satellite, кнопка хитмэпа, «Satellite by date»

## REMOVED Requirements

### Requirement: Меню слоёв столбца

**Reason**: the owner decided on 2026-12-14 to show all layers as one flat list instead of groups behind chevrons.
**Migration**: the layers of the menus are in `All layers` (requirement «All layers in one list»).

### Requirement: Секции оверлеев без сворачивания

**Reason**: the list is flat, the groups have no sections.
**Migration**: all overlays are under `Overlays` (requirement «All layers in one list»).

### Requirement: Полный список слоёв

**Reason**: the list now has the catalog basemaps and the heatmaps, which this requirement excluded.
**Migration**: the requirement «All layers in one list».
