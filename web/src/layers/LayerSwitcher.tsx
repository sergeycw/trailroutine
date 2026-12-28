import { LayersIcon, MapIcon, PencilIcon, PinIcon, PlusIcon, SatelliteIcon, Settings2Icon } from 'lucide-react';
import { type CSSProperties, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { LabelTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ControlPortal } from '@/map/control-portal';
import { useAppStore } from '@/state/context';
import { ConfigureLayersDialog } from './ConfigureLayersDialog';
import { CustomLayerDialog } from './CustomLayerDialog';
import type { LayerDef } from './catalog';
import { isCustomLayerCode } from './custom';
import { LayerSearch, matches } from './LayerSearch';
import {
    CAPSULE_BUTTON,
    choices,
    QuickBases,
    QuickDated,
    QuickOverlayButtons,
    QuickOverlays,
    thumbnailOf,
} from './QuickLayers';
import {
    isColumnButton,
    isPinnable,
    isPinnableOverlay,
    OVERLAY_PINS_MAX,
    PINS_MAX,
    PINS_MIN,
    QUICK_BASE_GROUPS,
    QUICK_OVERLAY_GROUPS,
    type QuickLayerGroup,
    quickOverlayGroupOf,
    quickTarget,
} from './quick-layers';
import { isListed } from './settings';

// The layer switcher at the top right: the column of quick layers (QuickLayers: the basemap circles, the heatmap and the
// dated imagery), and under them the All layers button with the list. The column is a MapLibre control (ControlPortal):
// it renders inside BaseMap before MapButtons, and the map buttons go under it.
//
// The list is flat and has each layer (owner 2026-12-14, design layers-one-list; before, the catalog basemaps and the
// heatmaps were only in the menus of the column): basemaps are radio buttons with previews, overlays are check boxes in
// the stacking order of the catalog. Without a query the list obeys Configure layers; the search looks in the whole
// catalog, so a regional map is found without a visit to the settings.

// the basemaps go as the circles: by type, then dated imagery, then custom basemaps. The stacking order of the catalog
// has no meaning for them, because only one is on the map
const BASE_ORDER = QUICK_BASE_GROUPS.flatMap((group) => group.codes);

function baseRank(layer: LayerDef): number {
    const index = BASE_ORDER.indexOf(layer.code);
    if (index >= 0) {
        return index;
    }
    return layer.dated ? BASE_ORDER.length : BASE_ORDER.length + 1;
}

// The basemaps are in one section for each type, the groups of quick-layers.ts (owner 2026-12-19, variant A, design
// basemap-sections). The sections are headings of the catalog: since the pins (design pinned-basemaps) a section has
// no image of a circle. Dated imagery and custom basemaps belong to no group: they go last
interface BaseSection {
    title: string;
    layers: LayerDef[];
}

function baseSections(bases: LayerDef[]): BaseSection[] {
    const sections: BaseSection[] = QUICK_BASE_GROUPS.map((group) => ({
        title: group.title ?? group.codes[0],
        layers: bases.filter((layer) => group.codes.includes(layer.code)),
    }));
    sections.push({ title: 'Other', layers: bases.filter((layer) => !BASE_ORDER.includes(layer.code)) });
    return sections.filter((section) => section.layers.length > 0);
}

// The image is from the build (scripts/layer-thumbnails.mjs), the list requests no tiles. Dated imagery has the icon of
// its column button, a custom basemap has no image that the app knows

function BasePreview({ layer }: { layer: LayerDef }) {
    const image = thumbnailOf(layer.code);
    if (image) {
        return <img src={image} alt="" draggable={false} className="size-5 shrink-0 rounded-full object-cover" />;
    }
    const Icon = layer.dated ? SatelliteIcon : MapIcon;
    return <Icon aria-hidden="true" className="size-5 shrink-0 p-0.5 text-muted-foreground" />;
}

// a 24 px row (44 px for a finger) with a 14 px font, as menu items (the uniformity rule in AGENTS.md, design
// uniform-layer-menus)
const LABEL_CLASS = 'flex min-h-6 touch:min-h-11 flex-1 items-center gap-2';

// as the DropdownMenuLabel label: 12 px, muted (the uniformity rule in AGENTS.md)
const LIST_LABEL = 'px-1 py-1 font-medium text-muted-foreground text-xs';
// a section of Basemaps: the same label with a smaller padding at the bottom, so that the section and its rows read as
// one block
const SECTION_LABEL = 'px-1 pt-1.5 pb-0.5 text-muted-foreground text-xs';

// The pin of a row: a basemap gets a circle of the column (design pinned-basemaps), an overlay gets a button under the
// heatmap (design pinned-overlays); each kind has its own limit. A pinned row has a filled pin; the pin of
// another row shows under the pointer, under the keyboard focus and always for a finger (no hover there). At a limit
// the pin is aria-disabled, not disabled, so that the focus and the label with the reason work; a press tells the
// reason in a toast, because a finger has no label
function PinButton({
    layer,
    pins,
    onToggle,
    notify,
}: {
    layer: LayerDef;
    // the pins of the kind of the layer
    pins: readonly string[];
    onToggle: () => void;
    notify?: (title: string) => void;
}) {
    const pinned = pins.includes(layer.code);
    const min = layer.isOverlay ? 0 : PINS_MIN;
    const max = layer.isOverlay ? OVERLAY_PINS_MAX : PINS_MAX;
    let blocked: string | undefined;
    if (pinned && pins.length <= min) {
        blocked = `${min} pin at least`;
    } else if (!pinned && pins.length >= max) {
        blocked = `${max} pins at most`;
    }
    let visibility = '';
    if (!pinned) {
        visibility = blocked
            ? 'opacity-0 group-hover/row:opacity-40 focus-visible:opacity-40 touch:opacity-40'
            : 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 touch:opacity-100';
    }
    return (
        <LabelTooltip label={blocked ?? (pinned ? 'Unpin' : 'Pin')}>
            <Button
                variant="ghost"
                size="icon-xs"
                className={cn(
                    'touch:size-11 shrink-0',
                    pinned ? 'text-foreground' : 'text-muted-foreground',
                    visibility,
                )}
                aria-label={`Pin ${layer.title}`}
                aria-pressed={pinned}
                aria-disabled={blocked ? true : undefined}
                data-pin={layer.code}
                onClick={() => {
                    if (blocked) {
                        notify?.(blocked);
                        return;
                    }
                    onToggle();
                }}
            >
                <PinIcon className={cn(pinned && 'fill-current')} />
            </Button>
        </LabelTooltip>
    );
}

// the name of a heatmap kind in its radio group: «Strava heatmap (ride)» → «Ride»
function kindName(layer: LayerDef): string {
    const kind = /\(([^)]+)\)$/u.exec(layer.title)?.[1];
    return kind ? kind[0].toUpperCase() + kind.slice(1) : layer.title;
}

