// The layer groups of the right column and of All layers. The basemap groups are the sections of the basemaps in All
// layers (design basemap-sections), and their codes are the basemaps that can have a pin: the pinned basemaps are the
// circles of the column (owner 2026-12-19, design pinned-basemaps; before, there was one circle for each group, with a
// memory). The Strava heatmap group is the heatmap button. The order of the groups and of their codes is also the order
// of the basemaps in All layers and of the circles (design layers-one-list). No imports: both the column
// (QuickLayers.tsx) and the preview script scripts/layer-thumbnails.mjs read the groups, and the script cannot import
// .tsx. Google Map has no license (backlog, «Лицензии слоёв и поиска»): if the tiles disappear, remove it from
// DEFAULT_PINS, set the place in PLACES of the script and capture the preview image again

export interface QuickLayerGroup {
    // for the heatmap, the first code is the button itself and the kind by default
    codes: readonly string[];
    // the section of the group in All layers (design basemap-sections): only the basemap groups have it
    title?: string;
}

// The content of the basemap groups is the owner's table (design quick-layer-menus). Hls and custom layers are in no
// group; quick-layers.test.ts checks that each catalog basemap, except the layer with dated, is in some group
export const QUICK_BASE_GROUPS: readonly QuickLayerGroup[] = [
    { codes: ['Of', 'Tt', 'Otm', 'Oso', 'Ocm', 'Co'], title: 'Topo maps' },
    { codes: ['G', 'Y', 'O', 'P'], title: 'Maps' },
    { codes: ['L', 'E', 'I', 'S', 'S2'], title: 'Satellite' },
];

// Overlays with a button in the column: the map has one layer of the group (a choice in the list turns off the
// others), the button turns it on and off.
export const QUICK_OVERLAY_GROUPS: readonly QuickLayerGroup[] = [{ codes: ['Sa', 'Sr', 'Sb', 'Sw'] }];

// the satellite group: the glass of the interface is more opaque over these basemaps (App.tsx)
const IMAGERY = QUICK_BASE_GROUPS[2];

export function isImagery(layer: { code: string; dated?: unknown } | undefined): boolean {
    return layer !== undefined && (Boolean(layer.dated) || IMAGERY.codes.includes(layer.code));
}

// The pins (design pinned-basemaps, owner 2026-12-19): the circles of the column are the basemaps that the user pinned in
// All layers. Only a pin changes the circles: a choice of a basemap never does, so a circle has no hidden memory. At
// least 1 pin (the column has a circle) and at most 4 (the column stays short on a phone); 3 on the first visit.
// Dated imagery has its own button, and a custom basemap has no image and changes its code with each edit: no pin
export const DEFAULT_PINS: readonly string[] = ['Of', 'G', 'L'];
export const PINS_MAX = 4;
export const PINS_MIN = 1;
const PINNABLE = QUICK_BASE_GROUPS.flatMap((group) => group.codes);

export function isPinnable(code: string): boolean {
    return PINNABLE.includes(code);
}

// the circles go in the order of All layers, not in the order of the pins: a new pin does not move the others to the
// end. Unknown codes, duplicates and the codes above the limit go away; no pins gives the default
export function normalizePins(codes: readonly string[]): string[] {
    const pins = PINNABLE.filter((code) => codes.includes(code)).slice(0, PINS_MAX);
    return pins.length > 0 ? pins : [...DEFAULT_PINS];
}

// The pins of settings from before the pins: for each group, the basemap that its circle showed (design
// circle-face-and-group) — the saved basemap if it is of the group, else the remembered basemap of the group, else the
// first one. So an old user keeps the circles that the user saw
export function derivePins(base: string | undefined, memory: Readonly<Record<string, string>>): string[] {
    return QUICK_BASE_GROUPS.map((group) => {
        if (base !== undefined && group.codes.includes(base)) {
            return base;
        }
        const remembered = memory[group.codes[0]];
        return remembered !== undefined && group.codes.includes(remembered) ? remembered : group.codes[0];
    });
}

