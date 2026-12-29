# web-client Specification

## Purpose
Приложение клона nakarte на React и MapLibre, которое заменило старый клиент на основном адресе: где оно открывается, что отвечает старый адрес `/next/`, откуда приложение берёт адреса сервисов и как интерфейс лежит поверх карты.

## Requirements

### Requirement: Полноэкранная карта

Приложение SHALL занимать картой всё окно браузера без прокрутки страницы и SHALL показывать подложку по умолчанию (OpenFreeMap Outdoor, capability `map-layers`) с её атрибуцией, если в адресе и в сохранённом выборе нет другого слоя. Без годного `m=`, без треков в адресе и без запомненного положения (требование «Последнее положение при заходе») начальный вид SHALL показывать город Боровичи (Новгородская область, Россия): центр 58.38901, 33.90683, `m=13`.

#### Scenario: Первый заход

- **WHEN** пользователь без запомненного положения открывает `/` без параметров
- **THEN** карта заполняет окно, показана подложка OpenFreeMap Outdoor вокруг 58.38901, 33.90683 (Боровичи) и подпись «OpenFreeMap»

#### Scenario: Окно телефона

- **WHEN** приложение открыто в окне 390×844
- **THEN** карта заполняет окно, у страницы нет горизонтальной и вертикальной прокрутки

### Requirement: Интерфейс поверх карты

Панели и уведомления нового приложения SHALL лежать над картой и её контролами: клик по панели SHALL доставаться панели, а не карте. Стили интерфейса SHALL NOT ломать отрисовку карты и её контролов. Кнопки над картой SHALL быть иконками без подписи, по одной в круге или вместе в капсуле: название — подсказкой при наведении и в `aria-label`; числа (длина, подъём, число треков) — данные, а не подпись, и остаются.

#### Scenario: Клик по панели

- **WHEN** пользователь кликает в любую точку плавающей панели
- **THEN** событие получает панель, карта не сдвигается и не получает клик

#### Scenario: Контролы карты

- **WHEN** карта отрисована вместе с интерфейсом
- **THEN** холст карты совпадает по размеру с окном, кнопки зума и атрибуция карты видны и кликабельны там, где их не закрывает панель

#### Scenario: Кнопка без подписи

- **WHEN** пользователь наводит указатель на кнопку линейки
- **THEN** на кнопке только иконка, подсказка и `aria-label` — `Measure distance`

### Requirement: Тост при ошибке тайлов

Если тайлы включённого слоя не загружаются, новое приложение SHALL показывать один тост `Map tiles failed to load` с названием слоя. Тост SHALL появляться сразу, если у слоя ещё нет загруженных тайлов или сервис отказывает (`401`, `403`, `429`, `503`); у слоя с тайлами — только при повторных сбоях (3 за 60 с, растянутые хотя бы на 5 с). Без сети и на `404` тоста SHALL NOT быть. Ошибка подложки OpenFreeMap Outdoor или Tracestrack Topo SHALL давать откат (capability `map-layers`).

#### Scenario: Сервер тайлов недоступен

- **WHEN** открыт адрес с `l=O`, а запросы тайлов OpenStreetMap завершаются ошибкой
- **THEN** появляется один тост `Map tiles failed to load` с названием OpenStreetMap, карта остаётся рабочей

#### Scenario: Разовый сбой показанного слоя

- **WHEN** слой OpenStreetMap уже показал тайлы, а тайлы нового зума разом отвечают `500`
- **THEN** тоста `Map tiles failed to load` нет

#### Scenario: Тайла нет в покрытии

- **WHEN** сервер оверлея отвечает `404` на часть тайлов
- **THEN** тост не появляется, остальные тайлы слоя показаны

#### Scenario: Ошибка подложки Tracestrack

- **WHEN** открыт адрес с `l=Tt`, а тайлы подложки Tracestrack Topo завершаются ошибкой `503`
- **THEN** тоста `Map tiles failed to load` нет, есть тост отката `Tracestrack Topo is unavailable`

