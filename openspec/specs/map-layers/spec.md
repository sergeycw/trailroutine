# map-layers Specification

## Purpose
Слои карты нового приложения: какие растровые слои доступны, как пользователь выбирает подложку и оверлеи, настраивает список, добавляет свои слои по URL, и как выбор переживает перезагрузку и передаётся ссылкой.

## Requirements

### Requirement: Каталог слоёв

Приложение SHALL предлагать слои старого клиента с теми же кодами, названиями и группами, кроме удалённых (`Y`, `S`, `W`, `Ng`, `Q`, `Z`, `E`, `I`), и SHALL добавлять оверлеи «Relief shading» (`Hs`) и «Contour lines» (`Ct`), подложку «Tracestrack Topo» (`Tt`, первой в группе `Default layers`), подложки «Sentinel-2 cloudless» (`S2`) и «Satellite by date» (`Hls`) сразу после «OpenStreetMap». Каждый показанный слой SHALL иметь свою атрибуцию в подписи карты.

#### Scenario: Список слоёв

- **WHEN** пользователь открывает настройку списка слоёв
- **THEN** в ней 27 слоёв по группам старого клиента — 32 слоя каталога без пяти кнопок столбца, первые — «Tracestrack Topo», «OpenStreetMap», «Sentinel-2 cloudless»; слоёв Яндекса, Slazav, Wikimapia, ESRI Satellite, Bing Satellite и сетки советских топокарт нет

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

- **WHEN** приложение открыто по адресу с `l=F` или `l=Y`
- **THEN** карта открывается без ошибок со слоем по умолчанию

#### Scenario: Ссылка со своим слоем

- **WHEN** приложение открыто по адресу с `l=O/-cs<код>`, где код — свой оверлей старого клиента
- **THEN** свой слой добавлен в список и включён поверх OpenStreetMap

### Requirement: Выбор переживает перезагрузку

Приложение SHALL сохранять последний выбор слоёв и настройки списка в `localStorage` под своими ключами, не трогая `leafletLayersSettings` старого клиента, и SHALL применять сохранённый выбор при открытии без годного `l=`.

#### Scenario: Перезагрузка без l=

- **WHEN** пользователь включил подложку «Google Satellite» и оверлей «Relief shading», затем открыл `/` без параметров
- **THEN** включены Google Satellite и Relief shading

### Requirement: Настройки старого клиента

Если своих настроек ещё нет, приложение SHALL читать `leafletLayersSettings` старого клиента: видимость слоёв в списке и свои слои. Записи удалённых слоёв SHALL пропускаться.

#### Scenario: Сохранённые настройки со старыми кодами

- **WHEN** в `leafletLayersSettings` записаны настройки слоёв `T`, `F`, `Wp`, скрытый `Co` и свой слой
- **THEN** приложение загружается без ошибок, CyclOSM скрыт из списка, свой слой есть в списке, удалённых слоёв нет

### Requirement: Настройка списка слоёв

Пользователь SHALL мочь скрыть или показать любой слой каталога в переключателе и вернуть список по умолчанию кнопкой «Reset». Кнопок столбца — первых слоёв групп и снимков по датам — в настройке SHALL NOT быть: они в столбце всегда. Слои групп SHALL быть в списке по умолчанию: галочка — их место в меню. Снятая галочка такого слоя без умолчания каталога в настройках, записанных раньше, — прежнее умолчание и SHALL NOT скрывать его.

#### Scenario: Скрыть слой из списка

- **WHEN** пользователь снимает «CyclOSM» в настройке списка и нажимает «Ok»
- **THEN** CyclOSM пропадает из меню топокарты и остаётся скрытым после перезагрузки

#### Scenario: Кнопок столбца в настройке нет

- **WHEN** пользователь открывает Configure layers без настроек
- **THEN** в нём нет OpenFreeMap Outdoor, Google Map, Google Satellite, «Strava heatmap (all)» и «Satellite by date»; Tracestrack Topo, OpenTopoMap и «Strava heatmap (run)» отмечены

#### Scenario: Слои меню отмечены по умолчанию

- **WHEN** настроек слоёв нет
- **THEN** OpenTopoMap и «Strava heatmap (run)» в списке, хотя в каталоге они не по умолчанию; Norway topo — нет

#### Scenario: Старые настройки галочек

- **WHEN** сохранённые настройки прежнего формата (или старого клиента) снимают OpenTopoMap, «Strava heatmap (run)» и CyclOSM
- **THEN** OpenTopoMap и «Strava heatmap (run)» в списке, CyclOSM скрыт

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

