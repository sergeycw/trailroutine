## MODIFIED Requirements

### Requirement: Линейка

The button «Measure distance» at the top left SHALL start a measurement: a temporary line with distance marks and straight legs. A row in place of the search SHALL show its length, Undo, Redo, the cross `Close ruler` and the accent button `Save as track` with a check mark. Escape and `Close ruler` SHALL remove the line; a click past the line SHALL NOT. The measurement SHALL NOT be in the track list, in links and in the saved tracks, until `Save as track` makes an ordinary track from it.

#### Scenario: Измерить расстояние

- **WHEN** пользователь нажимает «Measure distance» и кликает по карте в двух местах в 1.2 км друг от друга
- **THEN** в строке линейки длина около 1.2 km, на линии отметки `0 km` и `1.2 km`, в списке треков линейки нет

#### Scenario: End of the measurement

- **WHEN** the user measured a distance and presses Escape or `Close ruler`
- **THEN** the line goes away from the map, the search is back, and the track list did not change

#### Scenario: Keep as track

- **WHEN** the user measured a distance and presses `Save as track`
- **THEN** the track list has a new track with this line and its distance marks, and its card is open

#### Scenario: Click past the measurement

- **WHEN** the user ended the drawing with a click on the last point and clicks past the line
- **THEN** the measurement stays on the map

#### Scenario: Ruler with routing on

- **WHEN** the routing activity is Hiking, and the user measures a distance
- **THEN** the legs are straight, and the app sends no request to the router

#### Scenario: Reload during a measurement

- **WHEN** the user reloads the page during a measurement
- **THEN** the measurement is not on the map and not in the track list