#### Scenario: Ошибка подложки OpenFreeMap

- **WHEN** тайлы подложки OpenFreeMap Outdoor завершаются ошибкой `503`
- **THEN** тоста `Map tiles failed to load` нет, есть тост отката `OpenFreeMap Outdoor is unavailable`

### Requirement: Только светлая тема

Новое приложение SHALL показываться в светлой теме при любой теме системы.

#### Scenario: Тёмная тема системы

- **WHEN** у системы включена тёмная тема (`prefers-color-scheme: dark`)
- **THEN** панель и тост в светлой теме

### Requirement: Адреса сервисов клона

Приложение SHALL брать адреса сервисов из одного места конфигурации и ходить в Worker'ы клона: CORS-прокси, хранилище треков, сервис высот. Сборка клона SHALL использовать движок в браузере с тайлами BRouter из `/tiles/`, локальная сборка — серверный BRouter. Ни одна сборка SHALL NOT содержать адресов `*.nakarte.me`.

#### Scenario: Сборка клона

- **WHEN** приложение собрано для клона
- **THEN** движок прокладки — в браузере, тайлы BRouter — `/tiles/`, прокси, треки и высоты — `*.nakarte-routing.workers.dev`

#### Scenario: Локальная сборка

- **WHEN** приложение собрано или запущено без режима клона
- **THEN** движок прокладки — серверный BRouter, адреса прокси, треков и высот те же, что у клона

#### Scenario: Адрес автора

- **WHEN** в бандл приложения попал адрес `*.nakarte.me`
- **THEN** проверка бандла на PR и в деплое падает

### Requirement: Вид карты в адресе

Новое приложение SHALL открываться на виде из параметра `m=zoom/lat/lng` старых ссылок, где зум — в единицах старого клиента, и SHALL писать текущий вид в `m=` в том же формате после каждого движения карты, не меняя остальные параметры адреса. Неверный `m=` SHALL давать вид по умолчанию без ошибок. Пока открыта страница маршрута (capability `route-page`), вида в адресе нет; после возврата к карте он снова есть.

#### Scenario: Ссылка с видом

- **WHEN** приложение открыто по адресу `#m=13/42.68490/47.07008&l=O`
- **THEN** карта с центром 42.68490, 47.07008 показывает тайлы OpenStreetMap z13

#### Scenario: Неверный вид в ссылке

- **WHEN** приложение открыто по адресу с `m=99/49.44893/52.5547` или `m=11/49.44893/`
- **THEN** карта открывается на виде по умолчанию без ошибок

#### Scenario: Вид пишется в адрес

- **WHEN** пользователь сдвигает карту в приложении, открытом по адресу `#m=10/41/44&p=1`
- **THEN** `m=` в адресе меняется на новый центр и зум старого клиента, `p=1` остаётся в адресе

### Requirement: Серый фон под слоями

Под всеми слоями карты новое приложение SHALL показывать серый фон `#ddd`, как старый клиент: пока тайлы грузятся или после смены слоя, видно его, а не белую страницу. Смена подложки SHALL сразу убирать прежнюю подложку.

#### Scenario: Серый фон под слоями

- **WHEN** пользователь меняет подложку, а тайлы новой ещё не загрузились
- **THEN** прежней подложки на карте уже нет, вместо тайлов виден серый фон `#ddd`

### Requirement: Где я

Кнопка геолокации SHALL запрашивать положение у браузера, показывать на карте точку с кругом точности, переводить к ней карту и следовать за положением, пока пользователь не сдвинет карту; повторное нажатие возвращает к положению, следующее — выключает. Ошибка запроса SHALL давать тост: `Geolocation is blocked for this site. Please, enable in browser setting.`, `Failed to acquire position for unknown reason.` или `Geolocation error: <текст>`.

#### Scenario: Положение получено

