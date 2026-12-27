## ADDED Requirements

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

## MODIFIED Requirements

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
