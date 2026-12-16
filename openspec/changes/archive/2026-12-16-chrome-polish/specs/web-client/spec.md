## ADDED Requirements

### Requirement: Button tooltips

An icon button of the app SHALL show its name in a glass tooltip 150 ms after the mouse pointer comes to it. If the button has a key, the tooltip SHALL show the key. The buttons that MapLibre draws keep the system tooltip.

#### Scenario: Tooltip of a button

- **WHEN** the user moves the mouse pointer to the button «Measure distance»
- **THEN** a tooltip «Measure distance» shows under the button, and the button has no system tooltip

### Requirement: Groups of the right column

Under the basemap circles, the right column SHALL have three groups: a capsule with the Strava heatmap, dated imagery and `All layers`; Street View; a capsule with the zoom and the geolocation. In a low window, the heatmap and dated imagery SHALL go away before the other buttons.

#### Scenario: Layers capsule

- **WHEN** the app opens in a window 900 px high
- **THEN** the heatmap, dated imagery and `All layers` stand in one capsule under the basemap circles

### Requirement: Glass over satellite imagery

While the basemap is satellite imagery, the glass of the panels, the buttons and the menus SHALL be more opaque than above the other basemaps.

#### Scenario: Satellite basemap

- **WHEN** the user selects «Google Satellite», and then «Google Map»
- **THEN** the glass gets more opaque, and then it is as before

### Requirement: Confirm buttons

The button that ends the line editor, the ruler or the addition of track points SHALL be blue, with a check mark and the word «Done»; in the line editor and the ruler, on a screen narrower than 640 px, only with the check mark. A dialog that changes data SHALL end with a verb: «Save» or «Add layer».

#### Scenario: End of an edit

- **WHEN** the user edits a line on a screen 900 px wide and presses «Done»
- **THEN** the edit ends, and the track stays selected

### Requirement: Transitions of panels

The top row, the track list, the track card and the elevation profile SHALL appear with a transition of 200 ms or less. With `prefers-reduced-motion` they SHALL appear at once.

#### Scenario: Reduced motion

- **WHEN** the system asks for reduced motion and the user opens the track list
- **THEN** the list appears at once, without a transition

## MODIFIED Requirements

### Requirement: Интерфейс поверх карты

Панели и уведомления нового приложения SHALL лежать над картой и её контролами: клик по панели SHALL доставаться панели, а не карте. Стили интерфейса SHALL NOT ломать отрисовку карты и её контролов. Кнопки над картой SHALL быть иконками без подписи, по одной в круге или вместе в капсуле: название — подсказкой при наведении и в `aria-label`; числа (длина, подъём, число треков) — данные, а не подпись, и остаются.

#### Scenario: Клик по панели

- **WHEN** пользователь кликает в любую точку плавающей панели
- **THEN** событие получает панель, карта не сдвигается и не получает клик

#### Scenario: Контролы карты

- **WHEN** карта отрисована вместе с интерфейсом
- **THEN** холст карты совпадает по размеру с окном, кнопки зума и атрибуция карты видны и кликабельны там, где их не закрывает панель

#### Scenario: Кнопка без подписи

- **WHEN** пользователь наводит указатель на кнопку линейки
- **THEN** на кнопке только иконка, подсказка и `aria-label` — `Measure distance`