- **WHEN** браузер разрешил геолокацию, и пользователь нажимает кнопку
- **THEN** на карте точка положения с кругом точности, карта переходит к ней

#### Scenario: Геолокация запрещена

- **WHEN** пользователь нажимает кнопку, а браузер отказал в доступе
- **THEN** появляется тост `Geolocation is blocked for this site. Please, enable in browser setting.`

### Requirement: Геолокация недоступна

Если в браузере нет геолокации или доступ к ней для сайта уже запрещён, кнопка геолокации SHALL быть неактивной с подсказкой `Location not available`. Нажатие на неактивную кнопку SHALL давать тост с причиной: подсказку при наведении на телефоне не увидеть.

#### Scenario: Доступ запрещён раньше

- **WHEN** доступ к геолокации для сайта уже запрещён, и пользователь открывает приложение
- **THEN** кнопка геолокации неактивна, при наведении — `Location not available`

#### Scenario: Нажатие на неактивную кнопку

- **WHEN** доступ к геолокации для сайта уже запрещён, и пользователь нажимает кнопку геолокации
- **THEN** появляется тост `Geolocation is blocked for this site. Please, enable in browser setting.`

### Requirement: Последнее положение при заходе

Новое приложение SHALL запоминать последнее полученное положение пользователя. При заходе без вида в адресе и без треков в адресе приложение SHALL открываться на запомненном положении с зумом по умолчанию и, если оно есть, коротко запрашивать текущее положение без подсказки разрешения. Отказ в доступе SHALL стирать запомненное положение.

#### Scenario: Заход с запомненным положением

- **WHEN** положение 41.69, 44.78 запомнено, и пользователь открывает приложение без параметров
- **THEN** карта открывается с центром 41.69, 44.78

#### Scenario: Заход по ссылке с видом

- **WHEN** положение запомнено, а адрес содержит `m=`
- **THEN** карта открывается на виде из адреса

### Requirement: Приложение на основном адресе

Приложение SHALL открываться по `https://trailroutine.com/`: страница, скрипты и стили — от корня сайта. Старый адрес `https://nakarte-routing.pages.dev/` SHALL переводить людей туда (требование «Move from the old address» спеки `clone-hosting`). Стенд замеров движка SHALL открываться по `/engine-bench.html`. Pages Functions (`/tiles/`, `/brouter-wasm/`) и Worker'ы от переключения SHALL NOT меняться.

#### Scenario: Открыть приложение

- **WHEN** пользователь открывает `https://trailroutine.com/`
- **THEN** загружается приложение с заголовком `trailroutine`, его скрипты и стили берутся от корня сайта, а не из `/next/`

#### Scenario: Стенд движка

- **WHEN** открыт `/engine-bench.html`
- **THEN** загружается стенд замеров движка

### Requirement: Старый адрес /next/

Запрос к `/next` или к любому пути под `/next/` SHALL получать редирект на тот же путь от корня сайта без `/next`. Фрагмент адреса (`#` с параметрами) SHALL сохраняться: по старой ссылке на `/next/` открывается тот же вид и те же треки.

#### Scenario: Ссылка на /next/ с параметрами

- **WHEN** пользователь открывает `/next/#m=13/42.68490/47.07008&l=O`
- **THEN** браузер оказывается на `/#m=13/42.68490/47.07008&l=O`, карта с центром 42.68490, 47.07008 показывает тайлы OpenStreetMap z13

#### Scenario: Стенд по старому адресу

- **WHEN** открыт `/next/engine-bench.html`
- **THEN** браузер оказывается на `/engine-bench.html`

### Requirement: Старые ссылки клона на основном адресе

Ссылки, которые раздавал старый клиент клона, SHALL открываться на `/` без ошибок: вид, слои, треки, метка и панорама читаются по своим требованиям, а параметры удалённых функций (`p=`, `j=`, `min=`, `sid=`, `q=`, `autoprofile`) SHALL молча игнорироваться и оставаться в адресе.

