## ADDED Requirements

### Requirement: Name field at the point

A new track point and Rename SHALL open a name field at the point on the map, without a dialog. The field SHALL have the presets Water, Camp, Pass and Hut: a click on a preset saves this name. Enter, the check button and a click outside SHALL save the typed name, Escape SHALL keep the previous name. The field SHALL follow the point when the map moves. While the user adds points, a click on the map SHALL save the name and put the next point; in other modes it SHALL only close the field.

#### Scenario: Preset

- **WHEN** the user adds a point and clicks the preset Water
- **THEN** the point has the name `Water`, and the field is closed

#### Scenario: Next point without a confirmation

- **WHEN** the user adds points, types `Camp` and clicks the map at another place
- **THEN** the first point has the name `Camp`, and the field is open at the second point

#### Scenario: Escape in the field

- **WHEN** the user types a name for the point `001` and presses Escape
- **THEN** the point keeps the name `001`, and the field is closed

#### Scenario: Click outside during an edit

- **WHEN** a line is in edit without drawing, the name field is open, and the user clicks the empty map
- **THEN** the name is saved, the field is closed, and the edit continues

### Requirement: Point from the map menu

«Add point here» in the map menu SHALL put a track point at this place and open its name field. The point SHALL go to the track in edit, else to the selected track, else to a new track, which SHALL become selected. The new track SHALL get its name from the nearest place, or from the date when no place is near: «Omalo, points».

#### Scenario: Point in the selected track

- **WHEN** a track is selected, and the user selects Add point here
- **THEN** this track has a point at the place of the menu

#### Scenario: Point during an edit

- **WHEN** a line is in edit, and the user selects Add point here
- **THEN** the track in edit has the point, and the edit continues

#### Scenario: Point without a track

- **WHEN** no track is selected, and the user selects Add point here two times at different places
- **THEN** the list has one new track with two points, and its card shows `2 points` without a length

## MODIFIED Requirements

### Requirement: Меню точки трека

Клик по точке видимого трека SHALL открывать меню с её названием и пунктами Rename (поле названия у точки, пустое название допустимо), Move (следующий клик по карте переносит точку, Escape отменяет), Copy coordinates (в буфер обмена `широта долгота` в градусах с пятью знаками, долгота в пределах ±180) и Delete. При рисовании линии клик по точке трека SHALL ставить опорную точку, а не открывать меню.

#### Scenario: Переименовать точку

- **WHEN** пользователь выбирает Rename у точки `001` и вводит `Pass`
- **THEN** на карте и в ссылке у точки название `Pass`

#### Scenario: Переместить точку

- **WHEN** пользователь выбирает Move у точки и кликает по карте в другом месте
- **THEN** точка стоит в месте клика

#### Scenario: Скопировать координаты

- **WHEN** пользователь выбирает Copy coordinates у точки 41.6912345, 44.7812345
- **THEN** в буфере обмена `41.69123 44.78123`

#### Scenario: Удалить точку

- **WHEN** пользователь выбирает Delete у одной из двух точек трека
- **THEN** у трека одна точка, и после перезагрузки страницы — тоже
