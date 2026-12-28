## MODIFIED Requirements

### Requirement: Начало и конец редактирования

Редактирование отрезка трека SHALL начинаться только кнопкой «Edit» страницы трека (capability `route-page`) или пунктом «Edit» меню трека в списке. Клик по линии вне редактирования SHALL открывать страницу трека. Клик по карте мимо линии, Escape без рисования или кнопка-галочка «Finish editing» SHALL заканчивать редактирование и открывать страницу трека. Отрезок, в котором после редактирования меньше двух точек, SHALL удаляться, а трек без отрезков и точек — вместе с ним.

#### Scenario: Начать редактирование

- **WHEN** страница трека открыта и пользователь нажимает «Edit»
- **THEN** у линии видны опорные точки и панель редактирования с кнопками Undo, Redo и «Finish editing», страницы нет

#### Scenario: Клик по линии не начинает редактирование

- **WHEN** пользователь кликает по линии трека, которая не редактируется
- **THEN** открыта страница этого трека, опорных точек и панели редактирования нет

#### Scenario: Закончить редактирование

- **WHEN** линия редактируется и пользователь кликает по карте мимо неё
- **THEN** опорные точки и панель редактирования исчезают, линия остаётся, открыта страница этого трека

#### Scenario: Клик по линии другого трека

- **WHEN** линия трека A редактируется и пользователь кликает по линии трека B
- **THEN** редактирование A закончено, открыта страница трека B

#### Scenario: Пустой новый трек

- **WHEN** пользователь создал «New track» и нажал Escape дважды, не поставив двух точек
- **THEN** трека нет в списке

### Requirement: Меню опорной точки и линии

Правый клик по опорной точке или по линии редактируемого трека, а на сенсорном экране долгое нажатие SHALL открывать меню в этом месте. Правый клик или долгое нажатие по линии трека, который не редактируется, SHALL выбирать трек без меню и без редактирования. Меню точки: Cut (кроме крайних), Join (только крайние), Reverse, Shortcut, Delete point, Delete segment, New track from segment, Show elevation profile for segment. Меню линии — то же без Join и Delete point.

#### Scenario: Меню средней точки

- **WHEN** пользователь кликает правой кнопкой по средней опорной точке редактируемой линии
- **THEN** открывается меню с пунктами Cut, Reverse, Shortcut, Delete point, Delete segment, New track from segment, Show elevation profile for segment, без Join

#### Scenario: Меню крайней точки

- **WHEN** пользователь кликает правой кнопкой по последней опорной точке
- **THEN** в меню есть Join и нет Cut

#### Scenario: Меню линии вне редактирования

- **WHEN** пользователь кликает правой кнопкой по линии трека, который не редактируется
- **THEN** открыта страница этого трека, меню и панели редактирования нет

#### Scenario: Меню другого отрезка редактируемого трека

- **WHEN** редактируется отрезок трека из двух отрезков и пользователь кликает правой кнопкой по линии другого его отрезка
- **THEN** редактирование переходит на этот отрезок и открывается меню линии

#### Scenario: Долгое нажатие

- **WHEN** на сенсорном экране пользователь держит палец на опорной точке, не сдвигая его
- **THEN** открывается меню точки, точка не сдвигается

### Requirement: Разметка маршрута после правки линии

После Cut, Join, Shortcut, разворота отрезка, удаления и выноса отрезка разметка маршрута каждого затронутого отрезка SHALL соответствовать его точкам и SHALL переживать перезагрузку страницы и ссылку «Copy link». Отрезок маршрута, который во время Cut, Join, удаления или выноса ещё ждал ответа роутера, SHALL становиться непроложенным.

#### Scenario: Перезагрузка после разреза

- **WHEN** проложенный отрезок разрезан в опорной точке и страница перезагружена
- **THEN** у обеих половин видны только опорные точки, перетаскивание перестраивает их отрезки с их активностями

#### Scenario: Ссылка после склейки

- **WHEN** две проложенные линии склеены и трек открыт по ссылке на его страницу
- **THEN** склеенная линия размечена так же, как до ссылки

