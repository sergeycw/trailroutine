# map-layers Specification

## Purpose
Слои карты нового приложения: какие растровые слои доступны, как пользователь выбирает подложку и оверлеи, настраивает список, добавляет свои слои по URL, и как выбор переживает перезагрузку и передаётся ссылкой.

## Requirements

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

### Requirement: Подложка и оверлеи

На карте SHALL быть ровно одна подложка и любое число оверлеев. Оверлеи SHALL накладываться в порядке старого клиента независимо от порядка включения: непрозрачные карты ниже отмывки рельефа, линейные слои (маршруты, треки, тепловые карты) выше.

#### Scenario: Сменить подложку

- **WHEN** пользователь выбирает подложку «Google Satellite» вместо «OpenStreetMap»
- **THEN** карта показывает тайлы Google Satellite, тайлы OpenStreetMap больше не запрашиваются

#### Scenario: Порядок оверлеев

- **WHEN** пользователь включает сначала «Strava heatmap (all)», потом «Norway topo»
- **THEN** «Norway topo» лежит под тепловой картой Strava

### Requirement: Подложка по умолчанию

Без годного `l=` в адресе и без сохранённого выбора приложение SHALL показывать подложку OpenFreeMap Outdoor без оверлеев. `l=` и сохранённый выбор SHALL быть важнее умолчания, в том числе `l=O` старых ссылок и Tracestrack Topo, сохранённая до смены умолчания.

#### Scenario: Первый заход без настроек

- **WHEN** приложение открыто впервые без параметров в адресе
- **THEN** включена подложка OpenFreeMap Outdoor, оверлеев нет, в адресе `l=Of`, тайлы Tracestrack Topo не запрашиваются

#### Scenario: Старая ссылка с OpenStreetMap

- **WHEN** приложение открыто по адресу с `l=O`
- **THEN** включена подложка OpenStreetMap, тайлы OpenFreeMap и Tracestrack не запрашиваются

#### Scenario: Сохранённый выбор OpenStreetMap

- **WHEN** пользователь выбрал подложку OpenStreetMap, затем открыл `/` без параметров
- **THEN** включена подложка OpenStreetMap

#### Scenario: Tracestrack до смены умолчания

- **WHEN** у пользователя сохранён выбор Tracestrack Topo с прежних заходов, и он открывает `/` без параметров
- **THEN** включена подложка Tracestrack Topo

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

### Requirement: Выбор переживает перезагрузку

Приложение SHALL сохранять последний выбор слоёв и настройки списка в `localStorage` под своими ключами, не трогая `leafletLayersSettings` старого клиента, и SHALL применять сохранённый выбор при открытии без годного `l=`.

#### Scenario: Перезагрузка без l=

- **WHEN** пользователь включил подложку «Google Satellite» и оверлей «Contour lines», затем открыл `/` без параметров
- **THEN** включены Google Satellite и Contour lines

### Requirement: Настройки старого клиента

Если своих настроек ещё нет, приложение SHALL читать `leafletLayersSettings` старого клиента: видимость слоёв в списке и свои слои. Записи удалённых слоёв SHALL пропускаться.

#### Scenario: Сохранённые настройки со старыми кодами

- **WHEN** в `leafletLayersSettings` записаны настройки слоёв `T`, `F`, `Wp`, скрытый `Co` и свой слой
- **THEN** приложение загружается без ошибок, CyclOSM скрыт из списка, свой слой есть в списке, удалённых слоёв нет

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

### Requirement: Свои слои по URL

Пользователь SHALL мочь добавить, изменить и удалить свой растровый слой: название, шаблон адреса тайлов (`{z}`, `{x}`, `{y}`, `{s}`, `{r}`, `{-y}`), подложка или оверлей, над или под другими оверлеями, порядок TMS, максимальный зум. Свой слой SHALL кодироваться в `l=` так же, как в старом клиенте.

#### Scenario: Добавить свой слой

