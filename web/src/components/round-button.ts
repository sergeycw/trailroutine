// A round glass icon button above the map (layout of three zones, design layout-three-zones): 36 px, 44 px for a finger
// (--map-button in index.css), as the MapLibre buttons in the column on the right. For Button with variant="ghost" and size="icon-lg": glass overrides
// the ghost background. The label is only a tooltip (LabelTooltip) and aria-label (the tests find the button by aria-label)
export const ROUND_BUTTON = 'glass pointer-events-auto rounded-full hover:bg-white';
