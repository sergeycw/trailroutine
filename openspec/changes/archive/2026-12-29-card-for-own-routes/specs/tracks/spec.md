## ADDED Requirements

### Requirement: Track card

The app SHALL show the card of the selected track over the map: the track name, the bookmark of the account, the button «Close», the length, the ascent and the descent, and the actions `Edit`, `Profile`, `GPX`, `Share`, `More` and `Delete`. The map SHALL keep its place when the card shows after a click on a line. `Share` SHALL open the dialog «Share route» (capability `route-page`). A track with only points SHALL show their number.

#### Scenario: Numbers of the card

- **WHEN** the selected track is 1 km long and climbs 90 m without a descent
- **THEN** the card shows `1.00 km · ↑ 90 m · ↓ 0 m`

#### Scenario: Actions of the card

- **WHEN** the card of an own track shows
- **THEN** `Profile` opens the elevation profile of the track, `GPX` saves the file, `More` has `Add segment`, `Add point`, `Rename`, `Duplicate`, `Reverse`, the distance marks and `Save as KML`, and `Delete` removes the track with the notice «Track deleted»


### Requirement: Place of the track card

On a wide window the card SHALL be under the top bar, above the track list. On a phone the card SHALL be at the bottom of the map, its actions SHALL be in one line, and the buttons and the attribution of the map SHALL be above it.

#### Scenario: Card on a phone

- **WHEN** a track is selected in a window of 390×844
- **THEN** the card is 12 px from the bottom of the window, its six actions are in one line, and the attribution of the map is above the card

### Requirement: States of the track card

The card SHALL NOT show while a line is in editing, while track points are added and while the page of a route is open. Without elevation data the card SHALL show the length without the ascent. While a leg waits for the router, the length SHALL have the sign «≈», and `Share` SHALL be disabled.

#### Scenario: No elevation data

- **WHEN** the elevation service does not respond
- **THEN** the card shows the length only and no error

#### Scenario: Card after the end of an edit

- **WHEN** the user draws a new track and presses «Finish editing»
- **THEN** the card of that track shows with its length

### Requirement: Source of the card numbers

For a track whose every leg has the numbers of the router, the ascent and the descent of the track card SHALL come from the router, and the card SHALL NOT send a request to the elevation API. For another track they SHALL come from the elevation API. While the elevation profile of the full track is open, the card and the editor row SHALL show the ascent of the profile.

#### Scenario: Numbers of a routed track

- **WHEN** each leg of the selected track is routed, with 600 m of ascent and 431 m of descent in total
- **THEN** the card shows `↑ 600 m · ↓ 431 m` after the length, and the app sends no request to the elevation API

#### Scenario: Track with a straight leg

- **WHEN** one leg of the selected track is straight
- **THEN** the card shows the ascent and the descent of the elevation API

#### Scenario: Open profile

- **WHEN** the user opens the elevation profile of a routed track
- **THEN** the card shows the ascent and the descent of the profile

### Requirement: Saved in this browser

The app SHALL tell the user where the tracks are stored: the text «Only in this browser» in the track card, and in the footer of the track list when no card shows. The text SHALL show only while the autosave stores the tracks. The text SHALL NOT show in the card of a track that is saved in the account, and SHALL NOT show in the footer when each track of the list is saved in the account.

#### Scenario: Text in the card and in the list

- **WHEN** the autosave works and a track is selected
- **THEN** the card has the text «Only in this browser» one time on the screen; after the selection is cleared, the footer of the open track list has it

#### Scenario: Storage does not work

- **WHEN** the browser storage rejects the write of the tracks
- **THEN** the text «Only in this browser» does not show

## MODIFIED Requirements

### Requirement: Действия с треком

Для каждого трека SHALL быть доступны: переименовать, дублировать (копия с тем же названием, отрезками и точками), развернуть (каждый отрезок в обратном порядке точек), удалить, добавить отрезок (новый пустой, рисование линии начинается сразу), сохранить в GPX и KML (capability `track-files`). Ссылку на трек даёт диалог «Share route» (capability `route-page`). Разворот и дублирование SHALL сохранять разметку маршрута: какие отрезки между опорными точками проложены и с какой активностью.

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

### Requirement: Параметр трека уходит из адреса

