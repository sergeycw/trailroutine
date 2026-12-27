## ADDED Requirements

### Requirement: Colors and fonts of the UI kit

The interface SHALL use the colors, the fonts and the corner radius of the owner's UI kit: petrol for the text and the accent, Golos Text for the text, Jost for the headings. The fonts SHALL load from the site, not from another host. The text and the muted text SHALL have a contrast of at least 4.5:1 with the panel color. The default color of a new track SHALL NOT change.

#### Scenario: Fonts of the interface

- **WHEN** the user opens the app and selects a track
- **THEN** the name of the track in its card is in Jost and the other text of the card is in Golos Text, and no font request goes to another host

## MODIFIED Requirements

### Requirement: Вид кнопки геолокации

Пока кнопка геолокации следит за положением, в том числе ждёт первого ответа браузера, она SHALL быть залита акцентным цветом приложения с белым значком, как включённые Street View и хитмэп. Когда пользователь сдвинул карту и слежение ушло в фон, значок SHALL быть акцентного цвета без заливки. Выключенная кнопка и кнопка с ошибкой SHALL NOT меняться.

#### Scenario: Слежение включено

- **WHEN** браузер разрешил геолокацию, и пользователь нажал кнопку
- **THEN** кнопка залита акцентным цветом, значок белый

#### Scenario: Слежение в фоне

- **WHEN** карта следит за положением, и пользователь сдвинул карту
- **THEN** заливки нет, значок цвета текста

### Requirement: Glass over satellite imagery

While the basemap is satellite imagery, the glass of the panels, the buttons and the menus SHALL be solid: the imagery SHALL NOT show through it. Above the other basemaps the glass SHALL let the map show through.

#### Scenario: Satellite basemap

- **WHEN** the user selects «Google Satellite», and then «Google Map»
- **THEN** the panels are solid, and then the map shows through them again

### Requirement: Confirm buttons

The button that ends the line editor, the ruler or the addition of track points SHALL have the accent color, with a check mark and the word «Done»; in the line editor and the ruler, on a screen narrower than 640 px, only with the check mark. A dialog that changes data SHALL end with a verb: «Save» or «Add layer».

#### Scenario: End of an edit

- **WHEN** the user edits a line on a screen 900 px wide and presses «Done»
- **THEN** the edit ends, and the track stays selected