- **WHEN** пользователь добавляет оверлей с шаблоном `https://tiles.example.test/{z}/{x}/{y}.png`, сервер которого отдаёт CORS
- **THEN** слой появляется в переключателе включённым, его тайлы грузятся, `l=` содержит его код `-cs…`

#### Scenario: Неподдерживаемый шаблон

- **WHEN** шаблон содержит `{z_1}`, `{x_1024}` или `{y_1024}`
- **THEN** форма не сохраняет слой и объясняет, что эти переменные не поддерживаются

### Requirement: Проверка CORS своего слоя

При добавлении и изменении своего слоя приложение SHALL запрашивать один его тайл. Если сервер жив, но не отдаёт CORS, форма SHALL предлагать загрузку через CORS-прокси клона; с прокси слой SHALL работать и сохранять этот выбор в своём коде.

#### Scenario: Сервер без CORS

- **WHEN** пользователь добавляет слой, сервер которого отвечает без `Access-Control-Allow-Origin`
- **THEN** форма сообщает, что сервер не разрешает CORS, и предлагает «Use proxy»

#### Scenario: Слой через прокси

- **WHEN** пользователь включает «Use proxy» и сохраняет слой
- **THEN** тайлы слоя запрашиваются через CORS-прокси клона и показываются на карте

### Requirement: Слои через прокси

Слои Strava heatmap (`Sa`, `Sr`, `Sb`, `Sw`), Mountains by Aleksey Tsvetkov (`Mt`) и Tracestrack Topo (`Tt`) SHALL загружаться через CORS-прокси клона; остальные слои каталога SHALL загружаться напрямую с серверов провайдеров. Адреса тайлов Tracestrack в приложении SHALL NOT содержать ключ API.

#### Scenario: Слой Strava

- **WHEN** пользователь включает «Strava heatmap (all)»
- **THEN** тайлы запрашиваются у `nakarte-cors-proxy.nakarte-routing.workers.dev`, а не у `content-a.strava.com` напрямую

#### Scenario: Слой Tracestrack

- **WHEN** включена подложка «Tracestrack Topo»
- **THEN** тайлы запрашиваются у `nakarte-cors-proxy.nakarte-routing.workers.dev` по адресу `…/https/tile.tracestrack.com/topo_<язык>/…` без параметра `key`, а не у `tile.tracestrack.com` напрямую

### Requirement: Региональные слои

Региональные слои (Норвегия, Финляндия, Швеция, Великобритания, Словакия, Испания, Швейцария, Tsvetkov) SHALL запрашивать тайлы только внутри прямоугольника своего покрытия и только с зума, с которого слой показывался в старом клиенте.

#### Scenario: Региональный слой вне покрытия

- **WHEN** включён «Norway topo», а карта показывает Тбилиси
- **THEN** тайлы Norway topo не запрашиваются

#### Scenario: Слой с минимальным зумом

- **WHEN** включён «Great Britain topo» на зуме старого клиента 10
- **THEN** его тайлы не запрашиваются, в переключателе у слоя подпись «zoom ≥ 12»

### Requirement: Откат подложки при ошибке тайлов

При сбое подложки OpenFreeMap Outdoor или Tracestrack Topo приложение SHALL показать следующую подложку цепочки OpenFreeMap Outdoor → Tracestrack Topo → OpenStreetMap с прежними оверлеями и один тост `<подложка> is unavailable` с пояснением `Switched to <следующая>`. Сбой — не загрузилось описание её тайлов, отказ в доступе (`401`, `403`, `429`, `503`) или не загрузился её первый тайл (ответ, кроме `404`, или без ответа). Откат SHALL NOT менять выбор в `l=` и в сохранённом выборе.

#### Scenario: OpenFreeMap недоступен

- **WHEN** открыта подложка OpenFreeMap Outdoor, а описание её тайлов или её тайлы не загружаются
- **THEN** карта показывает Tracestrack Topo с прежними оверлеями, в адресе остаётся `l=Of`, виден тост `OpenFreeMap Outdoor is unavailable` с пояснением `Switched to Tracestrack Topo`, тоста `Map tiles failed to load` нет

