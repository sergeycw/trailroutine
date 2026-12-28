# tracks Specification

## Purpose
Треки нового приложения клона: список треков поверх карты и действия с ним, отрисовка треков на карте, треки из параметров адреса старого клиента и ссылка на треки через хранилище клона.

## Requirements

### Requirement: Список треков поверх карты

Новое приложение SHALL показывать поверх карты список треков: у каждого трека — флажок видимости, цвет, название и длина всех его отрезков в километрах (два знака до 10 км, один — до 100 км, без дробной части дальше, как в старом клиенте). Клик по названию SHALL показывать трек целиком. Список SHALL открываться круглой кнопкой `Tracks` слева сверху с числом треков на значке и закрываться ею же или кликом по карте, чтобы не закрывать карту.

#### Scenario: Трек в списке

- **WHEN** открыт трек из двух отрезков общей длиной 12 345 м
- **THEN** в списке есть строка с его названием, цветом, отмеченным флажком и длиной `12.3 km`

#### Scenario: Показать трек целиком

- **WHEN** пользователь кликает по названию трека, который не виден на карте
- **THEN** карта переходит так, что трек виден целиком

#### Scenario: Список по кнопке

- **WHEN** у пользователя три трека, список закрыт, и он нажимает кнопку `Tracks 3`
- **THEN** список открывается; клик по карте его закрывает, треки остаются на карте

### Requirement: Треки на карте

Видимые треки SHALL рисоваться поверх всех слоёв: отрезки — непрозрачными линиями цвета трека над белой обводкой, точки — метками цвета трека с подписью-названием; скрытый трек SHALL NOT рисоваться. Цвет трека — один из шести цветов палитры в порядке старого клиента: `#2563eb`, `#f97316`, `#0891b2`, `#ef4444`, `#d946ef`, `#eab308`, или любой цвет, выбранный пользователем; новые треки SHALL получать цвета палитры по кругу.

#### Scenario: Скрыть трек

- **WHEN** пользователь снимает флажок видимости трека
- **THEN** линии и точки трека пропадают с карты, трек остаётся в списке

#### Scenario: Сменить цвет

- **WHEN** пользователь выбирает треку другой цвет
- **THEN** линии и точки трека на карте перекрашиваются

#### Scenario: Трек над слоями

- **WHEN** включены подложка и оверлеи
- **THEN** линии и точки треков лежат над всеми слоями карты, под линией трека — её белая обводка

### Requirement: Действия с треком

Для каждого трека SHALL быть доступны: переименовать, дублировать (копия с тем же названием, отрезками и точками), развернуть (каждый отрезок в обратном порядке точек), удалить, добавить отрезок (новый пустой отрезок, в котором сразу начинается рисование линии), сохранить в GPX и KML (capability `track-files`), поделиться ссылкой («Share route…»). Разворот и дублирование SHALL сохранять разметку маршрута: какие отрезки между опорными точками проложены и с какой активностью.

#### Scenario: Переименовать

- **WHEN** пользователь вводит новое непустое название трека
- **THEN** название меняется в списке; пустое название трек не меняет

#### Scenario: Развернуть

- **WHEN** пользователь разворачивает трек
- **THEN** первая точка каждого отрезка становится последней, длина трека не меняется

#### Scenario: Дублировать

- **WHEN** пользователь дублирует трек
- **THEN** в списке появляется второй трек с тем же названием, отрезками и точками

#### Scenario: Развернуть проложенный трек

- **WHEN** у трека проложен отрезок A–B с активностью «Road bike», трек развернули и перетащили A
- **THEN** B–A перестраивается как «Road bike»

#### Scenario: Добавить отрезок

- **WHEN** пользователь выбирает «Add segment» у трека с одним отрезком и ставит две точки
- **THEN** у трека два отрезка

### Requirement: Действия со списком

Список и верхняя строка SHALL позволять: создать новый трек `New track` кнопкой «New» верхней строки и сразу начать в нём рисование линии, удалить все треки, удалить скрытые треки, создать новый трек из всех видимых (их отрезки и точки в одном треке), скопировать ссылку на все и на видимые треки.

#### Scenario: Удалить скрытые

- **WHEN** в списке три трека, один из них скрыт, и пользователь выбирает «Delete hidden tracks»
- **THEN** в списке остаются два видимых трека

#### Scenario: Новый трек из видимых

- **WHEN** видимы два трека по одному отрезку и пользователь создаёт новый трек из видимых
- **THEN** появляется трек с двумя отрезками и точками обоих треков

#### Scenario: Новый трек

- **WHEN** пользователь нажимает «New track» и кликает по карте в двух местах
- **THEN** в списке трек `New track` с одним отрезком из двух опорных точек

### Requirement: Треки из старых ссылок

Новое приложение SHALL открывать треки из параметров адреса старого клиента: `nktk=` (строки версий 1–4, несколько через `/`), `nktl=` (ключи хранилища треков клона), `nktu=` (закодированные ссылки на треки, capability `track-files`), `nktp=` (точка `lat/lng/название`), `nktj=` (base64 JSON со списком треков, точек и ссылок). Цвет, видимость и флаг отметок расстояния из ссылки SHALL сохраняться в треке. Испорченный параметр SHALL давать сообщение об ошибке, а не падение приложения.

#### Scenario: Ссылка на хранилище

- **WHEN** приложение открыто по адресу `#nktl={key}`, и хранилище отвечает `200` со строкой треков
- **THEN** треки появляются в списке и на карте, `nktl=` уходит из адреса

#### Scenario: Трек в адресе

- **WHEN** приложение открыто по ссылке старого клиента с `nktk=` версии 1, 2, 3 или 4
- **THEN** трек открывается с названием, отрезками, точками, цветом и видимостью из ссылки

#### Scenario: Неизвестный ключ

- **WHEN** хранилище отвечает `404` на ключ из `nktl=`
- **THEN** показано сообщение об ошибке загрузки, приложение работает

#### Scenario: Точка в адресе

- **WHEN** приложение открыто по адресу `#nktp=41.7/44.8/Tbilisi`
- **THEN** в списке трек `Tbilisi` с одной точкой `Tbilisi`

### Requirement: Параметр трека уходит из адреса

После загрузки параметр трека SHALL уходить из адреса, остальные параметры — оставаться на местах, как в старом клиенте. Если в адресе нет годного `m=`, карта SHALL показать загруженные треки целиком. Параметр трека, добавленный в адрес без перезагрузки, SHALL открываться так же.

#### Scenario: Ссылка без вида