#### Scenario: Набор реальных старых ссылок

- **WHEN** на `/` по очереди открываются старые ссылки клона с `m=`, `l=`, `nktk=`, `nktl=`, `nktu=`, `nktp=`, `nktj=`, `r=`, `n2=`, `n=`, `p=`, `j=`, `min=` и `sid=`
- **THEN** каждая открывается без исключений: карта на виде из `m=`, треки из параметров в списке, параметры удалённых функций на месте

### Requirement: Масштаб на карте

Новое приложение SHALL показывать линейку масштаба в метрах и километрах — стеклянной капсулой слева снизу над нижними панелями, рядом с кнопкой профиля высот и не на ней. Кнопки зума SHALL быть одной капсулой `+`/`−` без номера зума; on a phone there are no zoom buttons (requirement «Buttons of a phone»).

#### Scenario: Линейка масштаба

- **WHEN** приложение открыто по адресу `#m=13/42.68490/47.07008`
- **THEN** внизу карты линейка масштаба, между кнопками зума номера нет

### Requirement: Атрибуция карты

The map attribution SHALL be at the bottom left and SHALL collapse into the (i) button in a window of any width. On the first visit of a browser it SHALL be open and SHALL collapse with an animation 5 seconds after the map loads. On later visits it SHALL be collapsed. A map move by the user SHALL collapse it at once, a programmatic move SHALL NOT. The (i) button SHALL open it, and the timer SHALL NOT close it after that. The open attribution SHALL NOT cover the elevation profile button.

#### Scenario: Сворачивание по первому движению карты

- **WHEN** браузер открывает приложение впервые по адресу `#m=13/42.68490/47.07008&l=O`, вид карты меняется программно, затем пользователь нажимает `Zoom in`
- **THEN** до нажатия подпись «© OpenStreetMap contributors» видна, после — подпись свёрнута до кнопки (i); нажатие на кнопку раскрывает подпись снова

#### Scenario: Collapse by itself on the first visit

- **WHEN** a browser opens the app for the first time and the user does nothing
- **THEN** the attribution is open for 5 seconds after the map loads, and then only the (i) button stays

#### Scenario: Later visit

- **WHEN** a browser that has data of the app opens it
- **THEN** the attribution is collapsed from the start, and the (i) button opens it

#### Scenario: Attribution opened by the user stays

- **WHEN** on the first visit the user closes and opens the attribution with the (i) button before the 5 seconds end
- **THEN** the attribution stays open until the user moves the map or presses the (i) button

### Requirement: Единый вид меню

Пункты всех выпадающих меню и строки списков — `All layers`, Configure layers, даты снимков, результаты поиска, список треков — SHALL быть одного вида: шрифт 14 px, строка 24 px (строка результата с подписью — выше на строку подписи). With a finger as the pointer, the same items and rows SHALL be 44 px high. Подписи секций и служебные кнопки (`Configure layers`, `Add custom layer`) SHALL быть 12 px.

#### Scenario: Строки списка и пункты меню одной высоты

- **WHEN** пользователь открывает `All layers`, меню списка треков и Configure layers
- **THEN** строка подложки и оверлея, пункт меню списка и строка Configure layers — по 24 px высотой со шрифтом 14 px

### Requirement: Иконка сайта

Страница SHALL объявлять иконку сайта: SVG (`/favicon.svg`), ICO с картинками 16, 32 и 48 px (`/favicon.ico`) и иконку для экрана iPhone 180 px (`/apple-touch-icon.png`). Все три SHALL отдаваться сайтом.

#### Scenario: Иконка сайта

- **WHEN** пользователь открывает `/`
- **THEN** в странице есть ссылки на `/favicon.svg`, `/favicon.ico` и `/apple-touch-icon.png`, и сайт отдаёт их с кодом `200` и типом картинки

### Requirement: Color of the site icon

