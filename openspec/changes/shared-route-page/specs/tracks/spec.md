## ADDED Requirements

### Requirement: Description of a route in a link

«Share route…» in the «Share» menu of the track card SHALL open a dialog with the field «Description» (2000 characters
at most) and the button «Copy link». The button SHALL store the description in the track and SHALL give a link that
carries it. The dialog SHALL NOT ask for a sign-in. The track SHALL keep the description after a page reload. An empty
description SHALL give the same link as «Copy link for track».

#### Scenario: Link with a description

- **WHEN** the user writes a description in «Share route» and presses «Copy link»
- **THEN** the link opens the route with that description

#### Scenario: Description stays in the track

- **WHEN** the user opens «Share route» of the same track again, also after a page reload
- **THEN** the field has the description that the user wrote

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

«Edit a copy» SHALL close the panel and start the edit of the line. «GPX» SHALL save the file, and «Share» SHALL copy a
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
stay visible.

#### Scenario: Route next to the panel

- **WHEN** a person opens a link to one track on a wide window
- **THEN** the full line is on the map to the right of the panel

#### Scenario: Sheet on a phone

- **WHEN** a person opens a link to one track on a phone
- **THEN** the sheet covers about half of the window with the line above it, and a press of the handle changes its height

## MODIFIED Requirements

### Requirement: Ссылка на треки после ответа хранилища

«Copy link» SHALL сначала сохранять треки в хранилище клона (`POST /track/{key}`, ключ — base64url от md5 тела, тело — строки `nktk` версии 4 через `/`) и SHALL отдавать ссылку `nktl={key}` пользователю только после ответа `200`. Ссылка SHALL содержать текущий адрес приложения без `q=` и `r=` и с `nktl=`. Ссылка на один трек SHALL быть и без `m=`. Ошибка хранилища SHALL давать сообщение `Error making link: …` без ссылки; ответ `413` — `Error making link: track is too big`. Без треков SHALL показываться `No tracks to copy`.

#### Scenario: Ссылка готова

- **WHEN** пользователь нажимает «Copy link for all tracks», и хранилище отвечает `200`
- **THEN** ссылка с `nktl=` попадает пользователю (буфер обмена или окно со ссылкой) только после ответа хранилища, и по ней открываются те же треки

#### Scenario: Хранилище недоступно

- **WHEN** хранилище отвечает ошибкой или недоступно
- **THEN** показано `Error making link: …`, ссылки пользователь не получает

#### Scenario: Слишком большой трек

- **WHEN** хранилище отвечает `413`
- **THEN** показано `Error making link: track is too big`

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
- **THEN** the menu has «Share route…», «Save as GPX», «Save as KML» and «Copy link for track»; «Profile» opens the elevation profile of the track, and «Delete» removes the track with the notice «Track deleted»

#### Scenario: Card after the end of an edit

- **WHEN** the user draws a new track and presses «Finish editing»
- **THEN** the card of that track shows with its length
