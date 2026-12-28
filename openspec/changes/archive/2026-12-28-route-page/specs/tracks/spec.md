## MODIFIED Requirements

### Requirement: Действия с треком

Для каждого трека SHALL быть доступны: переименовать, дублировать (копия с тем же названием, отрезками и точками), развернуть (каждый отрезок в обратном порядке точек), удалить, добавить отрезок (новый пустой, рисование линии начинается сразу), сохранить в GPX и KML (capability `track-files`). Ссылку на трек даёт страница маршрута (capability `route-page`). Разворот и дублирование SHALL сохранять разметку маршрута: какие отрезки между опорными точками проложены и с какой активностью.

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

### Requirement: Треки из старых ссылок

Новое приложение SHALL открывать треки из параметров адреса старого клиента: `nktk=` (строки версий 1–4, несколько через `/`), `nktl=` (ключи хранилища треков клона), `nktu=` (закодированные ссылки на треки, capability `track-files`), `nktp=` (точка `lat/lng/название`), `nktj=` (base64 JSON со списком треков, точек и ссылок). Цвет, видимость и флаг отметок расстояния из ссылки SHALL сохраняться в треке. Испорченный параметр SHALL давать сообщение об ошибке, а не падение приложения.

#### Scenario: Ссылка на хранилище

- **WHEN** приложение открыто по адресу `#nktl={key}`, и хранилище отвечает `200` со строкой треков
- **THEN** треки появляются в списке и на карте, `nktl=` уходит из адреса; если трек один, открыта его страница (capability `route-page`)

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

После загрузки параметр трека SHALL уходить из адреса, остальные параметры — оставаться на местах, как в старом клиенте. Если в адресе нет годного `m=`, карта SHALL показать загруженные треки целиком. Если загружен один трек, открывается его страница (capability `route-page`), и `m=` в адресе появляется после возврата к карте. Параметр трека, добавленный в адрес без перезагрузки, SHALL открываться так же.

#### Scenario: Ссылка без вида

- **WHEN** приложение открыто по адресу `#nktk=…&l=O` без `m=`, и пользователь закрывает страницу трека
- **THEN** карта показывает трек целиком, в адресе остаются `l=O` и новый `m=`, `nktk=` нет

#### Scenario: Ссылка вставлена в адрес

- **WHEN** в открытом приложении пользователь дописывает в адрес `&nktp=41.7/44.8/Tbilisi`
- **THEN** в списке появляется трек `Tbilisi`

### Requirement: Ссылка на треки после ответа хранилища

Перед ссылкой на треки приложение SHALL сохранять их в хранилище клона (`POST /track/{key}`, ключ — base64url от md5 тела, тело — строки `nktk` версии 4 через `/`) и SHALL отдавать ссылку только после ответа `200`. Ссылка на несколько треков SHALL содержать адрес приложения без `q=` и `r=` и с `nktl={key}`, на один трек — адрес его страницы (capability `route-page`). Ошибка хранилища SHALL давать `Error making link: …` без ссылки. Без треков SHALL показываться `No tracks to copy`.

#### Scenario: Ссылка готова

- **WHEN** пользователь нажимает «Copy link for all tracks», и хранилище отвечает `200`
- **THEN** ссылка с `nktl=` попадает пользователю (буфер обмена или окно со ссылкой) только после ответа хранилища, и по ней открываются те же треки

#### Scenario: Хранилище недоступно

- **WHEN** хранилище отвечает ошибкой или недоступно
- **THEN** показано `Error making link: …`, ссылки пользователь не получает

#### Scenario: Слишком большой трек

- **WHEN** хранилище отвечает `413`
- **THEN** показано `Error making link: track is too big`

### Requirement: Undo of a track removal

A removal of tracks from the track menu or the page of the track («Delete») or from the list menu («Delete all tracks», «Delete hidden tracks») SHALL show a notice with the button «Undo» for 7 s: «Track deleted» for one track, «N tracks deleted» for more. «Undo» SHALL put the removed tracks back at their places in the list, as they were, and SHALL close the notice. A leg that waited for the router SHALL be unrouted after «Undo». When no track is removed, the app SHALL NOT show the notice.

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

The app SHALL have at most one selected track. A click on a line of a track that is not in editing, and a click on a track name in the list, SHALL select the track and open its page (capability `route-page`). The map SHALL highlight the lines of the selected track. A click on the map past the track lines and the key Escape SHALL clear the selection when no page shows. The close of the page SHALL clear it too. A hidden track and a removed track SHALL NOT stay selected.

#### Scenario: Select a track on the map

- **WHEN** the list has the tracks A and B and the user clicks the line of B
- **THEN** the page of B shows, the line of B is highlighted, and no line is in editing

#### Scenario: Clear the selection

- **WHEN** a track is selected without its page and the user clicks the map past the track lines
- **THEN** no line is highlighted

#### Scenario: Escape clears the selection

- **WHEN** the page of a track shows and the user presses Escape
- **THEN** no page shows and no line is highlighted

#### Scenario: Select from the list

- **WHEN** the user clicks the name of a track in the list
- **THEN** the page of that track shows and the map shows the track

#### Scenario: Hidden track

- **WHEN** the user clears the visibility box of the selected track
- **THEN** no page shows

### Requirement: Loaded track is selected

A track that a link, a file or a search result adds SHALL become the selected track; of several added tracks, the first visible one. The page of the track SHALL open only when the load gives one visible track (capability `route-page`). Tracks that the app restores from the last session SHALL NOT be selected.

#### Scenario: Track from a link

- **WHEN** the user opens a link with the track in the address (`nktk=`)
- **THEN** the page of that track shows with its name and length