The site icon SHALL have the accent color of the owner's UI kit as its background and the color of the text on the accent as its trail. The common messenger picture of the site SHALL show the same icon.

#### Scenario: Color of the icon

- **WHEN** the browser shows the icon of the site
- **THEN** its background has the color of the main buttons, and its trail has the color of their text

### Requirement: Вид кнопки геолокации

Пока кнопка геолокации следит за положением, в том числе ждёт первого ответа браузера, она SHALL быть залита акцентным цветом приложения с белым значком, как включённые Street View и хитмэп. Когда пользователь сдвинул карту и слежение ушло в фон, значок SHALL быть акцентного цвета без заливки. Выключенная кнопка и кнопка с ошибкой SHALL NOT меняться.

#### Scenario: Слежение включено

- **WHEN** браузер разрешил геолокацию, и пользователь нажал кнопку
- **THEN** кнопка залита акцентным цветом, значок белый

#### Scenario: Слежение в фоне

- **WHEN** карта следит за положением, и пользователь сдвинул карту
- **THEN** заливки нет, значок цвета текста

### Requirement: First visit card

On the first visit in a browser, the app SHALL show a small card under the top bar. The card SHALL tell how to make a route and how to open a track file. A press outside the card, a key press, a file drop, an opened file or the button `Close` SHALL remove the card. The card SHALL NOT show on later visits, and SHALL NOT show when the address contains tracks or when the browser blocks the storage.

#### Scenario: First visit card

- **WHEN** the user opens the app for the first time, without tracks in the address
- **THEN** under the top bar there is a card with the steps: find a place, press `+`, click on the map

#### Scenario: Any action closes the card

- **WHEN** the card is on the screen, and the user presses the map
- **THEN** the card goes away

#### Scenario: Second visit

- **WHEN** the user opens the app again in the same browser
- **THEN** there is no card

#### Scenario: First visit by a track link

- **WHEN** the user opens a link with a track for the first time
- **THEN** there is no first visit card, and the page of the route is on the screen

#### Scenario: Open a file from the card

- **WHEN** the user presses `open a file` in the card and selects a GPX file
- **THEN** the track of the file is on the map, and the first visit card goes away

### Requirement: Button tooltips

An icon button of the app SHALL show its name in a glass tooltip 150 ms after the mouse pointer comes to it. If the button has a key, the tooltip SHALL show the key. The buttons that MapLibre draws keep the system tooltip.

#### Scenario: Tooltip of a button

- **WHEN** the user moves the mouse pointer to the button «Measure distance»
- **THEN** a tooltip «Measure distance» shows under the button, and the button has no system tooltip

### Requirement: Pointer over controls

Over a control that the user can press, the mouse pointer SHALL be a hand: a button, a menu item, a checkbox, a radio button and the row label of a checkbox or a radio button. Over a disabled control it SHALL NOT be a hand. A text field and the map SHALL keep their own pointers.

#### Scenario: Hand over the controls

- **WHEN** the user moves the mouse pointer over the buttons of the app, a menu item, the checkbox of a track and a row of `All layers`
- **THEN** the pointer is a hand, and over the search bar it is a text cursor

#### Scenario: No hand over a disabled button

- **WHEN** the user starts a new track and moves the mouse pointer to the disabled button «Undo»
- **THEN** the pointer is not a hand

### Requirement: Groups of the right column

Under the basemap circles, the right column SHALL have three groups: a capsule with the Strava heatmap, Mountain shade, dated imagery and `All layers`; Street View; a capsule with the zoom and the geolocation. On a phone, the groups change (requirement «Buttons of a phone»). In a low window, the buttons above `All layers` SHALL go away from the bottom up: dated imagery first, then the pinned overlays, Mountain shade and the heatmap.

#### Scenario: Layers capsule

- **WHEN** the app opens in a window 900 px high
- **THEN** the heatmap, Mountain shade, dated imagery and `All layers` stand in one capsule under the basemap circles

