## MODIFIED Requirements

### Requirement: Превью подложек справа

Справа сверху над кнопками карты приложение SHALL показывать три круга по типу подложек — топокарта, обычная карта, спутник, — даже если подложка скрыта в Configure layers. Картинка круга — подложка, которую выберет нажатие, в углу — метка группы. Круг SHALL быть отмечен, когда выбрана подложка его группы; при подложке вне групп не отмечен ни один. Превью SHALL NOT запрашивать тайлы: картинки — из сборки. Название подложки, которую выберет нажатие, — подсказкой и в `aria-label`.

#### Scenario: Подложка по превью

- **WHEN** пользователь нажимает превью «Google Satellite»
- **THEN** подложка — Google Satellite, превью отмечено, в адресе `l=L`

#### Scenario: Превью без настроек

- **WHEN** приложение открыто без настроек слоёв
- **THEN** в превью — OpenFreeMap Outdoor, Google Map и Google Satellite, отмечено OpenFreeMap Outdoor

#### Scenario: Подложка группы отмечает круг

- **WHEN** выбрана подложка «Google Terrain»
- **THEN** отмечен круг обычной карты, его название — «Google Terrain»

#### Scenario: Выбранная подложка вне превью

- **WHEN** выбрана своя подложка
- **THEN** ни один круг не отмечен

#### Scenario: Скрытая подложка в превью

- **WHEN** «Google Map» скрыта в Configure layers
- **THEN** превью «Google Map» на месте, нажатие на него выбирает подложку

#### Scenario: Превью без запросов тайлов

- **WHEN** приложение открыто по адресу с `l=O`
- **THEN** три превью видны, тайлы OpenFreeMap Outdoor, Google Map и Google Satellite не запрашиваются

#### Scenario: Картинка круга после выбора в списке

- **WHEN** пользователь выбирает в `All layers` «Yandex map», затем нажимает круг топокарты
- **THEN** у круга обычной карты картинка Yandex map, у раздела «Maps» в `All layers` — тоже

### Requirement: Name of a column button

When the pointer is over the heatmap button or the dated imagery button, or the keyboard focus is on it, the app SHALL show its name in a glass label to the left of it. The name of the heatmap button is the layer that a press selects. A basemap circle SHALL show its group instead of the label. The label SHALL NOT get clicks of the map.

#### Scenario: Name on hover

- **WHEN** the pointer comes over the heatmap button
- **THEN** the label «Strava heatmap (all)» shows to the left of the button, and it goes away with the pointer

## ADDED Requirements

### Requirement: Group of a basemap circle

When the pointer is over a basemap circle, the keyboard focus is on it or a finger presses it for 500 ms, the app SHALL show the group of the circle to the left of it: the basemaps that the circle can select, with images and names. The basemap of the circle SHALL have the outline of a marked circle. A choice in the group SHALL select the basemap and close the group. A press on the circle SHALL NOT open the group; a long press SHALL NOT select a basemap.

#### Scenario: Group on hover

- **WHEN** the pointer comes over the satellite circle
- **THEN** to the left of the circle there are Google Satellite, ESRI Satellite, Bing Satellite, Yandex Satellite and Sentinel-2 cloudless, Google Satellite has the outline; the group goes away with the pointer

#### Scenario: Choice in the group

- **WHEN** the user opens the group of the map circle and selects «Yandex map»
- **THEN** the basemap is Yandex map, the address has `l=Y`, the group is closed, the circle has the name and the image of Yandex map

#### Scenario: Long press opens the group

- **WHEN** a finger presses the satellite circle for 500 ms
- **THEN** the group of the circle opens, and the basemap does not change

## REMOVED Requirements

### Requirement: The basemap of each circle in its section

**Reason**: the circle shows its basemap itself (design circle-face-and-group), so the ring in the list repeats it.

**Migration**: none: the circle is next to the open list.
