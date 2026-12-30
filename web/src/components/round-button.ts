// A round glass icon button above the map (layout of three zones, design layout-three-zones): 36 px, 44 px for a finger
// (--map-button in index.css), as the MapLibre buttons in the column on the right. For Button with variant="ghost" and size="icon-lg": glass overrides
// the ghost background. The label is only a tooltip (LabelTooltip) and aria-label (the tests find the button by aria-label)
export const ROUND_BUTTON = 'glass pointer-events-auto rounded-full hover:bg-white';

// Pressed buttons have the --primary fill, as Street View (MapButtons); the hover of a ghost button darkens the icon,
// so a pressed button has its own hover
export const PRESSED =
    'bg-primary! text-primary-foreground hover:bg-primary/90! hover:text-primary-foreground active:bg-primary/90!';
