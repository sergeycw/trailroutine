# track-files

## ADDED Requirements

### Requirement: Name of an imported track

A track from a local file, from a file in a ZIP, or from a direct link to a file in the search box SHALL get the first useful name from this list:

1. the name of the lines in the file (`trk`, `rte`, a Placemark with a line), if all lines have the same name;
2. the name of the whole file (`metadata` or the root in GPX, the root `Document` or `Folder` in KML, `doc.kml` in KMZ);
3. the file name after cleaning.

#### Scenario: Name inside the file

- **WHEN** the user opens `2025-10-10_2625872891_National Park Sabaduri - komoot.gpx` with one track `Omalo to Dochu`
- **THEN** the name of the track in the list is `Omalo to Dochu`

#### Scenario: Several lines

- **WHEN** a GPX has the tracks `Day 1` and `Day 2` and the name `Tusheti` in `metadata`
- **THEN** the name of the track is `Tusheti`

#### Scenario: Files in an archive

- **WHEN** the user opens a ZIP with `трек.gpx` and `track.plt` without names inside
- **THEN** the tracks are `трек` and `track`

### Requirement: Useful name inside a file

A name inside a file SHALL NOT count if it is empty, has no letters and no emoji, is a date with a time, or is a default name of a program (`Track 1`, `ACTIVE LOG`, `Untitled Path`). White space and line breaks in the name SHALL become one space, and a known extension at the end SHALL go away.

#### Scenario: Technical name

- **WHEN** the only name inside `Omalo.gpx` is `2012-05-09 19:09:20 Auto`
- **THEN** the name of the track is `Omalo`

#### Scenario: Saved file of an imported track

- **WHEN** the name inside the file has a line break and the user saves the track in GPX
- **THEN** the name of the saved file has a space instead of the line break

### Requirement: Cleaning of a file name

The cleaning SHALL remove the folders of an archive, a known extension, a date `YYYY-MM-DD` and then an id of 6 or more digits with `_` at the start, and ` - komoot` at the end. The date and the id SHALL stay if no useful text with letters remains without them. `_` SHALL become a space only if the name has no spaces.

#### Scenario: File name without a name inside

- **WHEN** the user opens `2025-10-10_2625872891_National Park Sabaduri - komoot.gpx` without a name inside
- **THEN** the name of the track is `National Park Sabaduri`

#### Scenario: File name of digits only

- **WHEN** the user opens `2025-10-10_2625872891.gpx` without a name inside
- **THEN** the name of the track is `2025-10-10 2625872891`

### Requirement: Where the file name stays

Saved tracks, tracks from shared links and from `nktu` and `nktj` links SHALL keep their names. Messages about a file SHALL have the real file name.

#### Scenario: Message about a file

- **WHEN** the file `2025-10-10_Omalo.gpx` is corrupt
- **THEN** the message has the name `2025-10-10_Omalo.gpx`

#### Scenario: Links of the old client keep the file name

- **WHEN** a link has `nktu` with the address of a GPX
- **THEN** the name of the track is the file name from the address

## MODIFIED Requirements

### Requirement: Импорт файлов треков

Новое приложение SHALL открывать файлы треков кнопкой выбора файлов (несколько сразу) и перетаскиванием на карту. Формат SHALL определяться по содержимому, а не по расширению. Название трека — по требованию «Name of an imported track»; для трека OSM — название из файла. Карта SHALL переходить так, чтобы треки файла были видны целиком, если в это время не редактируется линия.

#### Scenario: Открыть GPX

- **WHEN** пользователь открывает GPX с двумя сегментами трека и двумя точками
- **THEN** в списке появляется трек с названием по требованию «Name of an imported track», двумя отрезками и двумя точками с их названиями

#### Scenario: Файл перетащили на карту

- **WHEN** пользователь перетаскивает файл KML на карту
- **THEN** трек из файла появляется в списке

#### Scenario: Карта показывает трек из файла

- **WHEN** пользователь открывает файл с треком, которого не видно на карте
- **THEN** карта переходит так, что трек виден целиком

### Requirement: Импорт по ссылке

Новое приложение SHALL открывать треки по ссылке, вставленной в строку поиска (спека `map-search`, «Ссылки на треки в поиске»); отдельного поля ссылки в списке треков нет. Запросы к внешним сайтам SHALL идти через CORS-прокси клона. Приватный, удалённый или несуществующий трек сервиса SHALL давать сообщение с причиной, если сервис её сообщает. Импорт Strava, Garmin Connect и Wikiloc SHALL NOT поддерживаться.

#### Scenario: Приватная тренировка Sports Tracker

- **WHEN** Sports Tracker отвечает `403` на данные тренировки
- **THEN** показано `Sports Tracker user disabled viewing this activity`, трек не добавлен

#### Scenario: Файл по ссылке

- **WHEN** пользователь вставляет в строку поиска прямую ссылку на GPX и выбирает результат
- **THEN** файл скачивается через прокси клона и открывается, название трека — как у файла с диска (требование «Name of an imported track»)
