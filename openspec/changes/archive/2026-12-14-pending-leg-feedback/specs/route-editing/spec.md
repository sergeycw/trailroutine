## RENAMED Requirements

- FROM: `### Requirement: Разрыв на ожидающем отрезке`
- TO: `### Requirement: Пунктир на ожидающем отрезке`

## MODIFIED Requirements

### Requirement: Пунктир на ожидающем отрезке

Пока отрезок считается, его линия SHALL NOT рисоваться: вместо неё по прямой между опорными точками отрезка SHALL бежать пунктир из точек цвета трека, от начала отрезка к концу, а у указателя мыши над картой SHALL быть бейдж ожидания. Пунктир и бейдж SHALL оставаться и после конца правки линии, пока ответ не пришёл. Пунктир SHALL NOT перехватывать нажатия: клик по нему — клик по карте мимо линии. У скрытого трека пунктира SHALL NOT быть.

#### Scenario: Ожидание маршрута

- **WHEN** отрезок отправлен на прокладку и ответа ещё нет
- **THEN** между опорными точками бежит пунктир цвета трека, линии отрезка нет, у указателя над картой бейдж ожидания; после `Finish editing` пунктир и бейдж остаются до ответа

#### Scenario: Ошибка прокладки

- **WHEN** роутер вернул ошибку
- **THEN** между опорными точками рисуется прямая, помеченная как непроложенная, пунктира и бейджа ожидания у указателя нет

#### Scenario: Клик по пунктиру

- **WHEN** отрезок считается, рисование закончено, и пользователь кликает по пунктиру
- **THEN** точка в отрезок не вставляется, запрос не отменяется, правка линии заканчивается, как от клика мимо линии

### Requirement: Вид ожидания прокладки

Ожидание прокладки SHALL показываться ниткой тропы иконки сайта, которая по кругу рисуется и стирается с хвоста: у указателя — белой на синем скруглённом квадрате иконки, на кнопке прокладки (и пока движок загружается) и на `Tracks` — цветом кнопки вместо спиннера. Загрузка треков по ссылке SHALL показываться на `Tracks` спиннером. При системной настройке уменьшения движения нитка и пунктир ожидающего отрезка SHALL NOT двигаться.

#### Scenario: Нитка на кнопке прокладки

- **WHEN** отрезок отправлен на прокладку и ответа ещё нет
- **THEN** на кнопке прокладки в строке редактора нитка тропы, спиннера нет

#### Scenario: Загрузка треков по ссылке

- **WHEN** трек загружается по ссылке, а отрезков в ожидании нет
- **THEN** на `Tracks` спиннер, нитки нет

#### Scenario: Меньше движения

- **WHEN** в системе включено уменьшение движения, а отрезок считается
- **THEN** нитка на бейдже и кнопке нарисована целиком и не движется, пунктир отрезка стоит

## ADDED Requirements

### Requirement: Approximate length while a leg waits

While a leg of the edited track waits for the router, the length in the editor row SHALL be dimmed and SHALL have the sign «≈» before the number. When no leg of the track waits, the length SHALL have no sign.

#### Scenario: Length while a leg waits

- **WHEN** a leg is sent to the router and the response did not come
- **THEN** the length in the editor row has the sign «≈»; after the response the sign goes away

### Requirement: Engine loading text in the editor

While a line is edited, an activity is selected and the routing engine loads, the editor SHALL show the text «Loading routing… The first route takes a few seconds» below the editor row. The text SHALL go away when the engine is ready. With routing «Off» the text SHALL NOT show.

#### Scenario: Engine loads during an edit

- **WHEN** the user edits a line with the activity «Hiking» and the engine loads
- **THEN** the text «Loading routing… The first route takes a few seconds» is below the editor row; when the engine is ready, the text goes away

#### Scenario: Routing is off while the engine loads

- **WHEN** the user edits a line with routing «Off» and the engine loads
- **THEN** the loading text is not shown
