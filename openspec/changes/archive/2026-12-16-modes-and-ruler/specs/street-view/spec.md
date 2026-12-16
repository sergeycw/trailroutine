# street-view Delta

## MODIFIED Requirements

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
