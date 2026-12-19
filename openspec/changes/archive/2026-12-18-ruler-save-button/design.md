## Context

The ruler row had Undo, Redo, a ghost button «Keep as track» and the blue check mark «Done», which ended the measurement and dropped the line. The editor row has the same blue check mark «Done», and it keeps the track. A user pressed «Done» in the ruler and lost the line.

## Decisions

### The blue button saves

**[владелец]** Of four variants (a cross and a blue save button; the check mark saves; a question before the line is dropped; no change), the owner chose the cross and the blue save button. The measurement stays temporary, as in the decision of `modes-and-ruler`: it goes to the track list only when the user saves it.

### The save button has the form of «Done»

**[владелец]** The first sketch had a blue button «Save as track» with a list icon; the owner rejected it: it was long and heavy, and it went to the second line on a phone. The button has the form of «Done» of the editor: a check mark and «Save», below 640 px only the check mark. The full name «Save as track» is the accessible name and the tooltip. The alternatives were the check mark only on a computer too, and a quiet outlined «Save».

### The cross is before the save button

**[агент]** The editor has «Discard track» next to «Done» in the same order. On a phone, the cross and the check mark stay on the first line with the length, and Undo and Redo go to the second line.

## Risks

- A user who knows the old ruler presses the check mark to close it and gets a track. The card of the new track shows it, and «Delete» in the card has «Undo».
