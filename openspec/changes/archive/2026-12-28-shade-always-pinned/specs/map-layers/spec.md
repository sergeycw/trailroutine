## ADDED Requirements

### Requirement: Button of Mountain shade

The column SHALL always have an icon button of «Mountain shade», directly under the heatmap button. A press SHALL turn the overlay on or off, and the button SHALL be marked while the overlay is on. «Mountain shade» SHALL NOT have a pin in `All layers`, and `Configure layers` SHALL NOT have a check box for it.

#### Scenario: Mountain shade button

- **WHEN** the user opens the app without layer settings and presses the button «Mountain shade» two times
- **THEN** the button is between the heatmap and «Satellite by date»; the first press turns the shade on and marks the button, the second press turns it off

#### Scenario: The button of Mountain shade always stays

- **WHEN** the layer settings of the browser have a pin of «Mountain shade» from before, or 2 other overlays are pinned
- **THEN** the column has one button «Mountain shade», its row in `All layers` has no pin, and the old pin does not count in the limit

## MODIFIED Requirements

### Requirement: Каталог слоёв

Приложение SHALL предлагать слои старого клиента с теми же кодами, группами и названиями (без учёта регистра), кроме удалённых (`W`, `Ng`, `Q`, `Z`), и SHALL добавлять оверлеи «Mountain shade» (`Sh`) и «Contour lines» (`Ct`), подложку «Tracestrack Topo» (`Tt`, первой в группе `Default layers`), подложки «Sentinel-2 cloudless» (`S2`) и «Satellite by date» (`Hls`) сразу после «ESRI Satellite». Каждый показанный слой SHALL иметь свою атрибуцию в подписи карты.

#### Scenario: Список слоёв

- **WHEN** пользователь открывает настройку списка слоёв
- **THEN** в ней 30 слоёв по группам старого клиента — 36 слоёв каталога без шести кнопок столбца, первые — «Tracestrack Topo», «OpenStreetMap», «ESRI Satellite»; слоёв Slazav, Wikimapia и сетки советских топокарт нет

#### Scenario: Атрибуция слоя

- **WHEN** включён оверлей «Waymarked Hiking Trails» поверх OpenStreetMap
- **THEN** в подписи карты есть атрибуция обоих слоёв

#### Scenario: Атрибуция Tracestrack

- **WHEN** включена подложка «Tracestrack Topo»
- **THEN** в подписи карты — подпись из условий Tracestrack «Data: © OpenStreetMap contributors, SRTM, GEBCO, SONNY's LiDAR DTM, NASADEM, ESA WorldCover; Maps © Tracestrack», где «Maps © Tracestrack» — ссылка на `https://www.tracestrack.com/`, а «© OpenStreetMap contributors» — на `https://www.openstreetmap.org/copyright`

### Requirement: Переключатели оверлеев справа

Под кругами подложек приложение SHALL показывать круглую кнопку тепловой карты Strava, даже если «Strava heatmap (all)» снят в сохранённых настройках. Нажатие SHALL включать хитмэп Strava вида, отмеченного в `All layers`, или выключать включённый; кнопка с включённым хитмэпом SHALL быть отмечена. Название хитмэпа, который включит или выключит нажатие, — подсказкой и в `aria-label`.

#### Scenario: Оверлей кнопкой

- **WHEN** пользователь нажимает переключатель «Strava heatmap (all)»
- **THEN** тепловая карта Strava включена, переключатель отмечен; второе нажатие её выключает

#### Scenario: Кнопка хитмэпа при снятом в настройках

- **WHEN** в сохранённых настройках «Strava heatmap (all)» снят (так у пользователей старого клиента)
- **THEN** кнопка хитмэпа «Strava heatmap (all)» в столбце на месте

### Requirement: Pinned overlays

These overlays SHALL have a pin in their row of `All layers`: Contour lines, Google Hybrid, Waymarked Hiking Trails,
Waymarked Cycling Trails and OpenStreetMap GPS traces. Mountain shade, heatmaps, overlays of one country and custom
overlays SHALL NOT have a pin.

#### Scenario: Overlays without a pin

- **WHEN** the user opens `All layers` with a custom overlay and finds «Norway topo» with the search
- **THEN** the heatmap, «Mountain shade», the custom overlay and «Norway topo» have no pin

### Requirement: Buttons of the pinned overlays

A pinned overlay SHALL be an icon button in the column, after the button of Mountain shade and before dated imagery, in
the order of `All layers`. A press of the button SHALL turn the overlay on or off. A pin SHALL NOT turn the overlay on, and the
removal of a pin SHALL NOT turn it off.

#### Scenario: Pin an overlay

- **WHEN** the user presses the pin of «Contour lines» in `All layers`, closes the list and presses the new button
- **THEN** the button is between «Mountain shade» and «Satellite by date»; the overlay is not on the map before the press of
  the button and is on the map after it; one more press removes the overlay

#### Scenario: Unpin an overlay on the map

- **WHEN** «Contour lines» is pinned and on the map, and the user presses its pin
- **THEN** the button goes away, and the overlay stays on the map

### Requirement: Overlay pin limit

There SHALL be at most 2 pinned overlays; there is no minimum. At the limit the pin SHALL NOT act, and SHALL tell the
reason «2 pins at most» in its label and, on a press, in a toast.

#### Scenario: Overlay pin limit

- **WHEN** the user pins «Contour lines» and «Waymarked Cycling Trails», presses the pin of «Waymarked Hiking Trails», pins a
  basemap and then removes both pins
- **THEN** «Waymarked Hiking Trails» does not get a button and the toast says «2 pins at most»; the basemap gets a
  circle; after the removal the column has no overlay buttons but the heatmap and Mountain shade
