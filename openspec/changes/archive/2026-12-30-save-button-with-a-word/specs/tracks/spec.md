## MODIFIED Requirements

### Requirement: Параметр трека уходит из адреса

После загрузки параметр трека SHALL уходить из адреса, остальные параметры — оставаться на местах, как в старом клиенте. Если в адресе нет годного `m=`, карта SHALL показать загруженные треки целиком. Если загружен один трек, открывается страница маршрута (capability `route-page`), и `m=` в адресе появляется после «Add to tracks» или возврата к карте. Параметр трека, добавленный в адрес без перезагрузки, SHALL открываться так же.

#### Scenario: Ссылка без вида

- **WHEN** приложение открыто по адресу `#nktk=…&l=O` без `m=`, и пользователь нажимает «Add to tracks» на странице маршрута
- **THEN** карта показывает трек целиком, в адресе остаются `l=O` и новый `m=`, `nktk=` нет

#### Scenario: Ссылка вставлена в адрес

- **WHEN** в открытом приложении пользователь дописывает в адрес `&nktp=41.7/44.8/Tbilisi`
- **THEN** в списке появляется трек `Tbilisi`

### Requirement: Loaded track is selected

A track that a file or a search result adds SHALL become the selected track; of several added tracks, the first visible one. A link to one route SHALL open the page of the route (capability `route-page`), and the route SHALL become the selected track after `Add to tracks`. Tracks that the app restores from the last session SHALL NOT be selected.

#### Scenario: Track from a link

- **WHEN** the user opens a link with one track in the address (`nktk=`) and presses `Add to tracks` on the page of the route
- **THEN** the card of that track shows with its name and length

#### Scenario: Track from a file

- **WHEN** the user opens a file with a track
- **THEN** the card of that track shows

#### Scenario: Restored tracks

- **WHEN** the user comes back to the app that has saved tracks, with a plain address
- **THEN** the tracks are on the map and no card shows

### Requirement: Track card

The app SHALL show the card of the selected track over the map: the track name, the state of the track in the account (capability `account-interface`), the button «Close», the length, the ascent and the descent, and the actions `Edit`, `Profile`, `GPX`, `Share`, `More` and `Delete`. The map SHALL keep its place when the card shows after a click on a line. `Share` SHALL open the dialog «Share route» (capability `route-page`). A track with only points SHALL show their number.

#### Scenario: Numbers of the card

- **WHEN** the selected track is 1 km long and climbs 90 m without a descent
- **THEN** the card shows `1.00 km · ↑ 90 m · ↓ 0 m`

#### Scenario: Actions of the card

- **WHEN** the card of an own track shows
- **THEN** `Profile` opens the elevation profile of the track, `GPX` saves the file, `More` has `Add segment`, `Add point`, `Rename`, `Duplicate`, `Reverse`, the distance marks and `Save as KML`, and `Delete` removes the track with the notice «Track deleted»

### Requirement: Saved in this browser

The app SHALL tell the user where the tracks are stored: the text «Only in this browser» in the footer of the track list. The track card SHALL NOT have this text. The text SHALL show only while the autosave stores the tracks. The text SHALL NOT show to a signed-in user: the rows of the list mark the tracks that are in the account.

#### Scenario: Text in the list and not in the card

- **WHEN** a person is not signed in, the autosave works, a track is selected and the track list is open
- **THEN** the footer of the list has the text «Only in this browser», and the card does not have it

#### Scenario: Storage does not work

- **WHEN** the browser storage rejects the write of the tracks
- **THEN** the text «Only in this browser» does not show

#### Scenario: Signed-in user

- **WHEN** a signed-in user opens the track list with a track that is not in the account
- **THEN** the text «Only in this browser» does not show, and the row of the track has no mark of the account