- **WHEN** включён «Great Britain Topo» на зуме старого клиента 10
- **THEN** его тайлы не запрашиваются, в переключателе у слоя подпись «zoom ≥ 12»

### Requirement: Отмывка рельефа

Оверлей «Relief shading» SHALL рисовать тени рельефа поверх любой подложки по данным AWS Terrain Tiles и SHALL показывать атрибуцию источников этих данных со ссылкой на их полный список.

#### Scenario: Включить отмывку

- **WHEN** пользователь включает «Relief shading» поверх OpenStreetMap
- **THEN** на карте появляются тени рельефа, в подписи карты — ссылка на атрибуцию Terrain Tiles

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

Пока на карте подложка отката, круг группы подложки, с которой начался откат, SHALL выбирать её, а не подложку отката.

#### Scenario: Круг во время отката

- **WHEN** после отката с OpenFreeMap Outdoor на Tracestrack Topo пользователь нажимает круг топокарты
- **THEN** приложение снова пробует OpenFreeMap Outdoor, в адресе, в сохранённом выборе и в памяти круга Tracestrack Topo не появляется

### Requirement: Превью подложек справа

Справа сверху над кнопками карты приложение SHALL показывать три круга по типу подложек — топокарта, обычная карта, спутник — с картинками OpenFreeMap Outdoor, Google Map и Google Satellite, даже если подложка скрыта в Configure layers. Круг SHALL быть отмечен, когда выбрана подложка его группы; при подложке вне групп не отмечен ни один. Превью SHALL NOT запрашивать тайлы: картинки — из сборки. Название подложки, которую выберет нажатие, — подсказкой и в `aria-label`.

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

### Requirement: Переключатели оверлеев справа

Под кругами подложек приложение SHALL показывать круглую кнопку тепловой карты Strava, даже если «Strava heatmap (all)» снят в сохранённых настройках; кнопки отмывки в столбце нет. Нажатие SHALL включать хитмэп Strava, выбранный последним, или выключать включённый; кнопка с включённым хитмэпом SHALL быть отмечена. Название хитмэпа, который включит или выключит нажатие, — подсказкой и в `aria-label`.

#### Scenario: Оверлей кнопкой

- **WHEN** пользователь нажимает переключатель «Strava heatmap (all)»
- **THEN** тепловая карта Strava включена, переключатель отмечен; второе нажатие её выключает

#### Scenario: Отмывки в столбце нет

- **WHEN** приложение открыто без настроек слоёв
- **THEN** кнопки «Relief shading» в столбце нет, отмывка включается в `All layers`

#### Scenario: Кнопка хитмэпа при снятом в настройках

- **WHEN** в сохранённых настройках «Strava heatmap (all)» снят (так у пользователей старого клиента)
- **THEN** кнопка хитмэпа «Strava heatmap (all)» в столбце на месте

### Requirement: Быстрые слои уступают место кнопкам карты

В низком окне и над нижними панелями превью и переключатели оверлеев SHALL уступать место кнопкам карты: видны те, что влезают сверху по порядку, а `All layers`, Street View, зум и геолокация SHALL оставаться над панелями.

#### Scenario: Панорама и профиль на окне 1280×800

- **WHEN** открыты профиль высот и панорама Street View
- **THEN** над панелями видны первые превью, `All layers`, Street View, зум и геолокация

### Requirement: Полный список слоёв

Под кнопками столбца SHALL быть кнопка `All layers`: она открывает свои подложки радиокнопками, сразу видными, оверлеи списка флажками в секциях без сворачивания и кнопки `Configure layers` и `Add custom layer`. Подложек каталога, снимков по датам и хитмэпов Strava в панели SHALL NOT быть: их выбирают круги столбца, кнопка хитмэпа, их меню и кнопка снимков по датам. Панель SHALL быть не выше окна: что не влезает, прокручивается.

#### Scenario: Полный список

- **WHEN** пользователь без своих слоёв нажимает `All layers` без включённых оверлеев
- **THEN** открывается список без подложек (Google Satellite в нём нет), оверлеи видны сразу под заголовком `Overlays`, среди них Relief shading, внизу — `Configure layers` и `Add custom layer`

#### Scenario: Хитмэпов в списке нет

- **WHEN** приложение открыто по адресу с `l=Tt/Sa`, и пользователь открывает `All layers`
- **THEN** хитмэпов Strava в панели нет, кнопка хитмэпа в столбце отмечена

#### Scenario: Своя подложка в списке