### Requirement: Glass over satellite imagery

While the basemap is satellite imagery, the glass of the panels, the buttons and the menus SHALL be solid: the imagery SHALL NOT show through it. Above the other basemaps the glass SHALL let the map show through.

#### Scenario: Satellite basemap

- **WHEN** the user selects «Google Satellite», and then «Google Map»
- **THEN** the panels are solid, and then the map shows through them again

### Requirement: Clear checkboxes and radio buttons

The border of a clear checkbox and of a clear radio button SHALL have a contrast of at least 3:1 with the glass panel behind it on the basemaps of the catalog. A clear checkbox and a clear radio button SHALL have no background of their own.

#### Scenario: Clear checkbox on the glass

- **WHEN** the user hides a track, and then opens `All layers`
- **THEN** the border of the clear checkbox of the track and the border of a clear radio button have a contrast of at least 3:1 with the panel, and the two controls have no background of their own

### Requirement: Confirm buttons

The button that ends the line editor, the ruler or the addition of track points SHALL have the accent color, with a check mark and the word «Done»; in the line editor and the ruler, on a screen narrower than 640 px, only with the check mark. A dialog that changes data SHALL end with a verb: «Save» or «Add layer».

#### Scenario: End of an edit

- **WHEN** the user edits a line on a screen 900 px wide and presses «Done»
- **THEN** the edit ends, and the track stays selected

### Requirement: Transitions of panels

The top row, the track list, the track card, the page of a route and the elevation profile SHALL appear with a transition of 200 ms or less. With `prefers-reduced-motion` they SHALL appear at once.

#### Scenario: Reduced motion

- **WHEN** the system asks for reduced motion and the user opens the track list
- **THEN** the list appears at once, without a transition

### Requirement: Menu of the empty map

A right click on the empty map, and a long press on a touch screen, SHALL open a menu at this place: Route from here, Add point here, Measure from here, Street View here, Copy coordinates. While a line is in edit, the menu SHALL NOT have Route from here and Measure from here, and the drawing SHALL continue. With the ruler the menu SHALL NOT have Add point here. While the user selects a place for Join, Shortcut or a track point, the menu SHALL NOT open.

#### Scenario: Menu items

- **WHEN** no line is in edit, and the user right-clicks the empty map
- **THEN** the menu has Route from here, Add point here, Measure from here, Street View here and Copy coordinates

#### Scenario: Route from here

- **WHEN** the user selects Route from here and then clicks the map at another place
- **THEN** a new track goes from the place of the menu to the place of the click

#### Scenario: Measure from here

- **WHEN** the user selects Measure from here and then clicks the map at another place
- **THEN** the row of the ruler shows the distance from the place of the menu

#### Scenario: Copy the coordinates of a place

- **WHEN** the user selects Copy coordinates at 41.6912345, 44.7812345
- **THEN** the clipboard has `41.69123 44.78123`

#### Scenario: Menu during the drawing

- **WHEN** the user draws a line and right-clicks the empty map
- **THEN** the menu has Add point here, Street View here and Copy coordinates, and after it closes the next click adds a waypoint

#### Scenario: Long press on the empty map

- **WHEN** the user holds a finger on the empty map and does not move it
- **THEN** the menu opens and stays open after the finger goes up

### Requirement: Sizes for a finger

When the main pointer of the device is a finger, each button, menu item and list row of the app SHALL have a target at least 44 px high, and a button with an icon only SHALL be at least 36 px wide. Links inside a text and the text field of the track name in the editor are excluded. The text fields SHALL have a font of at least 16 px: with a smaller font, iOS zooms the page. With a mouse, the sizes SHALL NOT change, also in a narrow window.

#### Scenario: Targets on a phone

- **WHEN** the app opens on a phone, and the user draws a track, ends the edit and opens the track list
- **THEN** in each of these states, the visible buttons of the app are at least 44 px high with their edges