- **WHEN** приложение открыто по адресу `#nktk=…&l=O` без `m=`
- **THEN** карта показывает трек целиком, в адресе остаются `l=O` и новый `m=`, `nktk=` нет

#### Scenario: Ссылка вставлена в адрес

- **WHEN** в открытом приложении пользователь дописывает в адрес `&nktp=41.7/44.8/Tbilisi`
- **THEN** в списке появляется трек `Tbilisi`

### Requirement: Ссылка на треки после ответа хранилища

«Copy link» SHALL сначала сохранять треки в хранилище клона (`POST /track/{key}`, ключ — base64url от md5 тела, тело — строки `nktk` версии 4 через `/`) и SHALL отдавать ссылку только после ответа `200`. Ссылка на несколько треков SHALL содержать адрес приложения без `q=` и `r=` и с `nktl={key}`, на один трек — «Short link to one route». Ошибка хранилища SHALL давать `Error making link: …` без ссылки. Без треков SHALL показываться `No tracks to copy`.

#### Scenario: Ссылка готова

- **WHEN** пользователь нажимает «Copy link for all tracks», и хранилище отвечает `200`
- **THEN** ссылка с `nktl=` попадает пользователю (буфер обмена или окно со ссылкой) только после ответа хранилища, и по ней открываются те же треки

#### Scenario: Хранилище недоступно

- **WHEN** хранилище отвечает ошибкой или недоступно
- **THEN** показано `Error making link: …`, ссылки пользователь не получает

#### Scenario: Слишком большой трек

- **WHEN** хранилище отвечает `413`
- **THEN** показано `Error making link: track is too big`

### Requirement: Треки переживают перезагрузку

Список треков SHALL сохраняться в браузере после каждого изменения и восстанавливаться при загрузке страницы в прежнем порядке: названия, цвета, видимость, отрезки, точки, флаг отметок расстояния и разметка маршрута (capability `route-editing`). Восстановление SHALL NOT менять вид карты. Если хранилище браузера недоступно, приложение SHALL работать как без сохранения.

#### Scenario: Список после перезагрузки

- **WHEN** в списке два трека, второй скрыт и перекрашен, и страница перезагружена
- **THEN** в списке те же два трека в том же порядке, с теми же названиями, цветами, видимостью и длиной

#### Scenario: Удалённый трек

- **WHEN** пользователь удалил трек и перезагрузил страницу
- **THEN** удалённого трека в списке нет

#### Scenario: Хранилище недоступно

- **WHEN** браузер не даёт открыть хранилище
- **THEN** приложение открывается, треки добавляются и редактируются, а после перезагрузки список пуст

### Requirement: Треки из адреса дополняют сохранённые

Треки из параметров адреса SHALL добавляться в список после восстановленных, не заменяя их.

#### Scenario: Ссылка при сохранённом списке

- **WHEN** в сохранённом списке один трек и страница открыта по адресу с `nktl=` без `m=`
- **THEN** в списке сохранённый трек и за ним трек из ссылки, карта показывает трек из ссылки целиком

### Requirement: Сохранённые сессии старого клиента не трогаются

Приложение SHALL хранить треки отдельно от сессий старого клиента на том же адресе (IndexedDB `sessions`) и SHALL NOT менять или удалять их. Если у приложения ещё нет своего сохранённого списка, оно SHALL один раз открыть треки последней по времени сессии старого клиента с разметкой маршрута и сохранить их как свой список.

#### Scenario: Сессия старого клиента

- **WHEN** на том же адресе старый клиент сохранил сессию с треками, а приложение открыто впервые
- **THEN** треки сессии в списке, проложенные отрезки размечены как в старом клиенте, сессия старого клиента остаётся на месте

#### Scenario: Свой список уже есть

- **WHEN** у приложения есть сохранённый список, а в базе старого клиента есть сессия с треками
- **THEN** приложение показывает только свой список, треков сессии в нём нет

#### Scenario: Несколько сессий старого клиента

- **WHEN** старый клиент сохранил две сессии с треками, а приложение открыто впервые
- **THEN** в списке треки только более поздней сессии

### Requirement: Добавление точек трека

Пункт «Add point» в меню трека SHALL включать постановку точек: каждый клик по карте добавляет треку точку и сразу предлагает её название. По умолчанию название — следующий трёхзначный номер после наибольшего среди названий точек трека (`001`, `002` …; после `999` — пустое). Постановка SHALL продолжаться до Escape или кнопки Done. Скрытый трек SHALL становиться видимым.

#### Scenario: Поставить две точки

- **WHEN** пользователь выбирает «Add point», кликает по карте, подтверждает название `001`, кликает ещё раз и нажимает Escape
- **THEN** у трека две точки `001` и `002` в местах кликов, новые клики точек не ставят

#### Scenario: Своё название

- **WHEN** после клика пользователь вводит название `Camp` и подтверждает
- **THEN** у новой точки название `Camp`

#### Scenario: Номер после наибольшего

- **WHEN** у трека есть точки `003` и `Spring`, и пользователь ставит новую точку
- **THEN** её название по умолчанию — `004`

### Requirement: Меню точки трека

Клик по точке видимого трека SHALL открывать меню с её названием и пунктами Rename (поле названия у точки, пустое название допустимо), Move (следующий клик по карте переносит точку, Escape отменяет), Copy coordinates (в буфер обмена `широта долгота` в градусах с пятью знаками, долгота в пределах ±180) и Delete. При рисовании линии клик по точке трека SHALL ставить опорную точку, а не открывать меню.

#### Scenario: Переименовать точку

- **WHEN** пользователь выбирает Rename у точки `001` и вводит `Pass`
- **THEN** на карте и в ссылке у точки название `Pass`

#### Scenario: Переместить точку

- **WHEN** пользователь выбирает Move у точки и кликает по карте в другом месте
- **THEN** точка стоит в месте клика

#### Scenario: Скопировать координаты

- **WHEN** пользователь выбирает Copy coordinates у точки 41.6912345, 44.7812345
- **THEN** в буфере обмена `41.69123 44.78123`

#### Scenario: Удалить точку

- **WHEN** пользователь выбирает Delete у одной из двух точек трека
- **THEN** у трека одна точка, и после перезагрузки страницы — тоже

### Requirement: Профиль высот трека и отрезка

«Show elevation profile» в меню трека SHALL открывать снизу карты панель с графиком высот вдоль всех отрезков трека, «Show elevation profile for segment» в меню на карте — вдоль редактируемого отрезка. Высоты SHALL браться из API высот в точках через равный шаг 10–50 м, не больше 10 000 точек, конец линии входит всегда. Расстояние между отрезками трека в профиль не входит. Новый профиль заменяет открытый, крестик в шапке панели закрывает. Панель SHALL показывать атрибуцию данных высот.