- **WHEN** пользователь добавил свою подложку «My winter map» и выбрал Google Satellite кругом спутника
- **THEN** в `All layers` есть радиокнопка «My winter map» без отметки; нажатие на неё выбирает свою подложку

### Requirement: Подложка Sentinel-2 cloudless

Подложка «Sentinel-2 cloudless» SHALL показывать годовую мозаику EOX Sentinel-2 cloudless, загружая тайлы напрямую с `tiles.maps.eox.at` без CORS-прокси, и SHALL выбираться кодом `S2` в `l=`. Подпись карты SHALL содержать текст из условий EOX с годом мозаики и ссылку на лицензию CC BY-NC-SA 4.0.

#### Scenario: Ссылка с Sentinel-2

- **WHEN** приложение открыто по адресу с `l=S2`
- **THEN** включена подложка «Sentinel-2 cloudless», её тайлы запрашиваются у `tiles.maps.eox.at`, тайлы Tracestrack Topo не запрашиваются, в адресе `l=S2`

#### Scenario: Атрибуция Sentinel-2

- **WHEN** включена подложка «Sentinel-2 cloudless»
- **THEN** в подписи карты — «EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data <год мозаики>), CC BY-NC-SA 4.0», где адрес — ссылка на себя, а «CC BY-NC-SA 4.0» — на `https://creativecommons.org/licenses/by-nc-sa/4.0/`

### Requirement: Горизонтали

Оверлей «Contour lines» (`Ct` в `l=`) SHALL рисовать горизонтали, построенные в браузере по тем же данным AWS Terrain Tiles, что и «Relief shading», с шагом, который мельчает с зумом; основные горизонтали SHALL быть толще и подписаны высотой в метрах. Слой SHALL лежать над отмывкой рельефа и показывать атрибуцию Terrain Tiles. На зуме ниже 11 (`m=` адреса) горизонтали SHALL не строиться, а данные рельефа ради них SHALL не запрашиваться.

#### Scenario: Горизонтали из рельефа

- **WHEN** приложение открыто по адресу с `l=O/Ct` на зуме 14 (`m=14`) над склоном
- **THEN** на карте горизонтали через 20 м, каждая пятая — основная, с подписью высоты; рельеф запрошен у AWS Terrain Tiles, в подписи карты — ссылка на атрибуцию Terrain Tiles

#### Scenario: Горизонтали над отмывкой

- **WHEN** включены «Contour lines» и «Relief shading»
- **THEN** горизонтали лежат над отмывкой и под тепловой картой Strava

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

Под кнопками с меню — тремя кругами подложек и кнопкой хитмэпа — приложение SHALL показывать круглую кнопку «Satellite by date», отмеченную, пока выбрана эта подложка. Нажатие SHALL выбирать «Satellite by date», повторное — возвращать подложку, выбранную до неё, а если её нет — подложку по умолчанию. Название — подсказкой и в `aria-label`.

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

Подложка «OpenFreeMap Outdoor» (`Of` в `l=`) SHALL рисовать свой туристический векторный стиль по тайлам OpenFreeMap, запрашивая описание тайлов и тайлы напрямую у `tiles.openfreemap.org`, без шрифтов и значков с других адресов. Тропы и грунтовки SHALL отличаться от дорог, вершины и перевалы SHALL подписываться высотой в метрах. Подпись карты SHALL называть OpenFreeMap, OpenMapTiles и OpenStreetMap. С зума 14 SHALL быть значки хижин, приютов, кемпингов, воды и смотровых.

#### Scenario: Ссылка с OpenFreeMap Outdoor

- **WHEN** приложение открыто по адресу с `l=Of`
- **THEN** включена подложка «OpenFreeMap Outdoor», описание тайлов и тайлы запрошены у `tiles.openfreemap.org`, других внешних запросов ради подложки нет, тайлы Tracestrack Topo не запрашиваются, в адресе `l=Of`

#### Scenario: Атрибуция OpenFreeMap

- **WHEN** включена подложка «OpenFreeMap Outdoor»
- **THEN** в подписи карты — «OpenFreeMap © OpenMapTiles Data from OpenStreetMap» со ссылками на `https://openfreemap.org`, `https://www.openmaptiles.org/` и `https://www.openstreetmap.org/copyright`

#### Scenario: Вершина с высотой

- **WHEN** на карте с «OpenFreeMap Outdoor» видна вершина Казбек
- **THEN** под её названием — высота «5054 m»

#### Scenario: Значки мест для похода

