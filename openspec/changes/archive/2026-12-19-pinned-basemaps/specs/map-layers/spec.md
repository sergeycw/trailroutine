## MODIFIED Requirements

### Requirement: Настройка списка слоёв

Пользователь SHALL мочь скрыть или показать слой каталога в списке `All layers` и вернуть список по умолчанию кнопкой «Reset». Закреплённых подложек, кнопки хитмэпа «Strava heatmap (all)» и снимков по датам в настройке SHALL NOT быть: они в столбце и в списке всегда. Слои групп SHALL быть в списке по умолчанию. Снятая галочка такого слоя без умолчания каталога в настройках, записанных раньше, — прежнее умолчание и SHALL NOT скрывать его.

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

### Requirement: Круг во время отката

Пока на карте подложка отката, круг подложки, с которой начался откат, SHALL NOT быть отмечен, а его нажатие SHALL снова выбирать её. Откат SHALL NOT менять булавки.

#### Scenario: Круг во время отката

- **WHEN** после отката с OpenFreeMap Outdoor на Tracestrack Topo пользователь нажимает круг OpenFreeMap Outdoor
- **THEN** до нажатия ни один круг не отмечен; приложение снова пробует OpenFreeMap Outdoor, в адресе, в сохранённом выборе и в булавках Tracestrack Topo не появляется

### Requirement: Переключатели оверлеев справа

Под кругами подложек приложение SHALL показывать круглую кнопку тепловой карты Strava, даже если «Strava heatmap (all)» снят в сохранённых настройках; кнопки отмывки в столбце нет. Нажатие SHALL включать хитмэп Strava вида, отмеченного в `All layers`, или выключать включённый; кнопка с включённым хитмэпом SHALL быть отмечена. Название хитмэпа, который включит или выключит нажатие, — подсказкой и в `aria-label`.

#### Scenario: Оверлей кнопкой

- **WHEN** пользователь нажимает переключатель «Strava heatmap (all)»
- **THEN** тепловая карта Strava включена, переключатель отмечен; второе нажатие её выключает

#### Scenario: Отмывки в столбце нет

- **WHEN** приложение открыто без настроек слоёв
- **THEN** кнопки «Relief shading» в столбце нет, отмывка включается в `All layers`

#### Scenario: Кнопка хитмэпа при снятом в настройках

- **WHEN** в сохранённых настройках «Strava heatmap (all)» снят (так у пользователей старого клиента)
- **THEN** кнопка хитмэпа «Strava heatmap (all)» в столбце на месте

### Requirement: Name of a column button

When the pointer is over a button of the layer column or the keyboard focus is on it, the app SHALL show its name in a glass label to the left of it. The name of a circle is its basemap, the name of the heatmap button is the heatmap that a press turns on or off. The label SHALL NOT get clicks of the map.

#### Scenario: Name on hover

- **WHEN** the pointer comes over the heatmap button
- **THEN** the label «Strava heatmap (all)» shows to the left of the button, and it goes away with the pointer

### Requirement: All layers in one list

Under the column buttons there SHALL be the button `All layers`. It opens one flat list: under `Basemaps`, radio buttons of the catalog basemaps, dated imagery and custom basemaps; under `Overlays`, first the Strava heatmap, then check boxes of the other overlays. Each catalog basemap of a circle group SHALL have a preview from the build. A choice SHALL NOT close the list. At the bottom are `Configure layers` and `Add custom layer`. The list SHALL NOT be higher than the window, the rest scrolls.

#### Scenario: Полный список

- **WHEN** пользователь без своих слоёв нажимает `All layers`
- **THEN** в списке под `Basemaps` — OpenFreeMap Outdoor (отмечена), Tracestrack Topo, Google Map, Google Satellite, «Satellite by date» и остальные подложки групп, под `Overlays` — сначала Strava heatmap, потом Relief shading, внизу — `Configure layers` и `Add custom layer`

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

## ADDED Requirements

### Requirement: Circles of the pinned basemaps

Справа сверху над кнопками карты приложение SHALL показывать круги закреплённых подложек в порядке `All layers`, даже если подложка скрыта в Configure layers. Картинка круга — его подложка, нажатие SHALL выбирать её. Круг SHALL быть отмечен, пока его подложка на карте; иначе не отмечен ни один. Превью SHALL NOT запрашивать тайлы: картинки — из сборки. Название подложки — подсказкой и в `aria-label`.

#### Scenario: Подложка по превью

- **WHEN** пользователь нажимает превью «Google Satellite»
- **THEN** подложка — Google Satellite, превью отмечено, в адресе `l=L`

#### Scenario: Превью без настроек

- **WHEN** приложение открыто без настроек слоёв
- **THEN** в превью — OpenFreeMap Outdoor, Google Map и Google Satellite, отмечено OpenFreeMap Outdoor

#### Scenario: The pinned basemap on the map marks its circle

- **WHEN** the app opens with `l=G`
- **THEN** the circles are OpenFreeMap Outdoor, Google Map and Google Satellite, the circle of Google Map is marked

#### Scenario: Выбранная подложка вне превью

- **WHEN** выбрана своя подложка
- **THEN** ни один круг не отмечен

#### Scenario: Скрытая подложка в превью

- **WHEN** «Google Map» скрыта в Configure layers
- **THEN** превью «Google Map» на месте, нажатие на него выбирает подложку