#### Scenario: Описание тайлов пропало

- **WHEN** описание тайлов OpenFreeMap Outdoor отвечает `404`
- **THEN** карта показывает Tracestrack Topo, виден тост `OpenFreeMap Outdoor is unavailable`, в адресе остаётся `l=Of`

#### Scenario: Недоступны обе

- **WHEN** после отката с OpenFreeMap Outdoor прокси отвечает на тайлы Tracestrack Topo `503`
- **THEN** карта показывает OpenStreetMap, в адресе остаётся `l=Of`, виден тост `Tracestrack Topo is unavailable`

#### Scenario: Нет ключа или квоты

- **WHEN** открыта подложка Tracestrack Topo, а прокси отвечает на её тайлы `503` или `403`
- **THEN** карта показывает OpenStreetMap с прежними оверлеями, в адресе остаётся `l=Tt` с оверлеями, виден тост `Tracestrack Topo is unavailable`, тоста `Map tiles failed to load` нет

#### Scenario: Следующий заход после отката

- **WHEN** после отката пользователь перезагружает вкладку или открывает `/` без параметров
- **THEN** приложение снова запрашивает подложку, с которой начался откат

#### Scenario: Выбор после отката

- **WHEN** после отката пользователь сам выбирает подложку «Google Satellite» (или «OpenStreetMap», или открывает ссылку с `l=O`) и открывает `/` без параметров
- **THEN** включена выбранная подложка

#### Scenario: Тайла нет

- **WHEN** сервер отвечает `404` на часть тайлов OpenFreeMap Outdoor или Tracestrack Topo
- **THEN** подложка остаётся прежней, тоста нет

### Requirement: Разовый сбой подложки

Сбой тайлов подложки OpenFreeMap Outdoor или Tracestrack Topo, которая уже показала свои тайлы, SHALL давать откат, только если повторился не меньше трёх раз за минуту и длится не меньше 5 секунд. Пока у браузера нет сети, отката SHALL NOT быть.

#### Scenario: Сеть пропала на секунду

- **WHEN** подложка OpenFreeMap Outdoor уже показала тайлы, а потом разом не загрузились несколько её тайлов без ответа
- **THEN** подложка остаётся OpenFreeMap Outdoor, тоста отката нет

### Requirement: Круг во время отката

Пока на карте подложка отката, круг подложки, с которой начался откат, SHALL NOT быть отмечен, а его нажатие SHALL снова выбирать её. Откат SHALL NOT менять булавки.

#### Scenario: Круг во время отката

- **WHEN** после отката с OpenFreeMap Outdoor на Tracestrack Topo пользователь нажимает круг OpenFreeMap Outdoor
- **THEN** до нажатия ни один круг не отмечен; приложение снова пробует OpenFreeMap Outdoor, в адресе, в сохранённом выборе и в булавках Tracestrack Topo не появляется

### Requirement: Переключатели оверлеев справа

Под кругами подложек приложение SHALL показывать круглую кнопку тепловой карты Strava, даже если «Strava heatmap (all)» снят в сохранённых настройках. Нажатие SHALL включать хитмэп Strava вида, отмеченного в `All layers`, или выключать включённый; кнопка с включённым хитмэпом SHALL быть отмечена. Название хитмэпа, который включит или выключит нажатие, — подсказкой и в `aria-label`.

#### Scenario: Оверлей кнопкой

- **WHEN** пользователь нажимает переключатель «Strava heatmap (all)»
- **THEN** тепловая карта Strava включена, переключатель отмечен; второе нажатие её выключает

#### Scenario: Кнопка хитмэпа при снятом в настройках

- **WHEN** в сохранённых настройках «Strava heatmap (all)» снят (так у пользователей старого клиента)
- **THEN** кнопка хитмэпа «Strava heatmap (all)» в столбце на месте