#### Scenario: Профиль трека

- **WHEN** у трека два отрезка по 1 км в 5 км друг от друга, и пользователь выбирает «Show elevation profile»
- **THEN** снизу открывается профиль длиной 2.00 km, в API уходит один запрос, в панели — ссылка на источник данных высот

#### Scenario: Профиль отрезка

- **WHEN** пользователь кликает правой кнопкой по линии трека с двумя отрезками и выбирает «Show elevation profile for segment»
- **THEN** профиль строится только по этому отрезку, редактирование отрезка продолжается

#### Scenario: Трек без линий

- **WHEN** у трека только точки, и пользователь выбирает «Show elevation profile»
- **THEN** появляется сообщение `Track is empty`, панель не открывается, запросов нет

### Requirement: Сводка профиля

Шапка панели профиля SHALL показывать расстояние, набор, сброс и наибольшую высоту, а по кнопке `More` — наименьшую высоту, высоту начала и конца, средний и наибольший уклон подъёма и спуска в процентах. Набор и сброс SHALL считаться по высотам, упрощённым с допуском 5 м: колебания меньше допуска не суммируются. Если без данных больше 2 % точек, SHALL показываться `Some elevation data missing`, а затронутые значения — с `~`; без данных совсем — `No elevation data`.

#### Scenario: Подъём и спуск

- **WHEN** высоты вдоль профиля 100, 200 и 150 м
- **THEN** набор 100 m, сброс 50 m, наименьшая 100 m, наибольшая 200 m

#### Scenario: Мелкие колебания

- **WHEN** высоты вдоль профиля 100, 103, 100, 103, 100 м
- **THEN** набор и сброс — 0 m

#### Scenario: Точки без данных

- **WHEN** API ответил `NULL` на часть точек профиля
- **THEN** график рвётся на этих точках, наименьшая высота не 0, в сводке — `Some elevation data missing`

### Requirement: Order of the profile summary

The header of the profile panel SHALL show the distance, the ascent, the descent and the maximum height in one line. The button `More` SHALL open a second line with the slopes of the ascent and of the descent, the minimum, the start and the finish; the button `Less` SHALL close it. In each line, the path SHALL be first, then the heights.

#### Scenario: Order of the summary

- **WHEN** the user opens the profile of a track, then presses `More`
- **THEN** the header shows Distance, Ascent, Descent, Max; after `More`, the second line shows Avg / max ascent, Avg / max descent, Min, Start, Finish

### Requirement: Курсор профиля и карта

Наведение на график SHALL показывать курсор с высотой, расстоянием от начала и уклоном участка раскраски в процентах и метку в той же точке линии на карте; наведение мыши на линию профиля на карте — курсор на графике в ближайшей точке. Выделение участка графика мышью SHALL давать сводку участка, подсвечивать его на карте и приглушать график вокруг; клик без сдвига снимает выделение. Двойной клик по графику SHALL переводить карту в эту точку.

#### Scenario: Курсор на графике

- **WHEN** пользователь наводит мышь на середину графика профиля прямой линии
- **THEN** на карте метка в середине линии, у курсора — высота и расстояние вдвое меньше длины профиля

#### Scenario: Курсор над линией

- **WHEN** пользователь наводит мышь на конец линии профиля на карте
- **THEN** курсор графика стоит у правого края

#### Scenario: Выделение участка

- **WHEN** пользователь тянет мышью по графику от четверти до половины длины
- **THEN** сводка показывает расстояние выделенного участка, участок подсвечен на карте; клик по графику возвращает сводку всего профиля

#### Scenario: Уклон у курсора

- **WHEN** профиль первую половину идёт ровно, а вторую поднимается на 20 %, и пользователь наводит мышь на начало, потом на конец графика
- **THEN** у курсора в начале уклон `0%`, в конце — `↑ 20%`

### Requirement: Finger gestures on the elevation profile

On a touch screen, a finger move on the profile graph SHALL move the cursor. A press of 500 ms without a move SHALL start a selection at the press point, and a move after it SHALL select the section to the finger. A tap or a long press without a move SHALL remove the selection. Two fingers SHALL zoom the graph horizontally 1–10× around the point between them and SHALL scroll it when they move together.

#### Scenario: Finger cursor

- **WHEN** the user puts a finger at a quarter of the graph and moves it to the half at once
- **THEN** the cursor shows 0.50 km, and there is no selection

#### Scenario: Selection with a long press

- **WHEN** the user holds a finger at a quarter of the graph for 500 ms and moves it to the half
- **THEN** the summary shows the selected section of 0.25 km; a tap on the graph returns the summary of all the profile

#### Scenario: Two-finger zoom

- **WHEN** the user puts two fingers on the graph around its middle and moves them apart to the double distance
- **THEN** the graph is two times wider, and its middle stays between the fingers

### Requirement: Профиль следует за треком

Изменение линий трека под открытым профилем — правка, ответ роутера, разворот — SHALL перестраивать профиль, когда изменений нет 1 секунду и в его линиях нет ожидающих отрезков; до этого виден прежний профиль. Удаление трека или отрезка профиля SHALL закрывать профиль. Смена цвета, названия и видимости профиль не перестраивает.

#### Scenario: Правка во время профиля

- **WHEN** открыт профиль отрезка, и пользователь перетаскивает опорную точку, а роутер прокладывает отрезок
- **THEN** после ответа роутера профиль перестраивается по новой линии одним запросом к API высот

#### Scenario: Удаление трека

- **WHEN** открыт профиль трека, и трек удалили
- **THEN** панель профиля закрывается

### Requirement: Ошибка сервиса высот в профиле

Ошибка сети или ответ API высот не `200` SHALL показываться в панели профиля текстом `Failed to get elevation data: <причина>` с кнопкой Retry, которая повторяет запрос. На `429` причина SHALL быть `too many requests, try again in a minute`.

#### Scenario: Сервис недоступен

- **WHEN** запрос высот профиля упал ошибкой сети, а повтор прошёл
- **THEN** сначала панель показывает `Failed to get elevation data: network error` и Retry, после Retry — график

#### Scenario: Слишком частые запросы

- **WHEN** API высот ответил `429`
- **THEN** панель показывает `Failed to get elevation data: too many requests, try again in a minute`

### Requirement: Отметки расстояния

