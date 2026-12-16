## ADDED Requirements

### Requirement: Hint of the empty search bar

The hint under the empty search bar in focus SHALL have three lines with icons: a place or coordinates; a link to a map or a track, with the link sources; a track file. The line of the track file SHALL have the button `Open file`. The button SHALL open the file dialog and add the tracks of the selected files, as `Open file` of the track list.

#### Scenario: Open a file from the hint

- **WHEN** the user puts the cursor into the empty search bar, presses `Open file` in the hint and selects a GPX file
- **THEN** the track of the file is on the map and in the track list

## MODIFIED Requirements

### Requirement: Строка поиска

Верхняя строка SHALL показывать строку поиска с подсказкой `Search`; подсказка при наведении SHALL перечислять названия, координаты, ссылки на карты и треки. Поиск SHALL начинаться с 3 символов; короче — `Type at least 3 characters`. Alt+L SHALL ставить курсор в строку (пока линия редактируется или ставятся точки трека, строка занята их панелью), Escape — убирать результаты и возвращать фокус карте. Пустая строка в фокусе SHALL показывать подсказку.

#### Scenario: Короткий запрос

- **WHEN** пользователь вводит в строку поиска `ab`
- **THEN** запросов к поисковым сервисам нет, видна подсказка про 3 символа

#### Scenario: Горячая клавиша

- **WHEN** фокус на карте, и пользователь нажимает Alt+L
- **THEN** курсор стоит в строке поиска

#### Scenario: Подсказка в пустой строке

- **WHEN** пользователь ставит курсор в пустую строку поиска
- **THEN** под строкой видна подсказка с источниками ссылок на треки; после ввода текста её нет