### Requirement: Button of Mountain shade

The column SHALL always have an icon button of «Mountain shade», directly under the heatmap button. A press SHALL turn the overlay on or off, and the button SHALL be marked while the overlay is on. «Mountain shade» SHALL NOT have a pin in `All layers`, and `Configure layers` SHALL NOT have a check box for it.

#### Scenario: Mountain shade button

- **WHEN** the user opens the app without layer settings and presses the button «Mountain shade» two times
- **THEN** the button is between the heatmap and «Satellite by date»; the first press turns the shade on and marks the button, the second press turns it off

#### Scenario: The button of Mountain shade always stays

- **WHEN** the layer settings of the browser have a pin of «Mountain shade» from before, or 2 other overlays are pinned
- **THEN** the column has one button «Mountain shade», its row in `All layers` has no pin, and the old pin does not count in the limit

### Requirement: Быстрые слои уступают место кнопкам карты

В низком окне и над нижними панелями превью и переключатели оверлеев SHALL уступать место кнопкам карты: видны те, что влезают сверху по порядку, а `All layers`, Street View, зум и геолокация SHALL оставаться над панелями. На телефоне кнопок зума нет (capability `web-client`, «Buttons of a phone»).

#### Scenario: Панорама и профиль на окне 1280×800

- **WHEN** открыты профиль высот и панорама Street View
- **THEN** над панелями видны первые превью, `All layers`, Street View, зум и геолокация

### Requirement: Подложка Sentinel-2 cloudless

Подложка «Sentinel-2 cloudless» SHALL показывать годовую мозаику EOX Sentinel-2 cloudless, загружая тайлы напрямую с `tiles.maps.eox.at` без CORS-прокси, и SHALL выбираться кодом `S2` в `l=`. Подпись карты SHALL содержать текст из условий EOX с годом мозаики и ссылку на лицензию CC BY-NC-SA 4.0.

#### Scenario: Ссылка с Sentinel-2

- **WHEN** приложение открыто по адресу с `l=S2`
- **THEN** включена подложка «Sentinel-2 cloudless», её тайлы запрашиваются у `tiles.maps.eox.at`, тайлы Tracestrack Topo не запрашиваются, в адресе `l=S2`

#### Scenario: Атрибуция Sentinel-2

- **WHEN** включена подложка «Sentinel-2 cloudless»
- **THEN** в подписи карты — «EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data <год мозаики>), CC BY-NC-SA 4.0», где адрес — ссылка на себя, а «CC BY-NC-SA 4.0» — на `https://creativecommons.org/licenses/by-nc-sa/4.0/`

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

### Requirement: Снимки по датам

Подложка «Satellite by date» (`Hls` в `l=`) SHALL показывать снимки HLS из NASA GIBS (Sentinel-2 и Landsat вместе) за дату из параметра адреса `d=ГГГГ-ММ-ДД`; без даты слой SHALL не рисоваться. `d=` SHALL быть в адресе, только пока выбрана эта подложка, и SHALL не сохраняться между заходами. Подпись карты SHALL благодарить NASA GIBS и называть Copernicus Sentinel с годом даты и USGS. Ошибки тайлов этого слоя SHALL не давать тоста. Выше зума 12 тайлы SHALL растягиваться.

#### Scenario: Снимок за дату из ссылки

- **WHEN** приложение открыто по адресу с `l=Hls&d=2026-10-05`
- **THEN** карта запрашивает тайлы HLS Sentinel-2 и Landsat за 2026-10-05, в адресе остаётся `d=2026-10-05`, в подписи карты — NASA GIBS, «Contains modified Copernicus Sentinel data 2026» и USGS, а даты съёмки не запрашиваются, пока список не открыт

#### Scenario: Другая подложка

- **WHEN** при `l=Hls&d=2026-10-05` пользователь выбирает подложку OpenStreetMap
- **THEN** `d=` из адреса пропадает, кнопки даты нет

