## ADDED Requirements

### Requirement: Sizes for a finger

When the main pointer of the device is a finger, each button, menu item and list row of the app SHALL have a target at least 44 px high, and a button with an icon only SHALL be at least 36 px wide. Links inside a text and the text field of the track name in the editor are excluded. The text fields SHALL have a font of at least 16 px: with a smaller font, iOS zooms the page. With a mouse, the sizes SHALL NOT change, also in a narrow window.

#### Scenario: Targets on a phone

- **WHEN** the app opens on a phone, and the user draws a track, ends the edit and opens the track list
- **THEN** in each of these states, the visible buttons of the app are at least 44 px high with their edges

#### Scenario: Narrow window with a mouse

- **WHEN** the app opens on a computer in a window 390 px wide
- **THEN** the round buttons above the map are 36 px

### Requirement: Buttons of a phone

On a phone (a finger as the pointer, and a window narrower than 640 px or not higher than 500 px), the basemap circles, the heatmap, dated imagery and `All layers` SHALL stay at the top right, and the basemaps SHALL switch with one tap. Street View and the geolocation SHALL stand at the bottom right next to the feedback button, above the bottom panels. There SHALL be no zoom buttons: the user zooms with the fingers. A tablet SHALL keep the column of a computer.

#### Scenario: Layers stay in one tap

- **WHEN** the app opens on a phone 390×664
- **THEN** the three basemap circles, the heatmap, dated imagery and `All layers` are at the top right, Street View and the geolocation are above the feedback button, and there are no zoom buttons

#### Scenario: Phone on its side

- **WHEN** the app opens on a phone 740×340
- **THEN** the three basemap circles and `All layers` are visible, and Street View and the geolocation stand in one row with the feedback button

## MODIFIED Requirements

### Requirement: Масштаб на карте

Новое приложение SHALL показывать линейку масштаба в метрах и километрах — стеклянной капсулой слева снизу над нижними панелями, рядом с кнопкой профиля высот и не на ней. Кнопки зума SHALL быть одной капсулой `+`/`−` без номера зума; on a phone there are no zoom buttons (requirement «Buttons of a phone»).

#### Scenario: Линейка масштаба

- **WHEN** приложение открыто по адресу `#m=13/42.68490/47.07008`
- **THEN** внизу карты линейка масштаба, между кнопками зума номера нет

### Requirement: Единый вид меню

Пункты всех выпадающих меню и строки списков — `All layers`, Configure layers, даты снимков, результаты поиска, список треков — SHALL быть одного вида: шрифт 14 px, строка 24 px (строка результата с подписью — выше на строку подписи). With a finger as the pointer, the same items and rows SHALL be 44 px high. Подписи секций и служебные кнопки (`Configure layers`, `Add custom layer`) SHALL быть 12 px.

#### Scenario: Строки списка и пункты меню одной высоты

- **WHEN** пользователь открывает `All layers`, меню списка треков и Configure layers
- **THEN** строка подложки и оверлея, пункт меню списка и строка Configure layers — по 24 px высотой со шрифтом 14 px

### Requirement: Groups of the right column

Under the basemap circles, the right column SHALL have three groups: a capsule with the Strava heatmap, dated imagery and `All layers`; Street View; a capsule with the zoom and the geolocation. On a phone, the groups change (requirement «Buttons of a phone»). In a low window, the heatmap and dated imagery SHALL go away before the other buttons.

#### Scenario: Layers capsule

- **WHEN** the app opens in a window 900 px high
- **THEN** the heatmap, dated imagery and `All layers` stand in one capsule under the basemap circles
