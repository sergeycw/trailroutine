import { LayersIcon, MapIcon, PencilIcon, PlusIcon, SatelliteIcon, Settings2Icon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { LabelTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ControlPortal } from '@/map/control-portal';
import { useAppStore } from '@/state/context';
import { savedSelection } from '@/state/store';
import { ConfigureLayersDialog } from './ConfigureLayersDialog';
import { CustomLayerDialog } from './CustomLayerDialog';
import type { LayerDef } from './catalog';
import { isCustomLayerCode } from './custom';
import { LayerSearch, matches } from './LayerSearch';
import {
    CAPSULE_BUTTON,
    circleTarget,
    QuickBases,
    QuickDated,
    QuickOverlays,
    ROW_CIRCLE_RING,
    thumbnailOf,
} from './QuickLayers';
import { isColumnButton, QUICK_BASE_GROUPS, quickGroupOf } from './quick-layers';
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

// The basemaps are in one section for each circle, with the circle image (owner 2026-12-19, variant A, design
// basemap-sections): the three circles did not show which basemaps belong to which circle. A choice in a section is
// the map of that circle (rememberQuickLayer). Dated imagery and custom basemaps belong to no circle: they go last
interface BaseSection {
    title: string;
    image?: string;
    layers: LayerDef[];
}

function baseSections(bases: LayerDef[]): BaseSection[] {
    const sections: BaseSection[] = QUICK_BASE_GROUPS.map((group) => ({
        title: group.title ?? group.codes[0],
        image: thumbnailOf(group.codes[0]),
        layers: bases.filter((layer) => group.codes.includes(layer.code)),
    }));
    sections.push({ title: 'Other', layers: bases.filter((layer) => !BASE_ORDER.includes(layer.code)) });
    return sections.filter((section) => section.layers.length > 0);
}

// The image is from the build (scripts/layer-thumbnails.mjs), the list requests no tiles. Dated imagery has the icon of
// its column button, a custom basemap has no image that the app knows
//
// The layer that a circle selects (circleTarget) has the image as a small circle: 24 px with the ring of the circles,
// and the outline of the marked circle when it is on the map (owner 2026-12-19, variant 3, design
// circle-layer-in-list). The radio button stays only at the basemap on the map: three marked radio buttons did not show
// which basemap is on. The negative margin keeps the text of the row in line with the other rows
function BasePreview({ layer, circle, onMap }: { layer: LayerDef; circle: boolean; onMap: boolean }) {
    const image = thumbnailOf(layer.code);
    if (image) {
        return (
            <img
                src={image}
                alt=""
                draggable={false}
                className={cn(
                    'size-5 shrink-0 rounded-full object-cover',
                    circle && ['-mx-0.5 size-6', ROW_CIRCLE_RING],
                    circle && onMap && 'outline-solid outline-2 outline-primary outline-offset-1',
                )}
            />
        );
    }
    const Icon = layer.dated ? SatelliteIcon : MapIcon;
    return <Icon aria-hidden="true" className="size-5 shrink-0 p-0.5 text-muted-foreground" />;
}

// as the DropdownMenuLabel label: 12 px, muted (the uniformity rule in AGENTS.md)
const LIST_LABEL = 'px-1 py-1 font-medium text-muted-foreground text-xs';
// a section of Basemaps: the same label with the image of its circle, so that the section and the circle look the same
const SECTION_LABEL = 'flex items-center gap-1.5 px-1 pt-1.5 pb-0.5 text-muted-foreground text-xs';

function LayerHint({ layer }: { layer: LayerDef }) {
    if (layer.minZoom === undefined) {
        return null;
    }
    // the zoom is in the units of the old client (Leaflet), as the label "zoom ≥ 12" of its coverage overview
    return <span className="whitespace-nowrap text-muted-foreground text-xs">zoom ≥ {layer.minZoom + 1}</span>;
}

export function LayerSwitcher() {
    const layers = useAppStore((state) => state.layers);
    const settings = useAppStore((state) => state.settings);
    const selection = useAppStore((state) => state.selection);
    const selectBase = useAppStore((state) => state.selectBase);
    const toggleOverlay = useAppStore((state) => state.toggleOverlay);
    const setQuickOverlay = useAppStore((state) => state.setQuickOverlay);
    const chosen = useAppStore((state) => savedSelection(state).base);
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
                // the column buttons have no check box in Configure layers: they are always in the column and here
                return (
                    isColumnButton(layer.code) ||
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
    const overlays = shown
        .filter((layer) => layer.isOverlay)
        .sort((a, b) => a.order - b.order || a.code.localeCompare(b.code));

    const circleLayers = new Set(
        QUICK_BASE_GROUPS.map((group) => circleTarget(group, layers, settings, selection.base, chosen)),
    );

    function setListOpen(next: boolean) {
        setOpen(next);
        if (next) {
            setQuery('');
        }
    }

    // a heatmap replaces the heatmap on the map, as the heatmap button does
    function changeOverlay(code: string) {
        const group = quickGroupOf(code);
        if (group) {
            setQuickOverlay(group, selection.overlays.includes(code) ? null : code);
            return;
        }
        toggleOverlay(code);
    }

    function row(layer: LayerDef) {
        const circle = !layer.isOverlay && circleLayers.has(layer.code);
        const text = (
            <span className={cn(circle && 'font-medium')}>
                {layer.title} <LayerHint layer={layer} />
            </span>
        );
        // a 24 px row (44 px for a finger) with a 14 px font, as menu items (the uniformity rule in AGENTS.md, design uniform-layer-menus)
        const labelClass = 'flex min-h-6 touch:min-h-11 flex-1 cursor-pointer items-center gap-2';
        return (
            <div key={layer.code} className="flex items-center gap-1 px-1">
                {layer.isOverlay ? (
                    <label className={labelClass} data-layer={layer.code}>
                        <Checkbox
                            checked={selection.overlays.includes(layer.code)}
                            onCheckedChange={() => changeOverlay(layer.code)}
                        />
                        {text}
                    </label>
                ) : (
                    <label className={labelClass} data-layer={layer.code} data-circle={circle || undefined}>
                        <RadioGroupItem value={layer.code} />
                        <BasePreview layer={layer} circle={circle} onMap={selection.base === layer.code} />
                        {text}
                    </label>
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
                heatmap and the dated imagery get what is left after the three circles with their gaps */}
            <fieldset className="flex flex-col items-center gap-2">
                <legend className="sr-only">Quick layers</legend>
                {/* the column functions, always present */}
                <div className="-m-1 flex max-h-[calc(100dvh-var(--bottom-inset)-var(--quick-layers-reserve))] w-[calc(var(--map-button)+8px)] flex-col flex-wrap items-center gap-x-4 gap-y-2 overflow-hidden p-1">
                    <QuickBases />
                </div>
                {/* one capsule for what goes over the basemap and for the full list (design chrome-polish): ten equal
                    circles in a column did not show what belongs together */}
                <div className="glass pointer-events-auto flex flex-col items-center rounded-full">
                    <div className="flex max-h-[round(down,calc(100dvh-var(--bottom-inset)-var(--quick-layers-reserve)-3*(var(--map-button)+8px)),var(--capsule-button))] w-(--capsule-button) flex-col flex-wrap gap-x-4 overflow-hidden">
                        <QuickOverlays />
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
                                                    <legend className={SECTION_LABEL}>
                                                        {section.image && (
                                                            <img
                                                                src={section.image}
                                                                alt=""
                                                                draggable={false}
                                                                className="size-3.5 rounded-full object-cover"
                                                            />
                                                        )}
                                                        {section.title}
                                                    </legend>
                                                    {section.layers.map((layer) => row(layer))}
                                                </fieldset>
                                            ))}
                                        </RadioGroup>
                                    </fieldset>
                                )}
                                {overlays.length > 0 && (
                                    <fieldset>
                                        <legend className={LIST_LABEL}>Overlays</legend>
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