#### Scenario: Ошибка пустого тайла

- **WHEN** GIBS отвечает ошибкой на тайл снимков по датам
- **THEN** тоста об ошибке тайлов нет

#### Scenario: Снимок на крупном зуме

- **WHEN** приложение открыто по адресу с `l=Hls&d=2026-10-05` на зуме 15 (`m=15`)
- **THEN** карта запрашивает тайлы слоя зума 12 и не запрашивает более крупных

### Requirement: Дата снимка по умолчанию

Без даты в адресе приложение SHALL взять дату из дат за 90 дней, за которые в каталоге HLS NASA есть снимок над центром карты: самую свежую не моложе 3 дней с облачностью не больше 20 %, а если такой нет — наименее облачную из не моложе 3 дней. Если даты съёмки получить не удалось, кнопка даты SHALL сообщать об этом и давать повторить запрос.

#### Scenario: Дата по умолчанию

- **WHEN** приложение открыто 2026-10-12 по адресу с `l=Hls` без `d=`, а над центром карты есть съёмка 2026-10-10 (облачность 8 %), 2026-10-07 (97 %) и 2026-10-05 (2 %)
- **THEN** приложение запрашивает даты съёмки над центром карты, выбирает 2026-10-05 и пишет `d=2026-10-05` в адрес

#### Scenario: Даты недоступны

- **WHEN** выбрана подложка без `d=`, а сервис дат съёмки отвечает ошибкой
- **THEN** тайлы слоя не запрашиваются, кнопка даты сообщает «Dates unavailable», повтор запрашивает даты снова

#### Scenario: Съёмка без снимка HLS

- **WHEN** приложение открыто 2026-12-15 у Казбеги по адресу с `l=Hls` без `d=`, спутник снимал 2026-12-09 при облачности 4 %, но снимка HLS за этот день нет, а самый свежий ясный снимок HLS — за 2026-11-14
- **THEN** приложение выбирает 2026-11-14

### Requirement: Выбор даты снимка

Пока выбрана подложка «Satellite by date», на карте SHALL быть кнопка даты со списком дат за 90 дней, за которые в каталоге HLS NASA есть снимок над центром карты, — от свежей к старой, с облачностью и спутником, даты моложе 3 дней помечены как, возможно, ещё не готовые — и полем для любой другой даты.

#### Scenario: Выбор даты из списка

- **WHEN** пользователь открывает список дат и выбирает другую дату
- **THEN** в списке даты от свежей к старой с облачностью и спутником, дата моложе 3 дней помечена «may not be ready»; после выбора карта запрашивает тайлы за эту дату, в адресе — новая `d=`

#### Scenario: Другая дата

- **WHEN** пользователь вводит в поле «Other date» дату не из списка
- **THEN** карта запрашивает тайлы за эту дату, в адресе — новая `d=`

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

### Requirement: Язык подписей Tracestrack

Подложка «Tracestrack Topo» SHALL показывать подписи на языке браузера, если Tracestrack его поддерживает, а иначе — на английском. Язык SHALL быть частью адреса тайла.

#### Scenario: Браузер на русском

- **WHEN** язык браузера — `ru-RU`
- **THEN** тайлы Tracestrack запрашиваются по адресу `…/tile.tracestrack.com/topo_ru/…`

#### Scenario: Язык, которого нет у Tracestrack

- **WHEN** язык браузера — `ka-GE`
- **THEN** тайлы Tracestrack запрашиваются по адресу `…/tile.tracestrack.com/topo_en/…`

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

### Requirement: Контраст кнопок столбца

Круги подложек SHALL иметь тонкое тёмное кольцо и тень, чтобы отделяться и от светлой, и от тёмной карты.

#### Scenario: Контраст кругов и значков

- **WHEN** приложение открыто без настроек слоёв
- **THEN** у трёх кругов подложек тёмное кольцо и тень, значков меню у кругов и у кнопки хитмэпа нет

### Requirement: No imagery at the map center