### Requirement: Разметка маршрута в ссылке, в файлах — только геометрия

Ссылка на трек SHALL нести разметку маршрута вместе с геометрией: трек по ссылке размечен так же, как исходный, а опорные точки размеченного отрезка SHALL NOT пропадать при упрощении линии. Трек без разметки SHALL давать ту же строку трека, что давал старый клиент, а разметка — необязательное поле, которое разборщики `nktk` без него пропускают. Экспорт в файлы SHALL содержать только геометрию линии.

#### Scenario: Открытие ссылки

- **WHEN** трек с проложенными отрезками открыт по ссылке на его страницу
- **THEN** видны только опорные точки, точки маршрута скрыты, а перетаскивание опорной точки перестраивает её отрезки с их активностями

#### Scenario: Ссылка без маршрута

- **WHEN** у трека нет проложенных и непроложенных отрезков
- **THEN** тело ссылки совпадает с телом старого клиента байт в байт

#### Scenario: Ссылка во время прокладки

- **WHEN** ссылка скопирована, пока отрезок ждал ответа роутера
- **THEN** по ссылке этот отрезок открывается непроложенным

#### Scenario: Экспорт в файл

- **WHEN** проложенный трек сохранён в GPX
- **THEN** в файле только точки линии, без разметки маршрута

### Requirement: Ожидание прокладки в верхней строке

Пока у любого трека есть отрезок, который считается, верхняя строка SHALL показывать ожидание: в строке редактора — кнопка прокладки, после конца правки линии и возврата на карту — кнопка `Tracks`; в панели точек трека ожидания нет. Подсказка кнопки прокладки SHALL говорить, что маршрут считается, если роутер доступен и движок не загружается: их подсказки важнее. С ответом роутера и с ошибкой прокладки ожидание SHALL исчезать.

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

- **WHEN** пользователь нажал `Finish editing` и вернулся со страницы маршрута на карту, а ответа ещё нет
- **THEN** кнопка `Tracks` показывает ожидание

#### Scenario: Ответ снимает ожидание

- **WHEN** роутер ответил после `Finish editing` и возврата на карту
- **THEN** кнопка `Tracks` больше не показывает ожидание

#### Scenario: Ошибка снимает ожидание

- **WHEN** роутер ответил, что маршрут не найден
- **THEN** кнопка прокладки в строке редактора больше не показывает ожидание, подсказка — «Routing: Hiking»

### Requirement: Route numbers in the markup

The numbers of a routed leg SHALL stay in the route markup: they SHALL survive a page reload and the link of the route. A link of a track without route numbers SHALL be the same string as before. An operation that splits or reverses a routed leg without a new request SHALL remove the numbers of that leg.

#### Scenario: Numbers after a reload

- **WHEN** a routed track with numbers is saved and the page reloads
- **THEN** the page of the track shows the same ascent, descent and time

#### Scenario: Numbers in a link

- **WHEN** a routed track with numbers is opened by its link
- **THEN** the page of the track shows the same ascent, descent and time

#### Scenario: Link without numbers

- **WHEN** no routed leg of a track has numbers
- **THEN** the track string has no field for them

#### Scenario: Reverse drops the numbers

- **WHEN** the user reverses a routed track with numbers
- **THEN** the track has no route numbers, and its card takes the ascent and the descent from the elevation API

### Requirement: Editor row on a narrow screen

On a screen narrower than 640 px, the editor row SHALL have two lines: the color, the track name with its numbers and the check mark; and under them the routing button with the activity name, Undo, Redo, «Save track» and «Discard track». The ruler SHALL have the length, the cross and the check mark, and under them Undo and Redo. A long activity name SHALL be cut before a button goes to a third line.

#### Scenario: Name and numbers on a phone

- **WHEN** the user edits a routed track «Omalo → Upper Omalo» with the activity Hiking in a window 390 px wide
- **THEN** the length, the ascent and the time are visible without a cut, and the tools stand in one line under them