#### Scenario: Narrow window with a mouse

- **WHEN** the app opens on a computer in a window 390 px wide
- **THEN** the round buttons above the map are 36 px

### Requirement: Buttons of a phone

On a phone (a finger as the pointer, and a window narrower than 640 px or not higher than 500 px), the basemap circles, the heatmap, dated imagery and `All layers` SHALL stay at the top right, and the basemaps SHALL switch with one tap. Street View and the geolocation SHALL stand at the bottom right next to the feedback button, above the bottom panels. There SHALL be no zoom buttons: the user zooms with the fingers. A tablet SHALL keep the column of a computer.

#### Scenario: Layers stay in one tap

- **WHEN** the app opens on a phone 390×664
- **THEN** the three basemap circles, the heatmap, dated imagery and `All layers` are at the top right, Street View and the geolocation are above the feedback button, and there are no zoom buttons

#### Scenario: Phone on its side

- **WHEN** the app opens on a phone 740×340
- **THEN** the three basemap circles and `All layers` are visible, and Street View and the geolocation stand in one row with the feedback button

### Requirement: New Year snow

From December 20 to January 7, in the local time of the user, snow SHALL fall over the map for 6 s after the map loads, then fade out in 3 s. The snow SHALL be above the map and under the buttons and panels, and SHALL NOT take a click, a drag or a touch. With the system setting to reduce motion, or out of these dates, there SHALL be no snow.

#### Scenario: Snow after the load

- **WHEN** the user opens the app on December 24
- **THEN** snow falls over the map; a click on `All layers` during the snow opens the list; 9 s after the load the snow is gone

#### Scenario: No snow out of the season

- **WHEN** the user opens the app on January 8
- **THEN** there is no snow

#### Scenario: No snow with reduced motion

- **WHEN** the system setting to reduce motion is on, and the user opens the app on December 24
- **THEN** there is no snow

### Requirement: Colors and fonts of the UI kit

The interface SHALL use the colors, the fonts and the corner radius of the owner's UI kit: petrol for the text and the accent, Golos Text for the text, Jost for the headings. The fonts SHALL load from the site, not from another host. The text and the muted text SHALL have a contrast of at least 4.5:1 with the panel color. The default color of a new track SHALL NOT change.

#### Scenario: Fonts of the interface

- **WHEN** the user opens the app and selects a track
- **THEN** the name of the track in its card is in Jost and the other text of the card is in Golos Text, and no font request goes to another host

### Requirement: Corners of the route zone panels

The panels of the route zone SHALL have the base corner radius of the owner's UI kit: the track list, the saved routes, the search results, the first visit card, the rows of the editor, of the ruler and of the points, and the name field of a point.

#### Scenario: Corners of the panels

- **WHEN** the user opens the track list and then types in the search field
- **THEN** the list and the search results have the same corner radius, the base radius of the kit

### Requirement: Corners inside menus, popovers and dialogs

The corner of a field, an item or a row inside a panel SHALL follow the corner of the panel: the inner radius is the radius of the panel minus its padding. Menus, popovers, the search results and the name field of a point SHALL have 20 px, 8 px of padding and 12 px inside. Dialogs SHALL have 28 px, 16 px of padding and 12 px inside. Toasts SHALL have 20 px. The values SHALL be the same with a mouse and with a finger.

#### Scenario: Field in a popover

- **WHEN** the user opens `All layers`
- **THEN** the field `Find a layer` has a radius of 12 px in a panel with a radius of 20 px and a padding of 8 px

#### Scenario: Item in a menu

- **WHEN** the user opens the menu `More` of the track card
- **THEN** its items have a radius of 12 px in a menu with a radius of 20 px and a padding of 8 px

#### Scenario: Field in a dialog

- **WHEN** the user opens the dialog `Add custom layer`
- **THEN** its fields have a radius of 12 px in a dialog with a radius of 28 px and a padding of 16 px
