## MODIFIED Requirements

### Requirement: First visit card

On the first visit in a browser, the app SHALL show a small card under the top bar. The card SHALL tell how to make a route and how to open a track file. A press outside the card, a key press, a file drop, an opened file or the button `Close` SHALL remove the card. The card SHALL NOT show on later visits, and SHALL NOT show when the address contains tracks or when the browser blocks the storage.

#### Scenario: First visit card

- **WHEN** the user opens the app for the first time, without tracks in the address
- **THEN** under the top bar there is a card with the steps: find a place, press `+`, click on the map

#### Scenario: Any action closes the card

- **WHEN** the card is on the screen, and the user presses the map
- **THEN** the card goes away

#### Scenario: Second visit

- **WHEN** the user opens the app again in the same browser
- **THEN** there is no card

#### Scenario: First visit by a track link

- **WHEN** the user opens a link with a track for the first time
- **THEN** there is no first visit card, and the page of the track is on the screen

#### Scenario: Open a file from the card

- **WHEN** the user presses `open a file` in the card and selects a GPX file
- **THEN** the track of the file is on the map, and the first visit card goes away

### Requirement: Transitions of panels

The top row, the track list, the page of a route and the elevation profile SHALL appear with a transition of 200 ms or less. With `prefers-reduced-motion` they SHALL appear at once.

#### Scenario: Reduced motion

- **WHEN** the system asks for reduced motion and the user opens the track list
- **THEN** the list appears at once, without a transition

### Requirement: Colors and fonts of the UI kit

The interface SHALL use the colors, the fonts and the corner radius of the owner's UI kit: petrol for the text and the accent, Golos Text for the text, Jost for the headings. The fonts SHALL load from the site, not from another host. The text and the muted text SHALL have a contrast of at least 4.5:1 with the panel color. The default color of a new track SHALL NOT change.

#### Scenario: Fonts of the interface

- **WHEN** the user opens the app and selects a track
- **THEN** the name of the track on its page is in Jost and the other text of the page is in Golos Text, and no font request goes to another host

### Requirement: Corners of the route zone panels

The panels of the route zone SHALL have the base corner radius of the owner's UI kit: the track list, the saved routes, the search results, the first visit card, the rows of the editor, of the ruler and of the points, and the name field of a point.

#### Scenario: Corners of the panels

- **WHEN** the user opens the track list and then types in the search field
- **THEN** the list and the search results have the same corner radius, the base radius of the kit

### Requirement: Corners inside menus, popovers and dialogs

The corner of a field, an item or a row inside a panel SHALL follow the corner of the panel: the inner radius is the radius of the panel minus its padding. Menus, popovers, the search results and the name field of a point SHALL have 20 px, 8 px of padding and 12 px inside. Dialogs SHALL have 28 px, 16 px of padding and 12 px inside. Toasts SHALL have 20 px. The values SHALL be the same with a mouse and with a finger.

#### Scenario: Field in a popover

- **WHEN** the user opens `All layers`
- **THEN** the field `Find a layer` has a radius of 12 px in a panel with a radius of 20 px and a padding of 8 px

#### Scenario: Item in a menu

- **WHEN** the user opens the menu `More` of the page of a route
- **THEN** its items have a radius of 12 px in a menu with a radius of 20 px and a padding of 8 px

#### Scenario: Field in a dialog

- **WHEN** the user opens the dialog `Add custom layer`
- **THEN** its fields have a radius of 12 px in a dialog with a radius of 28 px and a padding of 16 px

### Requirement: Вид карты в адресе

Новое приложение SHALL открываться на виде из параметра `m=zoom/lat/lng` старых ссылок, где зум — в единицах старого клиента, и SHALL писать текущий вид в `m=` в том же формате после каждого движения карты, не меняя остальные параметры адреса. Неверный `m=` SHALL давать вид по умолчанию без ошибок. Пока открыта страница маршрута (capability `route-page`), вида в адресе нет; после возврата к карте он снова есть.

#### Scenario: Ссылка с видом

- **WHEN** приложение открыто по адресу `#m=13/42.68490/47.07008&l=O`
- **THEN** карта с центром 42.68490, 47.07008 показывает тайлы OpenStreetMap z13

#### Scenario: Неверный вид в ссылке

- **WHEN** приложение открыто по адресу с `m=99/49.44893/52.5547` или `m=11/49.44893/`
- **THEN** карта открывается на виде по умолчанию без ошибок

#### Scenario: Вид пишется в адрес

- **WHEN** пользователь сдвигает карту в приложении, открытом по адресу `#m=10/41/44&p=1`
- **THEN** `m=` в адресе меняется на новый центр и зум старого клиента, `p=1` остаётся в адресе