// the pins after a press on the pin of code; the same array at a limit (the store then changes nothing)
export function togglePin(pins: readonly string[], code: string): readonly string[] {
    if (!isPinnable(code)) {
        return pins;
    }
    if (pins.includes(code)) {
        return pins.length > PINS_MIN ? pins.filter((item) => item !== code) : pins;
    }
    return pins.length < PINS_MAX ? normalizePins([...pins, code]) : pins;
}

// The overlays with a permanent button in the column, under the heatmap (owner 2026-12-28, design shade-always-pinned).
// They have no pin. The button turns the overlay on and off; the overlay is off by default
export const COLUMN_OVERLAYS: readonly string[] = ['Sh'];

// The overlays with a pin (owner 2026-12-26, design pinned-overlays), in the order of All layers: a pinned overlay has
// a button in the column under the permanent ones. Not here: the heatmap and COLUMN_OVERLAYS, which have their buttons
// always; the maps of one country, which are empty elsewhere; the custom overlays, which have no icon. A new code needs
// an icon in QuickLayers. normalizeOverlayPins drops a code that left this list from the saved settings
export const PINNABLE_OVERLAYS: readonly string[] = ['Ct', 'Gh', 'Wh', 'Wc', 'Ot'];
// no lower limit and no default: without a pin the column has only its permanent buttons
export const OVERLAY_PINS_MAX = 2;

export function isPinnableOverlay(code: string): boolean {
    return PINNABLE_OVERLAYS.includes(code);
}

export function normalizeOverlayPins(codes: readonly string[]): string[] {
    return PINNABLE_OVERLAYS.filter((code) => codes.includes(code)).slice(0, OVERLAY_PINS_MAX);
}

// as togglePin: the same array when nothing changes
export function toggleOverlayPin(pins: readonly string[], code: string): readonly string[] {
    if (!isPinnableOverlay(code)) {
        return pins;
    }
    if (pins.includes(code)) {
        return pins.filter((item) => item !== code);
    }
    return pins.length < OVERLAY_PINS_MAX ? normalizeOverlayPins([...pins, code]) : pins;
}

// The overlays with a permanent button are always in the list and in the column: they have no check box in Configure
// layers
export function isColumnButton(code: string): boolean {
    return COLUMN_OVERLAYS.includes(code) || QUICK_OVERLAY_GROUPS.some((group) => group.codes[0] === code);
}

export function quickGroupOf(code: string): QuickLayerGroup | undefined {
    return [...QUICK_BASE_GROUPS, ...QUICK_OVERLAY_GROUPS].find((group) => group.codes.includes(code));
}

export function quickOverlayGroupOf(code: string): QuickLayerGroup | undefined {
    return QUICK_OVERLAY_GROUPS.find((group) => group.codes.includes(code));
}

// The heatmap kind: the first code of the group → the kind that the button turns on. A choice of a kind in All layers
// or a heatmap on the map sets it, and the radio of the kind in All layers always shows it, so the button has no
// hidden memory (design pinned-basemaps). The same object if there is nothing to change: the store decides by the
// settings reference whether to write them to localStorage. Basemaps have no memory: the keys of the basemap groups
// from before stay in the storage for a rollback, and nothing writes them
export function rememberQuickLayer(memory: Readonly<Record<string, string>>, code: string) {
    const group = quickOverlayGroupOf(code);
    if (!group || memory[group.codes[0]] === code) {
        return memory;
    }
    return { ...memory, [group.codes[0]]: code };
}

// The heatmap that the button turns on or the radio of All layers shows. current is the group layer that is on the map
// now. The first layer of the group replaces a remembered layer that is not in choices (hidden in Configure layers,
// gone from the catalog)
export function quickTarget(
    group: QuickLayerGroup,
    memory: Readonly<Record<string, string>>,
    current: string | undefined,
    choices: readonly string[],
): string {
    if (current !== undefined) {
        return current;
    }
    const remembered = memory[group.codes[0]];
    return remembered && choices.includes(remembered) ? remembered : group.codes[0];
}