function LayerHint({ layer }: { layer: LayerDef }) {
    if (layer.minZoom === undefined) {
        return null;
    }
    // the zoom is in the units of the old client (Leaflet), as the label "zoom ≥ 12" of its coverage overview
    return <span className="whitespace-nowrap text-muted-foreground text-xs">zoom ≥ {layer.minZoom + 1}</span>;
}

// notify: the toast of the app (App.tsx), for the reason of a pin at a limit
export function LayerSwitcher({ notify }: { notify?: (title: string) => void } = {}) {
    const layers = useAppStore((state) => state.layers);
    const settings = useAppStore((state) => state.settings);
    const selection = useAppStore((state) => state.selection);
    const selectBase = useAppStore((state) => state.selectBase);
    const toggleOverlay = useAppStore((state) => state.toggleOverlay);
    const setQuickOverlay = useAppStore((state) => state.setQuickOverlay);
    const togglePin = useAppStore((state) => state.togglePin);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [configOpen, setConfigOpen] = useState(false);
    // null — the dialog is closed, '' — a new layer, a code — an edit of a custom layer
    const [customCode, setCustomCode] = useState<string | null>(null);

    const search = query.trim();
    const shown = useMemo(
        () =>
            [...layers.values()].filter((layer) => {
                if (search) {
                    return matches(layer, search);
                }
                // the column buttons and the pinned layers have no check box in Configure layers: they are always
                // in the column and here
                return (
                    isColumnButton(layer.code) ||
                    settings.pinned.includes(layer.code) ||
                    settings.pinnedOverlays.includes(layer.code) ||
                    layer.dated ||
                    isListed(layer, settings) ||
                    selection.base === layer.code ||
                    selection.overlays.includes(layer.code)
                );
            }),
        [layers, settings, selection, search],
    );
    const bases = shown
        .filter((layer) => !layer.isOverlay)
        .sort((a, b) => baseRank(a) - baseRank(b) || a.order - b.order || a.code.localeCompare(b.code));
    // the heatmaps are one block (HeatmapRows), the first of the overlays: the owner sees them as the most important
    // overlays (2026-12-19)
    const overlays = shown
        .filter((layer) => layer.isOverlay && !quickOverlayGroupOf(layer.code))
        .sort((a, b) => a.order - b.order || a.code.localeCompare(b.code));
    const heatmaps = QUICK_OVERLAY_GROUPS.filter((group) => shown.some((layer) => group.codes.includes(layer.code)));

    function setListOpen(next: boolean) {
        setOpen(next);
        if (next) {
            setQuery('');
        }
    }

    // The heatmap of a group in the list (design pinned-basemaps): the check box «Strava heatmap» is the heatmap button
    // of the column, it turns the heatmap on and off; the radio group under it is the kind, the heatmap that the check
    // box and the button turn on. A choice of a kind turns the heatmap on: else the click would look dead. While the
    // heatmap is off, the radio shows the kind in muted colors. No «Off» item: the button would then have to remember
    // the kind out of sight again. The kinds are those that the button can turn on (choices), and with a query also the
    // kinds that the query finds
    function heatmapRows(group: QuickLayerGroup) {
        const current = group.codes.find((code) => selection.overlays.includes(code));
        const allowed = choices(group, layers, settings, current);
        const kind = quickTarget(group, settings.quickLayers, current, allowed);
        const kinds = group.codes.flatMap((code) => {
            const layer = layers.get(code);
            return layer && (allowed.includes(code) || shown.includes(layer)) ? [layer] : [];
        });
        const main = layers.get(group.codes[0]);
        return (
            <div key={group.codes[0]} data-heatmap={group.codes[0]}>
                <label className={cn(LABEL_CLASS, 'px-1')}>
                    <Checkbox
                        checked={current !== undefined}
                        onCheckedChange={() => setQuickOverlay(group, current ? null : kind)}
                    />
                    <span>{main ? main.title.replace(/\s*\([^)]*\)$/u, '') : group.codes[0]}</span>
                </label>
                <RadioGroup
                    aria-label="Heatmap kind"
                    value={kind}
                    onValueChange={(code) => setQuickOverlay(group, String(code))}
                    className={cn('gap-0 pl-6', current === undefined && 'opacity-60')}
                >
                    {kinds.map((layer) => (
                        <label key={layer.code} className={cn(LABEL_CLASS, 'px-1')} data-layer={layer.code}>
                            <RadioGroupItem value={layer.code} />
                            <span>{kindName(layer)}</span>
                        </label>
                    ))}
                </RadioGroup>
            </div>
        );
    }

    function row(layer: LayerDef) {
        const text = (
            <span>
                {layer.title} <LayerHint layer={layer} />
            </span>
        );
        return (
            <div key={layer.code} className="group/row flex items-center gap-1 px-1">
                {layer.isOverlay ? (
                    <label className={LABEL_CLASS} data-layer={layer.code}>
                        <Checkbox
                            checked={selection.overlays.includes(layer.code)}
                            onCheckedChange={() => toggleOverlay(layer.code)}
                        />
                        {text}
                    </label>
                ) : (
                    <label className={LABEL_CLASS} data-layer={layer.code}>
                        <RadioGroupItem value={layer.code} />
                        <BasePreview layer={layer} />
                        {text}
                    </label>
                )}
                {(isPinnable(layer.code) || isPinnableOverlay(layer.code)) && (
                    <PinButton
                        layer={layer}
                        pins={layer.isOverlay ? settings.pinnedOverlays : settings.pinned}
                        onToggle={() => togglePin(layer.code)}
                        notify={notify}
                    />
                )}
                {isCustomLayerCode(layer.code) && (
                    <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Edit layer ${layer.title}`}
                        onClick={() => {
                            setOpen(false);
                            setCustomCode(layer.code);
                        }}
                    >
                        <PencilIcon />
                    </Button>
                )}
            </div>
        );
    }

    return (
        // the map is between the circles: the container lets the pointer through, the buttons do not.
        // pointer-events with !: the MapLibre CSS outside @layer sets pointer-events: auto on .maplibregl-ctrl
        <ControlPortal className="pointer-events-none! flex flex-col items-center gap-2" first>
            {/* the map buttons above the bottom panels have priority over the quick layers: what does not fit in height
                goes to the second column of the wrapper and is cut off (flex-wrap + overflow-hidden), so Street View,
                zoom and geolocation do not go under the profile and the panorama. --quick-layers-reserve (index.css)
                is the height of all the other buttons with gaps. Negative margins cancel the paddings, and the column keeps the width of a
                circle: p-1 is for the outline of the marked circle. gap-x-4 moves the wrapped part fully out of the
                cut: with gap-2, its outlines stuck out into the right padding and received clicks. In the capsule, the
                heatmap, the shade, the pinned overlays and the dated imagery get what is left after the circles with
                their gaps */}
            {/* --quick-circles: the number of circles, for the height that the capsule gets */}
            <fieldset
                className="flex flex-col items-center gap-2"
                style={{ '--quick-circles': settings.pinned.length } as CSSProperties}
            >
                <legend className="sr-only">Quick layers</legend>
                {/* the column functions, always present */}
                <div className="-m-1 flex max-h-[calc(100dvh-var(--bottom-inset)-var(--quick-layers-reserve))] w-[calc(var(--map-button)+8px)] flex-col flex-wrap items-center gap-x-4 gap-y-2 overflow-hidden p-1">
                    <QuickBases />
                </div>
                {/* one capsule for what goes over the basemap and for the full list (design chrome-polish): ten equal
                    circles in a column did not show what belongs together */}
                <div className="glass pointer-events-auto flex flex-col items-center rounded-full">
                    <div className="flex max-h-[round(down,calc(100dvh-var(--bottom-inset)-var(--quick-layers-reserve)-var(--quick-circles)*(var(--map-button)+8px)),var(--capsule-button))] w-(--capsule-button) flex-col flex-wrap gap-x-4 overflow-hidden">
                        <QuickOverlays />
                        <QuickOverlayButtons />
                        <QuickDated />
                    </div>
                    <Popover open={open} onOpenChange={setListOpen}>
                        <LabelTooltip label="All layers">
                            <PopoverTrigger
                                render={
                                    <Button
                                        variant="ghost"
                                        size="icon-lg"
                                        className={CAPSULE_BUTTON}
                                        aria-label="All layers"
                                        data-testid="layers-button"
                                    />
                                }
                            >
                                <LayersIcon />
                            </PopoverTrigger>
                        </LabelTooltip>
                        {/* to the left of the column, not down over Street View and zoom. The width is constant, else the panel
                    jumps with each letter of the query, and is not more than the window without the button column on
                    the right (--button-column). The height is not more than the space that the Base UI positioner gives
                    (--available-height): the rows scroll between the search and the buttons */}
                        <PopoverContent
                            side="left"
                            align="start"
                            className="max-h-(--available-height) w-[min(18.5rem,calc(100vw-var(--button-column)))] gap-1 p-1.5"
                            data-testid="layer-switcher"
                        >
                            <LayerSearch value={query} onChange={setQuery} />
                            <div className="min-h-0 overflow-y-auto overscroll-contain">
                                {bases.length > 0 && (
                                    <fieldset>
                                        <legend className={LIST_LABEL}>Basemaps</legend>
                                        <RadioGroup
                                            aria-label="Base layer"
                                            value={selection.base}
                                            onValueChange={(code) => selectBase(String(code))}
                                            className="gap-0"
                                        >
                                            {baseSections(bases).map((section) => (
                                                <fieldset key={section.title}>
                                                    <legend className={SECTION_LABEL}>{section.title}</legend>
                                                    {section.layers.map((layer) => row(layer))}
                                                </fieldset>
                                            ))}
                                        </RadioGroup>
                                    </fieldset>
                                )}
                                {overlays.length + heatmaps.length > 0 && (
                                    <fieldset>
                                        <legend className={LIST_LABEL}>Overlays</legend>
                                        {heatmaps.map((group) => heatmapRows(group))}
                                        {overlays.map((layer) => row(layer))}
                                    </fieldset>
                                )}
                                {shown.length === 0 && (
                                    <p className="px-1 py-1 text-muted-foreground text-sm" role="status">
                                        No layers found
                                    </p>
                                )}
                            </div>
                            <div className="flex flex-col border-border border-t pt-0.5">
                                <Button
                                    variant="ghost"
                                    size="xs"
                                    className="justify-start font-normal"
                                    onClick={() => {
                                        setOpen(false);
                                        setConfigOpen(true);
                                    }}
                                >
                                    <Settings2Icon /> Configure layers
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="xs"
                                    className="justify-start font-normal"
                                    onClick={() => {
                                        setOpen(false);
                                        setCustomCode('');
                                    }}
                                >
                                    <PlusIcon /> Add custom layer
                                </Button>
                            </div>
                        </PopoverContent>
                    </Popover>
                </div>
            </fieldset>
            <ConfigureLayersDialog open={configOpen} onOpenChange={setConfigOpen} />
            {customCode !== null && <CustomLayerDialog code={customCode || null} onClose={() => setCustomCode(null)} />}
        </ControlPortal>
    );
}
