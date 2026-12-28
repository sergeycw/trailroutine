## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Меню «Share track»

Пока линия трека редактируется, рядом с «Finish editing» SHALL быть кнопка «Share track» с меню «Share route…», «Save as GPX», «Save as KML». Пункты SHALL делать то же, что одноимённые пункты меню трека в списке, для редактируемого трека и SHALL NOT заканчивать редактирование.

#### Scenario: Экспорт из редактора

- **WHEN** линия трека «Kazbek» редактируется и пользователь выбирает «Save as GPX» в меню «Share track»
- **THEN** скачивается `Kazbek.gpx` с линией трека, опорные точки линии видны

#### Scenario: Пункты меню Share track

- **WHEN** линия трека «Kazbek» редактируется и пользователь открывает меню «Share track»
- **THEN** в меню «Share route…», «Save as GPX», «Save as KML»; после закрытия меню линия остаётся в редактировании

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