#### Scenario: Превью без запросов тайлов

- **WHEN** приложение открыто по адресу с `l=O`
- **THEN** три превью видны, тайлы OpenFreeMap Outdoor, Google Map и Google Satellite не запрашиваются


### Requirement: Pinned basemaps

A basemap of the sections «Topo maps», «Maps» and «Satellite» SHALL have a pin in its row of `All layers`. A press on the pin SHALL add the basemap to the circles or remove it and SHALL NOT change the basemap on the map. A choice in the list, a link and a fallback SHALL NOT change the circles. The pins SHALL survive a reload. Without settings, the pins are OpenFreeMap Outdoor, Google Map and Google Satellite.

#### Scenario: Pin a basemap

- **WHEN** the user presses the pin of «OpenTopoMap» in `All layers`, then presses it again
- **THEN** after the first press the circles are OpenFreeMap Outdoor, OpenTopoMap, Google Map and Google Satellite, and the basemap does not change; after the second press OpenTopoMap is not a circle

#### Scenario: A choice in the list does not change the circles

- **WHEN** the user selects «Yandex map» in `All layers`
- **THEN** the basemap is Yandex map, the circles stay OpenFreeMap Outdoor, Google Map and Google Satellite, no circle is marked, and the section labels have no image

#### Scenario: Pins after a reload

- **WHEN** the user pins «Sentinel-2 cloudless», reloads the tab and presses its circle
- **THEN** after the reload Sentinel-2 cloudless is the fourth circle, and the press selects it

#### Scenario: A fallback does not change the pins

- **WHEN** OpenFreeMap Outdoor and Tracestrack Topo are unavailable, the map shows OpenStreetMap, and the user presses the circle of Google Map
- **THEN** before the press the circles are the default pins and no circle is marked; after the press the basemap is Google Map

### Requirement: Pin limits

There SHALL be at least 1 and at most 4 pins. At a limit the pin SHALL NOT act, and SHALL tell the reason «4 pins at most» or «1 pin at least» in its label and, on a press, in a toast. Dated imagery and custom basemaps SHALL NOT have a pin.

#### Scenario: Pin limits

- **WHEN** the user pins «OpenTopoMap», presses the pin of «Yandex map», unpins all circles but OpenFreeMap Outdoor and presses its pin
- **THEN** Yandex map does not become a circle and the toast says «4 pins at most»; OpenFreeMap Outdoor stays the only circle; «Satellite by date» has no pin

### Requirement: Pins of old settings

Settings from before the pins SHALL give the pins that the circles showed: in each section, the saved basemap if it is of the section, else the basemap that the circle remembered, else the first basemap of the section. Unknown codes and codes above the limit SHALL go away.

#### Scenario: Pins of old settings

- **WHEN** the saved basemap is Yandex map, and the circles remembered OpenTopoMap and Sentinel-2 cloudless
- **THEN** the pins are OpenTopoMap, Yandex map and Sentinel-2 cloudless

#### Scenario: Отмеченный круг не меняет подложку

- **WHEN** сохранённый выбор — OpenTopoMap, памяти групп нет, и пользователь нажимает круг OpenTopoMap
- **THEN** круги — OpenTopoMap, Google Map и Google Satellite, подложка остаётся OpenTopoMap

### Requirement: Heatmap in All layers

Under `Overlays`, first, the app SHALL show the check box «Strava heatmap» and under it radio buttons of the kinds: All, Run, Ride, Winter. The check box SHALL turn the heatmap of the marked kind on and off, as the heatmap button. A choice of a kind SHALL turn on the heatmap of that kind. While the heatmap is off, the kind SHALL stay marked in muted colors. A heatmap on the map, also from a link, SHALL be the kind. The kind SHALL survive a reload.

#### Scenario: Heatmap kind

- **WHEN** the user selects the kind «Run» in `All layers` and presses the heatmap button two times
- **THEN** «Strava heatmap (run)» is on, the name of the button is «Strava heatmap (run)»

### Requirement: Basemap sections

Under `Basemaps` in `All layers`, the basemaps SHALL be in the sections «Topo maps», «Maps» and «Satellite», then «Other» with dated imagery and custom basemaps. The section labels SHALL have no image.

#### Scenario: Sections of the circles

- **WHEN** the user opens `All layers`
- **THEN** under `Basemaps` there are the sections «Topo maps», «Maps», «Satellite» and «Other»; «Maps» has Google Map, Yandex map, OpenStreetMap and Google Terrain; «Other» has «Satellite by date»

## REMOVED Requirements

### Requirement: Превью подложек справа

**Reason**: the circles are no longer the three types; «Circles of the pinned basemaps» replaces it.

**Migration**: «Pins of old settings».

### Requirement: Круг помнит выбор типа

**Reason**: a circle is a pinned basemap and has no memory (design pinned-basemaps); the heatmap kind is in «Heatmap in All layers».

**Migration**: «Pins of old settings» turns the memory into pins one time.

### Requirement: Group of a basemap circle

**Reason**: the group at the circle repeated the menus of quick-layer-menus that the owner replaced with one list.

**Migration**: none: the pins in `All layers` change the circles.

### Requirement: Basemap sections of the circles

**Reason**: a section is no longer the map of a circle; «Basemap sections» keeps the sections without the image of a circle.

**Migration**: none.
