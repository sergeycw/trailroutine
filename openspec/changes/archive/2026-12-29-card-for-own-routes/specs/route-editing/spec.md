## MODIFIED Requirements

### Requirement: Начало и конец редактирования

Редактирование отрезка трека SHALL начинаться только кнопкой «Edit» карточки трека (capability `tracks`) или пунктом «Edit» меню трека в списке. Клик по линии вне редактирования SHALL открывать карточку трека. Клик по карте мимо линии, Escape без рисования или кнопка-галочка «Finish editing» SHALL заканчивать редактирование и открывать карточку трека. Отрезок, в котором после редактирования меньше двух точек, SHALL удаляться, а трек без отрезков и точек — вместе с ним.

#### Scenario: Начать редактирование

- **WHEN** карточка трека открыта и пользователь нажимает «Edit»
- **THEN** у линии видны опорные точки и панель редактирования с кнопками Undo, Redo и «Finish editing», карточки нет

#### Scenario: Клик по линии не начинает редактирование

- **WHEN** пользователь кликает по линии трека, которая не редактируется
- **THEN** открыта карточка этого трека, опорных точек и панели редактирования нет

#### Scenario: Закончить редактирование

- **WHEN** линия редактируется и пользователь кликает по карте мимо неё
- **THEN** опорные точки и панель редактирования исчезают, линия остаётся, открыта карточка этого трека

#### Scenario: Клик по линии другого трека

- **WHEN** линия трека A редактируется и пользователь кликает по линии трека B
- **THEN** редактирование A закончено, открыта карточка трека B

#### Scenario: Пустой новый трек

- **WHEN** пользователь создал «New track» и нажал Escape дважды, не поставив двух точек
- **THEN** трека нет в списке

### Requirement: Ожидание прокладки в верхней строке

Пока у любого трека есть отрезок, который считается, верхняя строка SHALL показывать ожидание: в строке редактора — кнопка прокладки, после конца правки линии — кнопка `Tracks`; в панели точек трека ожидания нет. Подсказка кнопки прокладки SHALL говорить, что маршрут считается, если роутер доступен и движок не загружается: их подсказки важнее. С ответом роутера и с ошибкой прокладки ожидание SHALL исчезать.

#### Scenario: Ожидание в строке редактора

- **WHEN** отрезок отправлен на прокладку и ответа ещё нет
- **THEN** кнопка прокладки в строке редактора показывает ожидание, её подсказка — «Routing: Hiking. Calculating route»

#### Scenario: Ожидание, пока движок загружается

- **WHEN** отрезок ждёт в очереди движка, который ещё загружается
- **THEN** кнопка прокладки показывает ожидание, подсказка — «Routing: Hiking. BRouter engine is loading»

#### Scenario: Прокладку выключили во время ожидания

- **WHEN** пользователь выбрал «Off», а отрезок, отправленный раньше, ещё считается
- **THEN** кнопка прокладки показывает ожидание, подсказка — «Routing is off. Calculating route»

#### Scenario: Ожидание после конца правки

- **WHEN** пользователь нажал `Finish editing`, а ответа ещё нет
- **THEN** кнопка `Tracks` показывает ожидание

#### Scenario: Ответ снимает ожидание

- **WHEN** роутер ответил после `Finish editing`
- **THEN** кнопка `Tracks` больше не показывает ожидание

#### Scenario: Ошибка снимает ожидание

- **WHEN** роутер ответил, что маршрут не найден
- **THEN** кнопка прокладки в строке редактора больше не показывает ожидание, подсказка — «Routing: Hiking»

### Requirement: Route numbers in the markup

The numbers of a routed leg SHALL stay in the route markup: they SHALL survive a page reload and the link of the route. A link of a track without route numbers SHALL be the same string as before. An operation that splits or reverses a routed leg without a new request SHALL remove the numbers of that leg.

#### Scenario: Numbers after a reload

- **WHEN** a routed track with numbers is saved and the page reloads
- **THEN** the card of the track shows the same ascent and descent, without a request to the elevation API

#### Scenario: Numbers in a link

- **WHEN** a routed track with numbers is opened by its link
- **THEN** the page of the route shows the same time, and after `Save` the card shows the same ascent and descent

#### Scenario: Link without numbers

- **WHEN** no routed leg of a track has numbers
- **THEN** the track string has no field for them

#### Scenario: Reverse drops the numbers

- **WHEN** the user reverses a routed track with numbers
- **THEN** the track has no route numbers, and its card takes the ascent and the descent from the elevation API

### Requirement: Download after an edit

The editor row SHALL have no download of the track. After the end of an edit, the app SHALL show the card of the track with the button `GPX`, for a new track and for a track that existed before.

#### Scenario: Download after a new track

- **WHEN** the user draws a new track with two points and presses «Finish editing»
- **THEN** the editor row had no button of a download, and `GPX` of the track is visible

#### Scenario: Download after an edit

- **WHEN** the user edits a track that existed before, presses «Finish editing» and then `GPX`
- **THEN** the browser saves `<name of the track>.gpx`