#### Scenario: Track from a file

- **WHEN** the user opens a file with a track
- **THEN** the page of that track shows

#### Scenario: Restored tracks

- **WHEN** the user comes back to the app that has saved tracks, with a plain address
- **THEN** the tracks are on the map and no page shows

### Requirement: Header of the profile panel

The header of the elevation profile panel SHALL show the track name, the numbers of the summary and, at its right end, the button `Close elevation profile`. The profile panel, the track list, the page of the track and the editor row SHALL show one length with the same number of decimals.

#### Scenario: Close the profile

- **WHEN** the elevation profile is open, and the user presses `Close elevation profile`
- **THEN** the profile panel closes

### Requirement: Кнопка профиля высот

Внизу карты по центру SHALL быть кнопка `Elevation profile`, пока редактируется трек с линиями и его профиль закрыт. Кнопка SHALL открывать профиль высот этого трека; пока он открыт, вместо кнопки SHALL быть шапка панели профиля. Чисел на кнопке нет: длина — в строке редактора. Профиль трека без правки — на его странице, а также по пункту меню трека в списке. У линейки кнопки нет.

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

### Requirement: Отметки расстояния

Пункт меню трека «Show distance marks» SHALL включать и выключать отметки расстояния вдоль каждого отрезка видимого трека: подпись `<км> km` от начала отрезка поперёк линии. Шаг SHALL быть наименьшим из 0.5, 1, 2, 5, 10, 20, 50 … 1000 км, при котором отметки на экране не ближе 15 мм, и меняться с зумом. У начала — `0 km`, у конца — длина отрезка; отметка ближе 7.5 мм экрана к концу SHALL убираться. Отметки видны и во время правки отрезка.

#### Scenario: Отметки на отрезке

- **WHEN** у трека отрезок 2.3 км, отметки включены, и шаг на этом зуме 0.5 км
- **THEN** на линии подписи `0 km`, `0.5 km`, `1 km`, `1.5 km`, `2 km` и `2.3 km`

#### Scenario: Зум меняет шаг

- **WHEN** пользователь отдаляет карту так, что 0.5 км на экране меньше 15 мм
- **THEN** шаг отметок становится крупнее, подписи не наезжают друг на друга

#### Scenario: Отметки в ссылке

- **WHEN** у трека включены отметки, и пользователь копирует ссылку на странице трека и открывает её
- **THEN** у открытого трека отметки включены

## REMOVED Requirements

### Requirement: Saved in this browser

**Reason**: The card goes away; only the track list has the text.
**Migration**: «Only in this browser in the track list» in this capability.

### Requirement: Меню «Share track»

**Reason**: The link of one route is on its page only; the editor row keeps the export of files.
**Migration**: «Export from the editor row» in this capability; «Share button» in `route-page`.

### Requirement: Track card

**Reason**: The page of a route takes the place of the card.
**Migration**: «Content of the page» and «Actions of the page» in `route-page`.

### Requirement: Source of the card numbers

**Reason**: The page always shows the elevation profile, so its numbers come from the profile.
**Migration**: «Content of the page» in `route-page`.

### Requirement: Description of a route in a link

**Reason**: The dialog «Share route» goes away; the author writes the description on the page.
**Migration**: «Description on the page» in `route-page`.

### Requirement: One way to a link of a track

**Reason**: The menus of one track have no link item; the page has «Share».
**Migration**: «Share button» in `route-page`.

### Requirement: Route panel of a link

**Reason**: The page of a route takes the place of the panel of a link.
**Migration**: «Page of a route», «Content of the page» and «Old links stay valid» in `route-page`.

### Requirement: Actions of the route panel

**Reason**: The page of a route takes the place of the panel of a link.
**Migration**: «Actions of the page» in `route-page`.

### Requirement: Place of the route panel

**Reason**: The page of a route takes the place of the panel of a link.
**Migration**: «Place of the page» in `route-page`.

### Requirement: Short link to one route

**Reason**: The short link is the address of the page.
**Migration**: «Address of the page», «Share button» and «Short link in the search» in `route-page`.

### Requirement: Choice of photos for a shared route

**Reason**: The dialog «Share route» goes away; the page finds the photos and the author removes the wrong ones there.
**Migration**: «Photos on the page» in `route-page`.

### Requirement: Relevance of route photos

**Reason**: The page finds the photos, not the dialog «Share route».
**Migration**: «Relevance of route photos» in `route-page`.

### Requirement: Photos of a shared route

**Reason**: The page of a route takes the place of the panel of a link.
**Migration**: «Photos on the page» in `route-page`.

## ADDED Requirements

### Requirement: Only in this browser in the track list

The footer of the track list SHALL have the text «Only in this browser» while the autosave stores the tracks. The text SHALL NOT show when each track of the list is saved in the account.

#### Scenario: Text in the list

- **WHEN** the autosave works and the track list is open
- **THEN** the footer of the list has the text «Only in this browser»

#### Scenario: Storage does not work

- **WHEN** the browser storage rejects the write of the tracks
- **THEN** the text «Only in this browser» does not show

### Requirement: Export from the editor row

While a line of a track is in editing, the button «Save track» next to «Finish editing» SHALL open a menu with «Save as GPX» and «Save as KML». The items SHALL do the same as the items of the track menu in the list, for the track in editing, and SHALL NOT end the edit.

#### Scenario: Экспорт из редактора

- **WHEN** a line of the track «Kazbek» is in editing and the user selects «Save as GPX» in the menu «Save track»
- **THEN** the browser saves `Kazbek.gpx` with the line of the track, and the waypoints of the line stay visible