Пункт меню трека «Show distance marks» SHALL включать и выключать отметки расстояния вдоль каждого отрезка видимого трека: подпись `<км> km` от начала отрезка поперёк линии. Шаг SHALL быть наименьшим из 0.5, 1, 2, 5, 10, 20, 50 … 1000 км, при котором отметки на экране не ближе 15 мм, и меняться с зумом. У начала — `0 km`, у конца — длина отрезка; отметка ближе 7.5 мм экрана к концу SHALL убираться. Отметки видны и во время правки отрезка.

#### Scenario: Отметки на отрезке

- **WHEN** у трека отрезок 2.3 км, отметки включены, и шаг на этом зуме 0.5 км
- **THEN** на линии подписи `0 km`, `0.5 km`, `1 km`, `1.5 km`, `2 km` и `2.3 km`

#### Scenario: Зум меняет шаг

- **WHEN** пользователь отдаляет карту так, что 0.5 км на экране меньше 15 мм
- **THEN** шаг отметок становится крупнее, подписи не наезжают друг на друга

#### Scenario: Отметки в ссылке

- **WHEN** у трека включены отметки, и пользователь копирует ссылку в «Share route…» и открывает её
- **THEN** у открытого трека отметки включены

### Requirement: Линейка

The button «Measure distance» at the top left SHALL start a measurement: a temporary line with distance marks and straight legs. A row in place of the search SHALL show its length, Undo, Redo, the cross `Close ruler` and the accent button `Save as track` with a check mark. Escape and `Close ruler` SHALL remove the line; a click past the line SHALL NOT. The measurement SHALL NOT be in the track list, in links and in the saved tracks, until `Save as track` makes an ordinary track from it.

#### Scenario: Измерить расстояние

- **WHEN** пользователь нажимает «Measure distance» и кликает по карте в двух местах в 1.2 км друг от друга
- **THEN** в строке линейки длина около 1.2 km, на линии отметки `0 km` и `1.2 km`, в списке треков линейки нет

#### Scenario: End of the measurement

- **WHEN** the user measured a distance and presses Escape or `Close ruler`
- **THEN** the line goes away from the map, the search is back, and the track list did not change

#### Scenario: Keep as track

- **WHEN** the user measured a distance and presses `Save as track`
- **THEN** the track list has a new track with this line and its distance marks, and its card is open

#### Scenario: Click past the measurement

- **WHEN** the user ended the drawing with a click on the last point and clicks past the line
- **THEN** the measurement stays on the map

#### Scenario: Ruler with routing on

- **WHEN** the routing activity is Hiking, and the user measures a distance
- **THEN** the legs are straight, and the app sends no request to the router

#### Scenario: Reload during a measurement

- **WHEN** the user reloads the page during a measurement
- **THEN** the measurement is not on the map and not in the track list

### Requirement: Кнопка профиля высот

Внизу карты по центру SHALL быть кнопка `Elevation profile`, пока редактируется трек с линиями и его профиль закрыт. Кнопка SHALL открывать профиль высот этого трека; пока он открыт, вместо кнопки SHALL быть шапка панели профиля. Чисел на кнопке нет: длина — в строке редактора. Профиль трека без правки открывается из его карточки и меню. У линейки кнопки нет.

#### Scenario: Открыть профиль кнопкой

- **WHEN** пользователь правит трек и нажимает `Elevation profile`
- **THEN** снизу открывается профиль этого трека, кнопки нет; крестик в шапке профиль закрывает, и кнопка появляется снова

#### Scenario: Профиль после правки

- **WHEN** профиль редактируемого трека открыт, и пользователь нажимает «Finish editing»
- **THEN** профиль остаётся; после закрытия профиля кнопки нет

#### Scenario: Нет треков с линиями

- **WHEN** пользователь начал новый трек и поставил только одну точку
- **THEN** кнопки `Elevation profile` нет, со второй точкой она появляется

#### Scenario: Нет активного маршрута

- **WHEN** на карте видимые треки с линиями, ни один не правится, и профиль закрыт
- **THEN** кнопки `Elevation profile` нет

#### Scenario: Ruler without the profile button

- **WHEN** the user measures a distance with the ruler
- **THEN** the button `Elevation profile` is not on the map

### Requirement: Раскраска профиля по крутизне

Заливка под линией графика профиля SHALL делиться на участки, и каждый участок SHALL заливаться цветом ступени по модулю своего уклона в процентах, округлённого до целого: `< 3`, `3–6`, `6–10`, `10–15`, `15–25`, `≥ 25 %`, от светлого к тёмному, одного приглушённого синего тона. Под графиком SHALL быть легенда ступеней с порогами `3 6 10 15 25 %`.

#### Scenario: Участки разной крутизны

- **WHEN** профиль длиной 1 км первую половину идёт ровно, а вторую поднимается на 100 м
- **THEN** начало графика залито цветом ступени `< 3`, конец — `15–25`, ступени `≥ 25` на графике нет; под графиком легенда с порогами `3 6 10 15 25 %`

### Requirement: Участки крутизны

Длина участка раскраски — большее из 100 м и 1/200 длины профиля: участок SHALL закрываться на первой точке выборки, где он дорос до этой длины, а уклон участка — разность высот его концов на длину. Участки SHALL рваться на точке без данных и на стыке отрезков; хвост прогона короче половины длины участка SHALL входить в предыдущий участок, хвост длиннее — отдельный участок, прогон короче длины участка — один участок.

#### Scenario: Короткий хвост участка

- **WHEN** прогон точек с данными длиной 240 м делится на участки по 100 м
- **THEN** участков два: 0–100 м и 100–240 м, хвост 40 м вошёл во второй

### Requirement: Любой цвет трека

Кнопка цвета трека в списке и в редакторе SHALL раскрывать вниз палитру: строка из шести цветов — до трёх недавних своих, за ними готовые по порядку, выбранный всегда виден, — и пикер: квадрат насыщенности и яркости, полоса оттенка и поле hex. Пикер SHALL работать мышью, касанием и с клавиатуры. Свой цвет SHALL применяться в конце перетаскивания, по отпусканию стрелки, по вводу hex и при закрытии палитры и SHALL переживать перезагрузку страницы. Выбор цвета из строки SHALL закрывать палитру.

#### Scenario: Свой цвет из поля hex

- **WHEN** пользователь открыл палитру трека, ввёл в поле hex `#14b8a6` и нажал Enter
- **THEN** линии трека на карте цвета `#14b8a6`, палитра открыта

#### Scenario: Свой цвет перетаскиванием

- **WHEN** пользователь провёл указателем по полосе оттенка и отпустил
- **THEN** трек перекрашен в цвет из поля hex пикера, а пока указатель не отпущен, трек прежнего цвета

#### Scenario: Свой цвет с клавиатуры