While the basemap is «Satellite by date», the date button SHALL show «No imagery here» if the map center has no imagery for the chosen date. The app SHALL NOT change the date itself. If the check gets no answer, the button SHALL NOT show the notice.

#### Scenario: Map moved to a place without imagery

- **WHEN** the map has imagery for the chosen date, and the user moves the map to a place where the satellites did not pass on that date
- **THEN** the button shows the date and «No imagery here», the address keeps `d=`; the date list that the user opens is for the new place; back at the first place, the notice is gone

### Requirement: Name of a column button

When the pointer is over a button of the layer column or the keyboard focus is on it, the app SHALL show its name in a glass label to the left of it. The name of a circle is its basemap, the name of the heatmap button is the heatmap that a press turns on or off. The label SHALL NOT get clicks of the map.

#### Scenario: Name on hover

- **WHEN** the pointer comes over the heatmap button
- **THEN** the label «Strava heatmap (all)» shows to the left of the button, and it goes away with the pointer

### Requirement: Search in the layer list

`All layers` SHALL have a search field at the top. A query SHALL leave the layers whose name has each word of the query, in any case, with the layers hidden in `Configure layers`. The query SHALL be empty when the list opens again.

#### Scenario: Find a hidden layer

- **WHEN** the user types «norway» in the search of `All layers` without layer settings
- **THEN** the list has Norway topo, Norway roads and Norway paper map, and a check of Norway topo puts it on the map

#### Scenario: Nothing found

- **WHEN** the user types a word that no layer has
- **THEN** the list says `No layers found`, `Configure layers` and `Add custom layer` stay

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

### Requirement: Search in Configure layers

`Configure layers` SHALL have a search field with the same rules as the search of `All layers`. The query SHALL NOT change the check boxes of the hidden rows. The query SHALL be empty when the dialog opens again.

#### Scenario: Find a layer in the settings

- **WHEN** the user types `topo swe` in the search field, selects the check box of Sweden topo and presses «Save»
- **THEN** Sweden topo is in the list of `All layers`, and the other layers of the list stay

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

### Requirement: Quiet details of OpenFreeMap Outdoor

OpenFreeMap Outdoor SHALL show small objects only on the detailed zooms: peaks without a name, the parts of a town and the footways of a town from zoom 15 of the address. Outlines of parks SHALL NOT be on the map.

#### Scenario: Peak without a name

- **WHEN** a ridge has peaks without a name
- **THEN** they have no label at zoom 14 of the address, and at zoom 15 the label is the mark and the elevation

#### Scenario: Footways of a town

- **WHEN** a town has footways and steps, and a long trail goes from the town to the mountains
- **THEN** at zoom 14 of the address the map has the trail without the footways, and at zoom 15 it has them all

### Requirement: Terrain appears with the map

The quiet relief and the quiet contour lines of OpenFreeMap Outdoor SHALL appear together with the map tile under them, at the first load and when the map moves. A map tile that is ready SHALL wait for its terrain not longer than 3 seconds. A failure of the terrain data SHALL end the wait at once.

#### Scenario: Map and terrain appear together

- **WHEN** the map tiles of a place are loaded, and its relief is not
- **THEN** the place stays empty, and then the map, the relief and the contour lines appear together

#### Scenario: Slow terrain data

- **WHEN** the terrain data do not come in 3 seconds after the map tile
- **THEN** the map appears without them, and they appear when they come

### Requirement: Places on far zooms

The basemap OpenFreeMap Outdoor SHALL show huts and campsites from zoom 6 of the address, and shelters, drinking water and viewpoints from zoom 10.5, until its own icons start. Near places of one kind SHALL be one sign: the icon of the kind and the number of places. A click on a group SHALL zoom the map to the place where it opens, but not while a line is edited. Without the file of places, the map SHALL stay as it is, without a message.

#### Scenario: Near places are one sign

- **WHEN** the map shows a region with two huts side by side
- **THEN** there is one hut icon with the number 2, and there are no water and viewpoint icons