- **WHEN** на подложке `Of` с зума 14 видны горная хижина, приют, кемпинг, питьевая вода и смотровая площадка из тайлов OpenFreeMap
- **THEN** у каждой свой значок, нарисованный приложением (без спрайта и запросов значков), а гостиницы, гостевые дома и магазины значков не получают

### Requirement: Подписи OpenFreeMap Outdoor

Подписи подложки «OpenFreeMap Outdoor» SHALL показывать местное название, а под ним — название на языке браузера или, если его нет, латиницей; совпадающая вторая строка SHALL не показываться. Подписи SHALL строиться так на любом зуме.

#### Scenario: Браузер на русском в Грузии

- **WHEN** язык браузера — `ru-RU`, на карте Степанцминда, у которой есть название по-русски
- **THEN** подпись — «სტეფანწმინდა» и под ней «Степанцминда»

#### Scenario: Нет перевода на язык браузера

- **WHEN** у места «სტეფანწმინდა» нет названия на языке браузера, а латиницей оно «Stepantsminda»
- **THEN** подпись — «სტეფანწმინდა» и под ней «Stepantsminda»

#### Scenario: Название уже на языке браузера

- **WHEN** язык браузера — `ru-RU`, а местное название — «Верхний Ларс» и по-русски так же, или язык браузера — `ka-GE`, а название грузинское
- **THEN** подпись — одна строка с местным названием

#### Scenario: Подписи на крупном зуме

- **WHEN** приложение открыто с `l=Of` на зуме 15 (`m=15`) в Тбилиси
- **THEN** названия улиц и районов подписаны в две строки, как на мелком зуме

### Requirement: Relief inside OpenFreeMap Outdoor

When «Relief shading» is on and no other overlay is between it and the basemap OpenFreeMap Outdoor, the shadows SHALL be drawn inside the basemap style: above the land cover, under the water, the roads, the trails, the icons and the labels. «Relief shading» SHALL still turn the shadows on and off. With another overlay between them, the shadows SHALL stay above that overlay.

#### Scenario: Relief under the roads of the basemap

- **WHEN** the map has the basemap OpenFreeMap Outdoor and «Relief shading»
- **THEN** the shadows are above the forest and under the water, the trails and the place labels of the basemap; without «Relief shading» there are no shadows

#### Scenario: Relief above an overlay

- **WHEN** the map has the basemap OpenFreeMap Outdoor, an opaque map overlay and «Relief shading»
- **THEN** the shadows are above the overlay

### Requirement: Меню слоёв столбца

У левого нижнего края каждого круга подложки и кнопки хитмэпа приложение SHALL показывать значок меню; нажатие SHALL открывать слева меню с названиями слоёв группы, слой на карте SHALL быть отмечен. Выбор пункта SHALL ставить слой на карту вместо прежнего слоя группы и закрывать меню. Слой, который пользователь сам снял в Configure layers, SHALL NOT быть в меню, кроме первого слоя группы и слоя на карте. Своих слоёв в меню нет.

#### Scenario: Меню без настроек

- **WHEN** приложение открыто без настроек слоёв, и пользователь по очереди открывает меню трёх кругов и кнопки хитмэпа
- **THEN** в меню топокарты — OpenFreeMap Outdoor, Tracestrack Topo, OpenTopoMap, OSM Outdoors, OpenCycleMap, CyclOSM, отмечена OpenFreeMap Outdoor; в меню обычной карты — Google Map, OpenStreetMap, Google Terrain; в меню спутника — Google Satellite, Sentinel-2 cloudless; в меню хитмэпа — Strava heatmap (all), (run), (ride), (winter), ни один не отмечен

#### Scenario: Подложка из меню

- **WHEN** пользователь в меню спутника выбирает «Sentinel-2 cloudless»
- **THEN** подложка — Sentinel-2 cloudless, в адресе `l=S2`, меню закрыто, отмечен круг спутника

#### Scenario: Хитмэп из меню

- **WHEN** включён «Strava heatmap (all)», и пользователь в меню хитмэпа выбирает «Strava heatmap (ride)»
- **THEN** из хитмэпов включён только «Strava heatmap (ride)», в адресе `l=Tt/Sb`, кнопка отмечена

#### Scenario: Скрытая подложка не в меню

- **WHEN** пользователь снял «OpenTopoMap» в Configure layers
- **THEN** в меню топокарты её нет, остальные пункты на месте

#### Scenario: Слой из меню после перезагрузки

- **WHEN** пользователь выбирает «OpenTopoMap» в меню топокарты, снимает её в Configure layers, перезагружает вкладку и выбирает «Google Satellite»
- **THEN** OpenTopoMap после перезагрузки на карте, а после выбора спутника её нет в меню топокарты

