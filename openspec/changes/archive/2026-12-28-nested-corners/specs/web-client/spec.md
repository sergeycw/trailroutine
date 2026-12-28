# web-client

## ADDED Requirements

### Requirement: Corners inside menus, popovers and dialogs

The corner of a field, an item or a row inside a panel SHALL follow the corner of the panel: the inner radius is the radius of the panel minus its padding. Menus, popovers, the search results and the name field of a point SHALL have 20 px, 8 px of padding and 12 px inside. Dialogs SHALL have 28 px, 16 px of padding and 12 px inside. Toasts SHALL have 20 px. The values SHALL be the same with a mouse and with a finger.

#### Scenario: Field in a popover

- **WHEN** the user opens `All layers`
- **THEN** the field `Find a layer` has a radius of 12 px in a panel with a radius of 20 px and a padding of 8 px

#### Scenario: Item in a menu

- **WHEN** the user opens the menu `More` of the track card
- **THEN** its items have a radius of 12 px in a menu with a radius of 20 px and a padding of 8 px

#### Scenario: Field in a dialog

- **WHEN** the user opens the dialog `Add custom layer`
- **THEN** its fields have a radius of 12 px in a dialog with a radius of 28 px and a padding of 16 px