#### Scenario: More places when the map comes closer

- **WHEN** the user zooms in to a valley
- **THEN** the group becomes separate icons with names, and the drinking water shows

#### Scenario: Click on a group

- **WHEN** the user clicks the sign of a group
- **THEN** the map moves to it and zooms in until the group opens

#### Scenario: Click on a group while a line is drawn

- **WHEN** the user draws a line and clicks the sign of a group
- **THEN** the line gets a point there, and the zoom does not change

#### Scenario: Places not available

- **WHEN** the file of places does not load
- **THEN** the map shows the basemap without these icons, the basemap does not change, and there is no message

### Requirement: ESRI Satellite and Bing Satellite

The app SHALL have the basemaps ESRI Satellite (`E`) and Bing Satellite (`I`) in the group of the satellite circle, after Google Satellite. Where a provider has no detailed imagery, the map SHALL show the enlarged image of a smaller zoom, without a gap and without a message. If a server does not answer, the usual message SHALL show.

#### Scenario: Link with ESRI or Bing Satellite

- **WHEN** the user opens a link with `l=E/Ct` or `l=I/Ct`
- **THEN** the basemap is ESRI Satellite or Bing Satellite, «Contour lines» is on, and the address keeps the code

#### Scenario: Place without detailed imagery

- **WHEN** the map has the basemap ESRI Satellite or Bing Satellite at a zoom that the provider does not have for this place
- **THEN** the map shows the image of a smaller zoom, and there is no message about tiles

### Requirement: Main trails on far zooms

From zoom 9 of the address to the zoom where the basemap shows all trails, OpenFreeMap Outdoor SHALL show the main trails as solid lines in the color of the trails: the trails that are long on the screen, and the trails of marked hiking routes. The farther the zoom, the longer a trail SHALL be to show. Without the file of trails, the map SHALL stay without them and without a message.

#### Scenario: Only long trails from far

- **WHEN** the map shows a region with a long trail and a short one
- **THEN** there is only the long trail

#### Scenario: More trails when the map comes closer

- **WHEN** the user zooms in to a valley
- **THEN** the short trail also shows

#### Scenario: All trails near

- **WHEN** the zoom of the address is 15 or more
- **THEN** the map has all trails of the basemap tiles with their dashed line, and the lines of the file are not there

#### Scenario: Trails not available

- **WHEN** the file of trails does not load
- **THEN** the map shows the basemap without the main trails, the basemap does not change, and there is no message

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

There SHALL be at least 1 and at most 4 pinned basemaps. The pinned overlays have their own limit («Overlay pin limit»). At a limit the pin SHALL NOT act, and SHALL tell the reason «4 pins at most» or «1 pin at least» in its label and, on a press, in a toast. Dated imagery and custom basemaps SHALL NOT have a pin.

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

### Requirement: Overlay pins in the settings

By default, no overlay SHALL be pinned. The pins SHALL survive a reload of the page. A pinned overlay SHALL always be in
`All layers`, and `Configure layers` SHALL NOT have a check box for it.

#### Scenario: Overlay pins after a reload

- **WHEN** the user pins «Waymarked Hiking Trails», which is hidden in the list by default, and reloads the page
- **THEN** the button is in the column, the overlay is in `All layers`, and `Configure layers` has no check box for it

### Requirement: Overlay pin limit

There SHALL be at most 2 pinned overlays; there is no minimum. At the limit the pin SHALL NOT act, and SHALL tell the
reason «2 pins at most» in its label and, on a press, in a toast.

#### Scenario: Overlay pin limit

- **WHEN** the user pins «Contour lines» and «Waymarked Cycling Trails», presses the pin of «Waymarked Hiking Trails», pins a
  basemap and then removes both pins
- **THEN** «Waymarked Hiking Trails» does not get a button and the toast says «2 pins at most»; the basemap gets a
  circle; after the removal the column has no overlay buttons but the heatmap and Mountain shade
