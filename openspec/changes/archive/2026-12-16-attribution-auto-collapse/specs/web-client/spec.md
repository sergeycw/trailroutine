# Delta: web-client

## MODIFIED Requirements

### Requirement: Атрибуция карты

The map attribution SHALL be at the bottom left and SHALL collapse into the (i) button in a window of any width. On the first visit of a browser it SHALL be open and SHALL collapse with an animation 5 seconds after the map loads. On later visits it SHALL be collapsed. A map move by the user SHALL collapse it at once, a programmatic move SHALL NOT. The (i) button SHALL open it, and the timer SHALL NOT close it after that. The open attribution SHALL NOT cover the elevation profile button.

#### Scenario: Сворачивание по первому движению карты

- **WHEN** браузер открывает приложение впервые по адресу `#m=13/42.68490/47.07008&l=O`, вид карты меняется программно, затем пользователь нажимает `Zoom in`
- **THEN** до нажатия подпись «© OpenStreetMap contributors» видна, после — подпись свёрнута до кнопки (i); нажатие на кнопку раскрывает подпись снова

#### Scenario: Collapse by itself on the first visit

- **WHEN** a browser opens the app for the first time and the user does nothing
- **THEN** the attribution is open for 5 seconds after the map loads, and then only the (i) button stays

#### Scenario: Later visit

- **WHEN** a browser that has data of the app opens it
- **THEN** the attribution is collapsed from the start, and the (i) button opens it

#### Scenario: Attribution opened by the user stays

- **WHEN** on the first visit the user closes and opens the attribution with the (i) button before the 5 seconds end
- **THEN** the attribution stays open until the user moves the map or presses the (i) button
