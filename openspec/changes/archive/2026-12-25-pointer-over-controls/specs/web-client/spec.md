## ADDED Requirements

### Requirement: Pointer over controls

Over a control that the user can press, the mouse pointer SHALL be a hand: a button, a menu item, a checkbox, a radio button and the row label of a checkbox or a radio button. Over a disabled control it SHALL NOT be a hand. A text field and the map SHALL keep their own pointers.

#### Scenario: Hand over the controls

- **WHEN** the user moves the mouse pointer over the buttons of the app, a menu item, the checkbox of a track and a row of `All layers`
- **THEN** the pointer is a hand, and over the search bar it is a text cursor

#### Scenario: No hand over a disabled button

- **WHEN** the user starts a new track and moves the mouse pointer to the disabled button «Undo»
- **THEN** the pointer is not a hand