- **WHEN** пользователь перевёл фокус на полосу оттенка и нажал и отпустил стрелку вправо
- **THEN** трек перекрашен в цвет из поля hex пикера

#### Scenario: Набранный hex при закрытии

- **WHEN** пользователь ввёл в поле hex `#14b8a6` без Enter и закрыл палитру Escape
- **THEN** линии трека на карте цвета `#14b8a6`

#### Scenario: Неверный hex

- **WHEN** пользователь ввёл в поле hex `#12zz` и ушёл из поля
- **THEN** цвет трека не меняется, в поле прежний цвет

#### Scenario: Недавние цвета

- **WHEN** пользователь выбрал одному треку свой цвет `#14b8a6` и открыл палитру другого трека
- **THEN** в строке шесть цветов: первым `#14b8a6`, за ним пять первых готовых; выбор `#14b8a6` перекрашивает второй трек

#### Scenario: Выбранный готовый цвет в строке

- **WHEN** у трека готовый цвет номер 6, а недавних своих цветов три
- **THEN** в строке три недавних, `Color 1`, `Color 2` и последним `Color 6`

#### Scenario: Фокус при открытии

- **WHEN** пользователь открыл палитру нажатием на кнопку цвета
- **THEN** ни один цвет строки не в фокусе; открытая с клавиатуры палитра ставит фокус на выбранный цвет, а без выбранного в строке — на первый

#### Scenario: Свой цвет после перезагрузки

- **WHEN** трек перекрашен в `#14b8a6` и страница перезагружена
- **THEN** линии трека на карте цвета `#14b8a6`

### Requirement: Любой цвет в ссылке

Строка трека `nktk` SHALL нести цвет палитры номером в поле `color`, как у старого клиента. Свой цвет SHALL записываться точным значением в поле `rgb` сообщения `View`, а в `color` — номер ближайшего цвета палитры: клиент, который поля `rgb` не знает, SHALL открывать такой трек без ошибки в цвете палитры. Ссылки с номером цвета SHALL читаться как раньше. Поле `c` в `nktj=` SHALL принимать номер палитры или `#rrggbb`.

#### Scenario: Ссылка со своим цветом

- **WHEN** трек цвета `#14b8a6` записан строкой `nktk` и строка разобрана
- **THEN** трек цвета `#14b8a6`

#### Scenario: Читатель без поля rgb

- **WHEN** строку трека цвета `#14b8a6` читают без поля `rgb`
- **THEN** цвет — номер 2 (`#0891b2`), ближайший в палитре

#### Scenario: Цвет палитры в ссылке

- **WHEN** трек цвета номер 3 записан строкой `nktk`
- **THEN** строка байт в байт как у старого клиента, разбор даёт номер 3

#### Scenario: Свой цвет в nktj

- **WHEN** приложение открыто с `nktj=`, где у трека `"c": "#14b8a6"`, и с другим, где `"c": "teal"`
- **THEN** в первом случае трек цвета `#14b8a6`, во втором — сообщение об испорченной ссылке

### Requirement: Туда и обратно — две линии

С зума 14 MapLibre (`m=15` в адресе) линии треков, редактируемой линии и выделенного участка профиля SHALL рисоваться со смещением вправо по ходу трека на половину ширины белой обводки трека, так что отрезки одного пути в разные стороны (радиалка) SHALL лежать рядом и за каждый SHALL можно зацепиться курсором. До зума 13 включительно смещения SHALL NOT быть: радиалка — одна линия. Координаты трека SHALL NOT меняться.

#### Scenario: Радиалка

- **WHEN** трек идёт по дороге и возвращается по ней же, карта на зуме 14 или ближе
- **THEN** на карте две параллельные линии, обводки соприкасаются, клик по каждой выбирает трек

#### Scenario: Радиалка на обзоре

- **WHEN** ту же радиалку показывают на зуме 13 или дальше
- **THEN** на карте одна линия: «туда» и «обратно» лежат одна на другой

#### Scenario: Данные не меняются

- **WHEN** трек-радиалку сохраняют в GPX
- **THEN** координаты точек — те же, что в треке, без смещения

### Requirement: Меню «Share track»

Пока линия трека редактируется, рядом с «Finish editing» SHALL быть кнопка «Share track» с меню «Share route…», «Save as GPX», «Save as KML». Пункты SHALL делать то же, что одноимённые пункты меню трека в списке, для редактируемого трека и SHALL NOT заканчивать редактирование.

#### Scenario: Экспорт из редактора

- **WHEN** линия трека «Kazbek» редактируется и пользователь выбирает «Save as GPX» в меню «Share track»
- **THEN** скачивается `Kazbek.gpx` с линией трека, опорные точки линии видны

#### Scenario: Пункты меню Share track

- **WHEN** линия трека «Kazbek» редактируется и пользователь открывает меню «Share track»
- **THEN** в меню «Share route…», «Save as GPX», «Save as KML»; после закрытия меню линия остаётся в редактировании

### Requirement: Undo of a track removal

A removal of tracks from the track menu («Delete») or from the list menu («Delete all tracks», «Delete hidden tracks») SHALL show a notice with the button «Undo» for 7 s: «Track deleted» for one track, «N tracks deleted» for more. «Undo» SHALL put the removed tracks back at their places in the list, as they were, and SHALL close the notice. A leg that waited for the router SHALL be unrouted after «Undo». When no track is removed, the app SHALL NOT show the notice.

#### Scenario: Undo of one track

- **WHEN** the list has the tracks A and B, the user selects «Delete» in the menu of A and then presses «Undo» in the notice «Track deleted»
- **THEN** A is the first track of the list again and its line is on the map, the notice is closed

#### Scenario: Undo of all tracks

- **WHEN** the list has three tracks, the user selects «Delete all tracks» and then presses «Undo» in the notice «3 tracks deleted»
- **THEN** the list has the three tracks in the same order

#### Scenario: Undo of hidden tracks

- **WHEN** the first and the third of three tracks are hidden, the user selects «Delete hidden tracks» and then presses «Undo»
- **THEN** the list has the three tracks in the same order, the first and the third are hidden

#### Scenario: Undo after the list changed

- **WHEN** the user removed the last track and then the first track, a new track came to the list, and the user presses «Undo» of the first notice and then of the second notice
- **THEN** the track of the first notice is at the end of the list, the track of the second notice is at the start; a second press of the same «Undo» adds nothing

#### Scenario: Nothing to delete

- **WHEN** the list is empty and the user selects «Delete all tracks»
- **THEN** no notice shows

### Requirement: Removal items of the menus

