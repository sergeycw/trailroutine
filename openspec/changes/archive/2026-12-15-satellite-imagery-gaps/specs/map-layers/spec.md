## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Выбор переживает перезагрузку

Приложение SHALL сохранять последний выбор слоёв и настройки списка в `localStorage` под своими ключами, не трогая `leafletLayersSettings` старого клиента, и SHALL применять сохранённый выбор при открытии без годного `l=`.

#### Scenario: Перезагрузка без l=

- **WHEN** пользователь включил подложку «Google Satellite» и оверлей «Relief shading», затем открыл `/` без параметров
- **THEN** включены Google Satellite и Relief shading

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