### Requirement: Круг помнит выбор типа

Нажатие на круг подложки или на кнопку хитмэпа SHALL включать слой группы, выбранный последним — в меню или по ссылке, — а без такого или если его нет в меню — первый слой группы. Нажатие на отмеченный круг SHALL NOT менять подложку. Память SHALL переживать перезагрузку; откат Tracestrack на OpenStreetMap SHALL NOT её менять.

#### Scenario: Круг возвращает выбор

- **WHEN** пользователь в меню спутника выбирает «Sentinel-2 cloudless», нажимает круг топокарты, затем круг спутника
- **THEN** подложка — Sentinel-2 cloudless

#### Scenario: Кнопка хитмэпа помнит выбор

- **WHEN** пользователь в меню хитмэпа выбирает «Strava heatmap (run)» и дважды нажимает кнопку хитмэпа
- **THEN** включён «Strava heatmap (run)», название кнопки — «Strava heatmap (run)»

#### Scenario: Память после перезагрузки

- **WHEN** пользователь в меню спутника выбирает «Sentinel-2 cloudless», нажимает круг топокарты, перезагружает вкладку и нажимает круг спутника
- **THEN** подложка — Sentinel-2 cloudless

#### Scenario: Отмеченный круг не меняет подложку

- **WHEN** сохранённый выбор — OpenTopoMap, памяти групп нет, и пользователь нажимает круг топокарты
- **THEN** подложка остаётся OpenTopoMap

#### Scenario: Откат не меняет память

- **WHEN** подложка Tracestrack Topo откатилась на OpenStreetMap, пользователь выбирает «Google Satellite» и нажимает круг обычной карты
- **THEN** до выбора отмечен круг обычной карты с названием «OpenStreetMap», после нажатия подложка — Google Map

### Requirement: Контраст кнопок столбца

Круги подложек SHALL иметь тонкое тёмное кольцо и тень, чтобы отделяться и от светлой, и от тёмной карты. Значок меню у кругов и у кнопки хитмэпа SHALL быть тёмно-серым с белой стрелкой и белой обводкой и лежать поверх круга: обводка разрывает кольцо круга, двух пересекающихся колец нет.

#### Scenario: Контраст кругов и значков

- **WHEN** приложение открыто без настроек слоёв
- **THEN** у трёх кругов подложек тёмное кольцо и тень, у четырёх значков меню тёмный фон, белая стрелка и белая обводка

### Requirement: Секции оверлеев без сворачивания

Оверлеи полного списка SHALL стоять в секциях: `Overlays` — оверлеи групп каталога, где есть слой по умолчанию; у каждой группы без слоёв по умолчанию (редкой: `Topo maps`, `Norway`, `Custom layers`) — своя. Секции SHALL NOT сворачиваться: заголовок секции — подпись, а не кнопка, все строки видны сразу.

#### Scenario: Оверлеи без сворачивания

- **WHEN** в списке слоёв есть «Norway topo» и «Great Britain Topo», включён «Relief shading», и пользователь открывает `All layers`
- **THEN** под заголовками `Overlays`, `Topo maps` и `Norway` сразу видны их оверлеи, «Relief shading» отмечен, кнопок сворачивания нет

### Requirement: Removed satellite basemaps

A link or a saved selection with the removed basemaps ESRI Satellite (`E`) or Bing Satellite (`I`) SHALL open Google Satellite. The other layers of the link or of the selection SHALL stay.

#### Scenario: Link with a removed satellite

- **WHEN** the user opens a link with `l=E/Hs` or `l=I/Hs`
- **THEN** the basemap is Google Satellite, «Relief shading» is on, and the address has `l=L/Hs`

#### Scenario: Saved removed satellite

- **WHEN** the saved selection has the basemap ESRI Satellite or Bing Satellite, and the user opens `/` without parameters
- **THEN** the basemap is Google Satellite

### Requirement: No imagery at the map center

While the basemap is «Satellite by date», the date button SHALL show «No imagery here» if the map center has no imagery for the chosen date. The app SHALL NOT change the date itself. If the check gets no answer, the button SHALL NOT show the notice.

#### Scenario: Map moved to a place without imagery

- **WHEN** the map has imagery for the chosen date, and the user moves the map to a place where the satellites did not pass on that date
- **THEN** the button shows the date and «No imagery here», the address keeps `d=`; the date list that the user opens is for the new place; back at the first place, the notice is gone