«Delete» SHALL be the last item of the track menu, apart from the other items and in the destructive color. «Delete hidden tracks» and «Delete all tracks» of the list menu SHALL be in the destructive color.

#### Scenario: Delete is the last item

- **WHEN** the user opens the menu of a track
- **THEN** «Delete» is the last item, in the destructive color

### Requirement: Selected track

The app SHALL have at most one selected track. A click on a line of a track that is not in editing, and a click on a track name in the list, SHALL select the track. The map SHALL highlight the lines of the selected track. A click on the map past the track lines, the key Escape and the button «Close» of the track card SHALL clear the selection. A hidden track and a removed track SHALL NOT stay selected.

#### Scenario: Select a track on the map

- **WHEN** the list has the tracks A and B and the user clicks the line of B
- **THEN** the card of B shows, the line of B is highlighted, and no line is in editing

#### Scenario: Clear the selection

- **WHEN** a track is selected and the user clicks the map past the track lines
- **THEN** no card shows and no line is highlighted

#### Scenario: Escape clears the selection

- **WHEN** a track is selected, no line is in editing and the user presses Escape
- **THEN** no card shows

#### Scenario: Select from the list

- **WHEN** the user clicks the name of a track in the list
- **THEN** the card of that track shows and the map shows the track

#### Scenario: Hidden track

- **WHEN** the user clears the visibility box of the selected track
- **THEN** no card shows

### Requirement: Loaded track is selected

A track that a link, a file or a search result adds SHALL become the selected track; of several added tracks, the first visible one. Tracks that the app restores from the last session SHALL NOT be selected.

#### Scenario: Track from a link

- **WHEN** the user opens a link with the track in the address (`nktk=`)
- **THEN** the card of that track shows with its name and length

#### Scenario: Track from a file

- **WHEN** the user opens a file with a track
- **THEN** the card of that track shows

#### Scenario: Restored tracks

- **WHEN** the user comes back to the app that has saved tracks, with a plain address
- **THEN** the tracks are on the map and no card shows

### Requirement: Track card

The app SHALL show the card of the selected track under the top bar: the track name, the bookmark of the account, the length, the ascent and the descent, the number of track points, and the actions «Edit», «Profile», «Share», «More» and «Delete». The card SHALL NOT show while a line is in editing, track points are added or the route panel is open. Without elevation data the card SHALL show the length without the ascent. While a leg waits for the router, the length SHALL have the sign «≈».

#### Scenario: Numbers of the card

- **WHEN** the selected track is 1 km long and climbs 90 m without a descent
- **THEN** the card shows `1.00 km · ↑ 90 m · ↓ 0 m`

#### Scenario: No elevation data

- **WHEN** the elevation service does not respond
- **THEN** the card shows the length only and no error

#### Scenario: Actions of the card

- **WHEN** the user opens «Share» of the card
- **THEN** the menu has «Share route…», «Save as GPX» and «Save as KML»; «Profile» opens the elevation profile of the track, and «Delete» removes the track with the notice «Track deleted»

#### Scenario: Card after the end of an edit

- **WHEN** the user draws a new track and presses «Finish editing»
- **THEN** the card of that track shows with its length

### Requirement: Saved in this browser

The app SHALL tell the user where the tracks are stored: the text «Only in this browser» in the track card, and in the footer of the track list when no card shows. The text SHALL show only while the autosave stores the tracks. The text SHALL NOT show in the card of a track that is saved in the account, and SHALL NOT show in the footer when each track of the list is saved in the account.

#### Scenario: Text in the card and in the list

- **WHEN** the autosave works and a track is selected
- **THEN** the card has the text «Only in this browser» once on the screen; after the selection is cleared, the footer of the open track list has it

#### Scenario: Storage does not work

- **WHEN** the browser storage rejects the write of the tracks
- **THEN** the text «Only in this browser» does not show

### Requirement: Name of a new track

A track that «New track» makes SHALL get its name from the named places at its two ends: «A → B» for two different places, «A, length» for one place or a loop, and the date with the length when no place is near. The places SHALL come from the vector tiles that the map has loaded, without a network request. The name SHALL follow the line until the user gives the track a name. A kept measurement of the ruler SHALL get its name by the same rule.

#### Scenario: Two places

- **WHEN** the user draws a new track from the village Omalo to the village Dochu
- **THEN** the track has the name «Omalo → Dochu»

#### Scenario: One place

- **WHEN** a new track starts in Omalo and ends far from a named place
- **THEN** the track name is «Omalo» with the track length

#### Scenario: No places

- **WHEN** the map has no named place near the ends of a new track
- **THEN** the track name is the date with the track length, as «Dec 14, 8.42 km»

#### Scenario: Name follows the line

- **WHEN** a new track has the name «Omalo → Dochu» and the user adds a point in the village Shenako
- **THEN** the track has the name «Omalo → Shenako»

#### Scenario: The user gave a name

- **WHEN** the user names a new track «Kazbek» and adds a point
- **THEN** the track keeps the name «Kazbek»

#### Scenario: Ruler

- **WHEN** the user measures from the village Omalo to the village Dochu and presses `Save as track`
- **THEN** the track has the name «Omalo → Dochu»

#### Scenario: Places of the map

- **WHEN** the vector basemap has loaded the tiles with a village at the first point of a new track
- **THEN** the track name starts with the name of that village

### Requirement: Source of the card numbers

For a track whose every leg has the numbers of the router, the ascent and the descent of the track card SHALL come from the router, with the travel time and the activity, and the card SHALL NOT send a request to the elevation API. For another track they SHALL come from the elevation API. While the elevation profile of the full track is open, the card and the editor row SHALL show the ascent of the profile.

#### Scenario: Numbers of a routed track

- **WHEN** each leg of the selected track is routed as Hiking, with 600 m of ascent, 431 m of descent and 12104 s of time in total
- **THEN** the card shows `↑ 600 m · ↓ 431 m · ~3 h 20 min · Hiking` after the length, and the app sends no request to the elevation API

#### Scenario: Track with a straight leg

- **WHEN** one leg of the selected track is straight
- **THEN** the card shows the ascent and the descent of the elevation API, without a time

#### Scenario: Open profile

- **WHEN** the user opens the elevation profile of a routed track
- **THEN** the card shows the ascent and the descent of the profile, and the time of the router

### Requirement: Header of the profile panel

The header of the elevation profile panel SHALL show the track name, the numbers of the summary and, at its right end, the button `Close elevation profile`. The profile panel, the track list, the track card and the editor row SHALL show one length with the same number of decimals.

#### Scenario: Close the profile

