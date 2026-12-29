# track-files Specification

## Purpose
Импорт треков нового приложения из файлов (GPX, KML, KMZ, GeoJSON, Ozi, ZIP) и по ссылкам на внешние сервисы через CORS-прокси клона, экспорт треков в файлы.

## Requirements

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

### Requirement: Форматы файлов треков

Импорт SHALL понимать: GPX (треки, маршруты `rte`, точки `wpt`), KML (`LineString`, `gx:Track`, точки `Placemark`), KMZ (все `.kml` архива с `doc.kml`), GeoJSON (`LineString`, `MultiLineString`, `Point`), Ozi Explorer (`plt` — трек, `rte` — маршрут, `wpt` — точки), ZIP с файлами любых из этих форматов.

#### Scenario: Архив с несколькими файлами

- **WHEN** пользователь открывает ZIP с GPX и PLT внутри
- **THEN** в списке появляется по треку на каждый файл архива

### Requirement: Кодировки файлов треков

Текст GPX и KML SHALL читаться в кодировке из объявления XML (по умолчанию UTF-8), названия точек Ozi `wpt` — в Windows-1251, имена файлов в ZIP — в CP866, если архив не помечает их как UTF-8.

#### Scenario: Кириллица в Windows-1251

- **WHEN** пользователь открывает GPX с `encoding="windows-1251"` или Ozi `wpt` с кириллицей в названиях точек
- **THEN** названия читаются без искажений

### Requirement: Сообщение об ошибке источника

Если файл или ссылку не удалось прочитать полностью, новое приложение SHALL открывать то, что прочиталось, и показывать сообщение старого клиента: `File "{name}" is corrupt`, `File "{name}" has unsupported format or is badly corrupt`, `Could not download file from url "{name}"` или `"{name}" is not of supported URL type`. К тексту SHALL добавляться `, no data could be loaded`, если данных нет, иначе `, loaded data can be invalid or incomplete`.

#### Scenario: Неизвестный формат

- **WHEN** пользователь открывает файл, который не является ни одним из форматов
- **THEN** показано `File "{name}" has unsupported format or is badly corrupt, no data could be loaded`, трек не добавлен

#### Scenario: Испорченный трек

- **WHEN** в GPX у части точек нет координат
- **THEN** точки до испорченной открываются, показано сообщение `… is corrupt, loaded data can be invalid or incomplete`

### Requirement: Источник без данных

Файл или ссылка без отрезков и точек и без ошибки SHALL давать сообщение `No data could be loaded from file "{name}". File is empty or contains only unsupported data.` и SHALL NOT добавлять трек.

#### Scenario: Пустой GPX

- **WHEN** пользователь открывает GPX без треков и точек
- **THEN** показано сообщение о пустом файле, список не меняется

### Requirement: Импорт по ссылке

Новое приложение SHALL открывать треки по ссылке, вставленной в строку поиска (спека `map-search`, «Ссылки на треки в поиске»); отдельного поля ссылки в списке треков нет. Запросы к внешним сайтам SHALL идти через CORS-прокси клона. Приватный, удалённый или несуществующий трек сервиса SHALL давать сообщение с причиной, если сервис её сообщает. Импорт Strava, Garmin Connect и Wikiloc SHALL NOT поддерживаться.

#### Scenario: Приватная тренировка Sports Tracker

- **WHEN** Sports Tracker отвечает `403` на данные тренировки
- **THEN** показано `Sports Tracker user disabled viewing this activity`, трек не добавлен

#### Scenario: Файл по ссылке

- **WHEN** пользователь вставляет в строку поиска прямую ссылку на GPX и выбирает результат
- **THEN** файл скачивается через прокси клона и открывается, название трека — как у файла с диска (требование «Name of an imported track»)

### Requirement: Источники ссылок

Импорт по ссылке SHALL понимать: линейку Яндекс Карт (параметр `rl=`, без запросов в сеть), трек OSM (`openstreetmap.org/user/…/traces/{id}`), тренировку Sports Tracker (`sports-tracker.com/workout/…/{id}`), трек Tracedetrail (`tracedetrail.*/…/trace/{id}`, `…/iframe/{id}`), ссылку nakarte с параметрами треков (`nktk`, `nktl`, `nktu`, `nktp`, `nktj`) и `track://`, любой файл трека по `http(s)` (формат по содержимому).

#### Scenario: Трек OSM

- **WHEN** пользователь вставляет ссылку на публичный трек OSM
- **THEN** трек скачивается через прокси клона и открывается с названием из файла

#### Scenario: Линейка Яндекса

- **WHEN** пользователь вставляет ссылку Яндекс Карт с `rl=`
- **THEN** открывается трек `Yandex ruler` без запросов в сеть

### Requirement: GPX с высотами

«Save as GPX» SHALL добавлять каждой точке отрезков и каждой точке трека `<ele>` — высоту из API высот с одним знаком после точки; точка, на которую API ответил `NULL`, остаётся без `<ele>`. Ошибка сети или ответ не `200` SHALL давать тот же GPX без `<ele>` и без сообщения. Пустой трек SHALL давать `Track is empty, nothing to save` без запросов. Отдельного пункта «with elevation» в меню нет.

#### Scenario: Сохранить с высотами

- **WHEN** пользователь сохраняет в GPX трек с отрезком из трёх точек и одной точкой трека
- **THEN** в файле у трёх `trkpt` и у `wpt` есть `<ele>` с высотами, которые вернул API, координаты — как в обычном GPX

#### Scenario: Точка без данных

- **WHEN** API ответил `NULL` на одну точку отрезка
- **THEN** у этой `trkpt` нет `<ele>`, у остальных есть

#### Scenario: Сервис недоступен

- **WHEN** запрос высот при сохранении в GPX упал ошибкой сети
- **THEN** сохраняется GPX без `<ele>`, сообщения нет

### Requirement: Экспорт трека

Трек SHALL сохраняться в GPX 1.1 пунктом «Save as GPX» (отрезки — `trkseg`, точки — `wpt`) и в KML 2.2 пунктом «Save as KML» (отрезки — `LineString`, точки — `Point`) в UTF-8, координаты с шестью знаками. Отрезок, пересекающий меридиан 180°, SHALL делиться на два у меридиана. Пустой трек SHALL давать `Track is empty, nothing to save` вместо файла.

#### Scenario: Сохранить в GPX

- **WHEN** пользователь сохраняет трек с отрезками и точками в GPX и открывает файл снова
- **THEN** открывается трек с теми же отрезками и точками (координаты до шести знаков)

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
