## MODIFIED Requirements

### Requirement: Список треков поверх карты

Новое приложение SHALL показывать поверх карты список треков: у каждого трека — флажок видимости, цвет, название и длина всех его отрезков в километрах (два знака до 10 км, один — до 100 км, без дробной части дальше, как в старом клиенте). Клик по названию SHALL показывать трек целиком. Список SHALL открываться круглой кнопкой `Tracks` слева сверху с числом треков на значке.

#### Scenario: Трек в списке

- **WHEN** открыт трек из двух отрезков общей длиной 12 345 м
- **THEN** в списке есть строка с его названием, цветом, отмеченным флажком и длиной `12.3 km`

#### Scenario: Показать трек целиком

- **WHEN** пользователь кликает по названию трека, который не виден на карте
- **THEN** карта переходит так, что трек виден целиком

#### Scenario: Список по кнопке

- **WHEN** у пользователя три трека, список закрыт, и он нажимает кнопку `Tracks 3`
- **THEN** список открывается; второе нажатие его закрывает, треки остаются на карте

### Requirement: Place of the track card

On a wide window the card SHALL be under the top bar; when the track list is open, the card SHALL be under the list, and both SHALL fit in the window. On a phone the card SHALL be at the bottom of the map, its actions SHALL be in one line, and the buttons and the attribution of the map SHALL be above it.

#### Scenario: Card on a phone

- **WHEN** a track is selected in a window of 390×844
- **THEN** the card is 12 px from the bottom of the window, its six actions are in one line, and the attribution of the map is above the card

#### Scenario: Card under a long list

- **WHEN** the list has more tracks than the window can show, and the user selects a track
- **THEN** the rows of the list scroll, and the whole card is in the window under the list

## ADDED Requirements

### Requirement: Closing of the track list

Only the user SHALL close the open track list: with the cross `Close list` of the panel or with the `Tracks` button. A press on the map SHALL NOT close it, on a computer and on a phone. The `Tracks` button SHALL have the fill of a pressed button while the list is open. The list SHALL hide while a line is drawn or edited, during a measurement and while track points are added, and SHALL come back after that.

#### Scenario: Close the list with the cross

- **WHEN** the list is open and the user presses `Close list`
- **THEN** the list closes, and the tracks stay on the map

#### Scenario: The list stays while the user works with the map

- **WHEN** the list is open, and the user presses the map and then a checkbox of a track
- **THEN** the list stays open, and the track hides from the map

#### Scenario: The list comes back after an edit

- **WHEN** the list is open, and the user edits a line and presses «Finish editing»
- **THEN** the list hides during the edit and shows after it