- **WHEN** the elevation profile is open, and the user presses `Close elevation profile`
- **THEN** the profile panel closes

### Requirement: Slopes of the summary

The average and the largest slope of the profile summary SHALL come from sections of the same length as the colored sections of the graph. The slopes of the ascent SHALL use only the sections that go up, the slopes of the descent only the sections that go down. Without such sections the value SHALL be `-`.

#### Scenario: Slopes of the summary

- **WHEN** a profile has three sections of 100 m with the slopes +20 %, +10 % and −6 %
- **THEN** the ascent shows `15% / 20%`, the descent shows `6% / 6%`

### Requirement: Track at rest

A visible track that is not in editing SHALL have one start marker, one finish marker and arrows along its lines in the direction of travel. If the ends are less than 30 m apart, the finish marker SHALL be a dot inside the start marker. A track line under the mouse pointer SHALL glow, and the cursor SHALL be a pointer, only when a click selects the track.

#### Scenario: Direction of a track

- **WHEN** a track with a line is on the map
- **THEN** arrows along the line point from its first point to its last point

#### Scenario: Track with several segments

- **WHEN** a track has two segments
- **THEN** the start marker is at the first point of the first segment, and the finish marker is at the last point of the last segment

#### Scenario: Loop

- **WHEN** the last point of a track is at its first point
- **THEN** the finish marker is a dot inside the start marker

#### Scenario: Pointer over a track line

- **WHEN** the user moves the mouse pointer over the line of a track, and then past it
- **THEN** the line glows and the cursor is a pointer, and then the glow goes away

#### Scenario: Pointer over a track line while drawing

- **WHEN** the user draws a new track and moves the mouse pointer over the line of another track
- **THEN** that line does not glow, and the cursor stays the drawing cursor

### Requirement: Name field at the point

A new track point and Rename SHALL open a name field at the point on the map, without a dialog. A click on a preset (Water, Camp, Pass or Hut) SHALL save this name. Enter, the check button and a click outside SHALL save the typed name, Escape SHALL keep the previous name. The field SHALL follow the point, and the screen keyboard SHALL NOT cover it. While the user adds points, a click on the map SHALL also put the next point; in other modes it SHALL only close the field.

#### Scenario: Preset

- **WHEN** the user adds a point and clicks the preset Water
- **THEN** the point has the name `Water`, and the field is closed

#### Scenario: Next point without a confirmation

- **WHEN** the user adds points, types `Camp` and clicks the map at another place
- **THEN** the first point has the name `Camp`, and the field is open at the second point

#### Scenario: Escape in the field

- **WHEN** the user types a name for the point `001` and presses Escape
- **THEN** the point keeps the name `001`, and the field is closed

#### Scenario: Click outside during an edit

- **WHEN** a line is in edit without drawing, the name field is open, and the user clicks the empty map
- **THEN** the name is saved, the field is closed, and the edit continues

#### Scenario: Screen keyboard

- **WHEN** the name field is open at a point at the bottom of the map, and the screen keyboard opens
- **THEN** the field is above the keyboard

### Requirement: Point from the map menu

«Add point here» in the map menu SHALL put a track point at this place and open its name field. The point SHALL go to the track in edit, else to the selected track, else to a new track, which SHALL become selected. The new track SHALL get its name from the nearest place, or from the date when no place is near: «Omalo, points».

#### Scenario: Point in the selected track

- **WHEN** a track is selected, and the user selects Add point here
- **THEN** this track has a point at the place of the menu

#### Scenario: Point during an edit

- **WHEN** a line is in edit, and the user selects Add point here
- **THEN** the track in edit has the point, and the edit continues

#### Scenario: Point without a track

- **WHEN** no track is selected, and the user selects Add point here two times at different places
- **THEN** the list has one new track with two points, and its card shows `2 points` without a length

### Requirement: Hide and show all tracks

The header of the track list SHALL have an eye button. While at least one track of the list is visible, the button SHALL have the name `Hide all tracks` and SHALL hide all tracks of the list. While all tracks are hidden, the button SHALL show a crossed eye, SHALL have the name `Show all tracks` and SHALL show all tracks of the list. An empty list SHALL NOT have the button.

#### Scenario: Hide all tracks

- **WHEN** the list has a visible track and a hidden track, and the user presses `Hide all tracks`
- **THEN** all checkboxes are clear, the map shows no track line, and the button has the name `Show all tracks`

#### Scenario: No tracks

- **WHEN** the list is empty
- **THEN** the header of the list has no eye button

#### Scenario: Show all tracks

- **WHEN** all tracks are hidden and the user presses `Show all tracks`
- **THEN** all checkboxes are checked and the map shows each track

### Requirement: Description of a route in a link

«Share route…» SHALL open a dialog with the field «Description» (2000 characters at most) and the button «Copy link».
The button SHALL store the description in the track and SHALL give a link that carries it. The dialog SHALL NOT ask for
a sign-in. The track SHALL keep the description after a page reload.

#### Scenario: Link with a description

- **WHEN** the user writes a description in «Share route» and presses «Copy link»
- **THEN** the link opens the route with that description

#### Scenario: Description stays in the track

- **WHEN** the user opens «Share route» of the same track again, also after a page reload
- **THEN** the field has the description that the user wrote

### Requirement: One way to a link of a track

«Share route…» SHALL be the only menu item that gives a link to one track. The item SHALL be in the menu of the track in
the track list, in the «Share» menu of the track card and in the «Share track» menu of the editor. The item SHALL open
the same dialog in each place, and the link SHALL carry the photos that the dialog shows. The item SHALL NOT select the
track, SHALL NOT close the track list and SHALL NOT end the editing of the line.

#### Scenario: Share from the track list

- **WHEN** the list has two tracks and the user copies a link in «Share route…» of the menu of one of them
- **THEN** the link holds that track only, with its photos, and the track list stays open

#### Scenario: Share from the editor

- **WHEN** the line of a track is in editing and the user copies a link in «Share route…» of the menu «Share track»
- **THEN** the link holds the track with its photos, and the line stays in editing

### Requirement: Route panel of a link

A link `nktl=` to one visible track SHALL open the route panel in place of the top bar and the card. The panel SHALL show
the name, the length, the ascent, the time, the highest point, the description, the elevation profile and the waypoints.
A number that is not known SHALL NOT show. The description SHALL show as plain text with its line breaks. A link to
several tracks SHALL NOT open the panel.

#### Scenario: Link to one route

- **WHEN** a person opens a link to one track with a description and waypoints
- **THEN** the panel shows the name, the numbers, the description, the profile and the names of the waypoints

