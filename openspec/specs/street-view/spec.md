# street-view Specification

## Purpose
Панорамы Google Street View в новом приложении клона: режим со слоем покрытия, поиск панорамы по клику, окно панорамы рядом с картой и состояние панорамы в адресе, совместимое со ссылками старого клиента.

## Requirements

### Requirement: Режим Street View

Кнопка Street View на карте и сочетание Alt+P SHALL включать и выключать режим Street View. Во включённом режиме SHALL показываться слой покрытия Google поверх слоёв карты и под треками. Выключение SHALL убирать покрытие и закрывать панораму.

#### Scenario: Включить режим

- **WHEN** пользователь нажимает кнопку Street View
- **THEN** кнопка нажата, на карте слой покрытия Street View над подложкой и оверлеями, треки над ним

#### Scenario: Выключить режим

- **WHEN** открыта панорама, и пользователь снова нажимает кнопку Street View
- **THEN** покрытие и панель панорамы пропадают

### Requirement: Панорама по клику

В режиме Street View клик по карте SHALL только искать ближайшую панораму в радиусе 24 пикселей экрана от точки клика и открывать её; если панорамы нет — ничего не менять. Клик, который занят редактором (рисование линии, выбор Join или Shortcut, постановка точки трека, точка редактируемой линии, открытое меню), SHALL NOT искать панораму. Линии и точки треков на такой клик SHALL NOT реагировать.

#### Scenario: Панорама найдена

- **WHEN** режим включён, и пользователь кликает рядом с дорогой с покрытием
- **THEN** открывается панель с панорамой ближайшей к клику точки, на карте метка панорамы

#### Scenario: Панорамы рядом нет

- **WHEN** режим включён, и пользователь кликает далеко от покрытия
- **THEN** панель не открывается, открытая панорама не меняется

#### Scenario: Рисование линии в режиме Street View

- **WHEN** режим включён, идёт рисование линии, и пользователь кликает по карте
- **THEN** в линию добавляется опорная точка, панорама не ищется

#### Scenario: Click on a track line

- **WHEN** the mode is on, and the user clicks a track line next to a road with coverage
- **THEN** the panorama opens, the track is not selected, and the map menu does not open

#### Scenario: Click during an edit

- **WHEN** the mode is on, a line is in edit without drawing, and the user clicks past the line
- **THEN** the panorama search starts, and the edit continues

### Requirement: Панель панорамы

Панорама SHALL открываться в панели под картой: в окне от 1200 px справа от открытого профиля высот, в более узком — над ним; кнопка профиля высот, атрибуция и тосты SHALL оставаться над ними. В панели SHALL быть кнопка закрытия; закрытие оставляет режим включённым. На карте SHALL быть метка позиции панорамы, повёрнутая по направлению взгляда; переход в другую точку панорамы SHALL сдвигать метку, а при уходе за край — карту.

#### Scenario: Направление взгляда

- **WHEN** пользователь поворачивает панораму на восток
- **THEN** метка на карте смотрит на восток

#### Scenario: Панорама и профиль высот

- **WHEN** в окне уже 1200 px открыт профиль высот, и пользователь открывает панораму
- **THEN** обе панели видны, панорама над профилем, кнопка профиля высот над панорамой

#### Scenario: Закрыть панораму

- **WHEN** пользователь закрывает панель панорамы
- **THEN** панель и метка пропадают, покрытие остаётся, следующий клик снова ищет панораму

#### Scenario: Panorama and profile in a wide window

- **WHEN** the window is 1200 px wide or wider, the elevation profile is open, and the user opens a panorama
- **THEN** the panels stand side by side with one height, the profile on the left

### Requirement: Street View в адресе

Режим и панорама SHALL записываться в адрес параметром старого клиента `n2=`: `_g` — режим включён, `_g/g/lat/lng/heading/pitch/zoom` — с открытой панорамой. Адрес с `n2=` и старым `n=lat/lng/heading/pitch/zoom` SHALL открывать режим и панораму; `n=` после чтения SHALL заменяться на `n2=`. Коды удалённых провайдеров и неверные значения SHALL NOT ломать загрузку. «Copy link» SHALL сохранять `n2=`.

#### Scenario: Ссылка с панорамой

- **WHEN** приложение открыто по адресу с `n2=_g/g/41.693000/44.780000/90.0/0.0/1.0`
- **THEN** режим включён, панорама открыта в этой точке, взгляд на восток

#### Scenario: Старая ссылка n=

- **WHEN** приложение открыто по адресу с `n=41.693000/44.780000/90.0/0.0/1.0`
- **THEN** открывается та же панорама, в адресе вместо `n=` — `n2=_g/g/…`

#### Scenario: Удалённый провайдер

- **WHEN** приложение открыто по адресу с `n2=_w` или `n2=wmc`
- **THEN** карта открывается без ошибок, режим Street View выключен

### Requirement: Maps JavaScript API по требованию

Maps JavaScript API SHALL загружаться только при первом поиске панорамы или открытии панорамы из адреса, а не при загрузке приложения и не при включении режима: слой покрытия — тайлы без API. Ошибка загрузки API SHALL давать тост `Street View is unavailable`.

#### Scenario: Режим без панорамы

- **WHEN** пользователь включает режим Street View и не кликает по карте
- **THEN** запросов к `maps.googleapis.com/maps/api/js` нет, тайлы покрытия запрашиваются

#### Scenario: API не загрузился

- **WHEN** загрузка Maps JavaScript API завершилась ошибкой, и пользователь кликает по карте в режиме
- **THEN** появляется тост `Street View is unavailable`, карта работает

### Requirement: Ключ Google в новом приложении

Новое приложение SHALL загружать Maps JavaScript API с ключом из переменной сборки `VITE_GOOGLE_MAPS_API_KEY`, а без неё — с пустым ключом. С пустым ключом панель панорамы SHALL показывать панораму в нормальных цветах без водяного знака и окна режима разработки Google, как старый клиент (capability `clone-hosting`, «Street View без ключа без режима разработки»); с ключом — как её рисует Google.

#### Scenario: Сборка без ключа

- **WHEN** приложение собрано без `VITE_GOOGLE_MAPS_API_KEY`
- **THEN** Maps JavaScript API запрашивается с пустым `key=`, правила режима без ключа применяются к панели панорамы

#### Scenario: Сборка с ключом

- **WHEN** приложение собрано с `VITE_GOOGLE_MAPS_API_KEY`
- **THEN** Maps JavaScript API запрашивается с этим ключом, правила режима без ключа не применяются

### Requirement: Panorama from the map menu

«Street View here» in the map menu SHALL turn on the Street View mode and search for the nearest panorama in 24 screen pixels, but not less than 50 m. If no panorama is there, the app SHALL show the notice `No Street View here`, and the mode SHALL stay on with its coverage.

#### Scenario: Panorama at the place

- **WHEN** the mode is off, and the user selects Street View here next to a road with coverage
- **THEN** the mode is on and the panorama panel is open

#### Scenario: No panorama at the place

- **WHEN** the user selects Street View here far from the coverage
- **THEN** the notice `No Street View here` shows, the coverage is on the map, and the panel is not open