После загрузки параметр трека SHALL уходить из адреса, остальные параметры — оставаться на местах, как в старом клиенте. Если в адресе нет годного `m=`, карта SHALL показать загруженные треки целиком. Если загружен один трек, открывается страница маршрута (capability `route-page`), и `m=` в адресе появляется после «Save» или возврата к карте. Параметр трека, добавленный в адрес без перезагрузки, SHALL открываться так же.

#### Scenario: Ссылка без вида

- **WHEN** приложение открыто по адресу `#nktk=…&l=O` без `m=`, и пользователь нажимает «Save» на странице маршрута
- **THEN** карта показывает трек целиком, в адресе остаются `l=O` и новый `m=`, `nktk=` нет

#### Scenario: Ссылка вставлена в адрес

- **WHEN** в открытом приложении пользователь дописывает в адрес `&nktp=41.7/44.8/Tbilisi`
- **THEN** в списке появляется трек `Tbilisi`

### Requirement: Отметки расстояния

Пункт меню трека «Show distance marks» SHALL включать и выключать отметки расстояния вдоль каждого отрезка видимого трека: подпись `<км> km` от начала отрезка поперёк линии. Шаг SHALL быть наименьшим из 0.5, 1, 2, 5, 10, 20, 50 … 1000 км, при котором отметки на экране не ближе 15 мм, и меняться с зумом. У начала — `0 km`, у конца — длина отрезка; отметка ближе 7.5 мм экрана к концу SHALL убираться. Отметки видны и во время правки отрезка.

#### Scenario: Отметки на отрезке

- **WHEN** у трека отрезок 2.3 км, отметки включены, и шаг на этом зуме 0.5 км
- **THEN** на линии подписи `0 km`, `0.5 km`, `1 km`, `1.5 km`, `2 km` и `2.3 km`

#### Scenario: Зум меняет шаг

- **WHEN** пользователь отдаляет карту так, что 0.5 км на экране меньше 15 мм
- **THEN** шаг отметок становится крупнее, подписи не наезжают друг на друга

#### Scenario: Отметки в ссылке

- **WHEN** у трека включены отметки, пользователь копирует ссылку в диалоге «Share route», и её открывает другой человек
- **THEN** у открытого трека отметки включены

### Requirement: Undo of a track removal

A removal of tracks from the track menu or the track card («Delete») or from the list menu («Delete all tracks», «Delete hidden tracks») SHALL show a notice with the button «Undo» for 7 s: «Track deleted» for one track, «N tracks deleted» for more. «Undo» SHALL put the removed tracks back at their places in the list, as they were, and SHALL close the notice. A leg that waited for the router SHALL be unrouted after «Undo». When no track is removed, the app SHALL NOT show the notice.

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

### Requirement: Selected track

The app SHALL have at most one selected track. A click on a line of a track that is not in editing, and a click on a track name in the list, SHALL select the track and show its card («Track card»); it SHALL NOT open the page of the route. The map SHALL highlight the lines of the selected track. A click on the map past the track lines, the key Escape and the button «Close» of the card SHALL clear the selection. A hidden track and a removed track SHALL NOT stay selected.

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

A track that a file or a search result adds SHALL become the selected track; of several added tracks, the first visible one. A link to one route SHALL open the page of the route (capability `route-page`), and the route SHALL become the selected track after `Save`. Tracks that the app restores from the last session SHALL NOT be selected.

#### Scenario: Track from a link

- **WHEN** the user opens a link with one track in the address (`nktk=`) and presses `Save` on the page of the route
- **THEN** the card of that track shows with its name and length

#### Scenario: Track from a file

- **WHEN** the user opens a file with a track
- **THEN** the card of that track shows

#### Scenario: Restored tracks

- **WHEN** the user comes back to the app that has saved tracks, with a plain address
- **THEN** the tracks are on the map and no card shows

### Requirement: Header of the profile panel

The header of the elevation profile panel SHALL show the track name, the numbers of the summary and, at its right end, the button `Close elevation profile`. The profile panel, the track list, the track card, the page of a route and the editor row SHALL show one length with the same number of decimals.

#### Scenario: Close the profile

- **WHEN** the elevation profile is open, and the user presses `Close elevation profile`
- **THEN** the profile panel closes

## REMOVED Requirements

### Requirement: Only in this browser in the track list

**Reason**: The card of the track has the text again.

**Migration**: «Saved in this browser» has the rules for the card and for the footer of the list.