#### Scenario: Link to several tracks

- **WHEN** a person opens a link to two tracks
- **THEN** no panel shows, and the card of the first track shows

#### Scenario: HTML in a description

- **WHEN** the description has the text `<b>steep</b>`
- **THEN** the panel shows this text as it is

#### Scenario: Waypoint of the panel

- **WHEN** the person presses a waypoint in the panel
- **THEN** the map goes to that waypoint

### Requirement: Actions of the route panel

«Edit a copy» SHALL close the panel and start the edit of the line. «GPX» SHALL save the file, and «Copy link» SHALL copy a
link with the same description. The close button SHALL show the card of the track. The selection of another track SHALL
close the panel. «Show description» in the «More» menu of the card SHALL open the panel of a track with a description.

#### Scenario: Edit a copy

- **WHEN** the person presses «Edit a copy»
- **THEN** the panel closes and the line of the track is in editing

#### Scenario: Close and open again

- **WHEN** the person closes the panel of a route with a description
- **THEN** the card shows, and «Show description» in «More» opens the panel again

### Requirement: Place of the route panel

On a wide window the panel SHALL stand on the left over the map. On a phone it SHALL be a sheet at the bottom with three
heights: the title, about half of the window, and almost the full window; a drag or a press of its handle SHALL change
the height. The map SHALL show the full route in the part that the panel does not cover. The attribution of the map SHALL
stay visible. On a wide window the scale and the attribution SHALL stay at the left edge of the map, below the panel.

#### Scenario: Route next to the panel

- **WHEN** a person opens a link to one track on a wide window
- **THEN** the full line is on the map to the right of the panel

#### Scenario: Sheet on a phone

- **WHEN** a person opens a link to one track on a phone
- **THEN** the sheet covers about half of the window with the line above it, and a press of the handle changes its height

#### Scenario: Scale and attribution under a tall panel

- **WHEN** the content of the panel is taller than a wide window
- **THEN** the panel ends above the scale and the attribution, and both are at the left edge of the map

### Requirement: Short link to one route

«Copy link» of one track, of the dialog «Share route» and of the route panel SHALL give the address `/r/<key>` of the
site without other parameters. A link to several tracks SHALL stay the address of the app with `nktl=`. The search field
SHALL recognise `/r/<key>` as a link to a track.

#### Scenario: Link to one route is short

- **WHEN** the user presses «Copy link» of one track, and the storage answers `200`
- **THEN** the clipboard has `<origin>/r/<key>`

#### Scenario: Short link in the search

- **WHEN** the user pastes `https://trailroutine.com/r/<key>` in the search field
- **THEN** the list offers the import of this track

### Requirement: Choice of photos for a shared route

The "Share route" dialog SHALL look for photos of Wikimedia Commons 200 m or nearer to the line and SHALL show them, eight at most. The photos SHALL come from different parts of the line; when fewer than eight parts have a photo, other photos near the line SHALL take the free places. Each photo SHALL have a button that removes it. The link SHALL keep the photos that are left. The search SHALL NOT delay "Copy link", and a failure of the search SHALL NOT show an error.

#### Scenario: Author removes a photo

- **WHEN** the dialog shows the found photos, the author removes one and presses "Copy link"
- **THEN** the link has the other photos and does not have the removed one

#### Scenario: One good photo

- **WHEN** the search finds one photo
- **THEN** the dialog shows it and the link has it

#### Scenario: No good photo

- **WHEN** no photo near the line passes the choice
- **THEN** the dialog shows no photos and the link has none

#### Scenario: Photos near one place

- **WHEN** all good photos stand near one place of the line
- **THEN** the dialog shows them, eight at most, and two photos of one author from one spot count as one

#### Scenario: Commons does not answer

- **WHEN** Wikimedia Commons answers with an error
- **THEN** the dialog shows no error and "Copy link" gives a link without photos

#### Scenario: Photos were chosen before

- **WHEN** the author opens the dialog again for a track with chosen photos
- **THEN** the dialog shows these photos and sends no request to Wikimedia Commons

#### Scenario: Line changed after the choice

- **WHEN** the author changes the line of a track with chosen photos
- **THEN** the track loses the photos

### Requirement: Relevance of route photos

A new search for route photos SHALL take only photos that show a landscape, a trail, nature or a landmark. The app SHALL read the subject from the name of the file and from its categories on Wikimedia Commons, without the categories about the file, its author and its licence. A photo with a word for another subject, or without a word for a suitable one, SHALL be dropped. The free places SHALL stay empty when no more photos pass. Photos in links and saved tracks SHALL stay.

#### Scenario: Photo of another subject

- **WHEN** near the line there are photos of a museum item, a person, a room, an animal and one photo of a mountain
- **THEN** the dialog shows only the photo of the mountain

#### Scenario: Photo of a place on the route

- **WHEN** the name or the categories of a photo near the line say that it shows a mountain, a trail, a church or a castle
- **THEN** the dialog shows the photo

#### Scenario: Photo with words that do not say its subject

- **WHEN** the name of a photo is `DSC_0042` and its only category is a year in a city
- **THEN** the dialog does not show the photo

#### Scenario: Photo far from the line

- **WHEN** a photo of a valley stands more than 200 m from the line
- **THEN** the dialog does not show the photo

#### Scenario: Very narrow picture

- **WHEN** a panorama is more than 2.5 times wider than high
- **THEN** the dialog does not show the photo

#### Scenario: Near duplicates

- **WHEN** one author has the photos "Alp 01" and "Alp 02" less than 500 m apart
- **THEN** the dialog shows only one of them

### Requirement: Photos of a shared route

The route panel SHALL show the photos of the link as a row. A photo under the mouse or in focus SHALL have a dot on the map. A click SHALL open the photo in full size with its author, its licence, a link to its page on Wikimedia Commons and its distance from the start. The app SHALL load pictures only from Wikimedia hosts, whatever the link contains.

#### Scenario: Link with photos

- **WHEN** the user opens a link to a route with photos
- **THEN** the route panel shows the row "Photos nearby" with these photos

#### Scenario: Photo in full size

- **WHEN** the user clicks a photo of the row
- **THEN** the photo opens in full size with its author, its licence and its number in the row
- **AND** the arrow keys go to the next and the previous photo

#### Scenario: Place of a photo

- **WHEN** the user moves the mouse over a photo of the row
- **THEN** a dot on the map shows the place of the photo until the mouse leaves it

#### Scenario: Wrong photo data in a link

- **WHEN** a link has a photo with a wrong file name or coordinates
- **THEN** the app drops this photo and opens the route with the other photos
