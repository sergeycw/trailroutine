import {
    BikeIcon,
    EclipseIcon,
    FlameIcon,
    FootprintsIcon,
    SatelliteIcon,
    TypeIcon,
    WavesHorizontalIcon,
    WaypointsIcon,
} from 'lucide-react';
import { type ComponentType, useEffect, useRef } from 'react';
import { ROUND_BUTTON } from '@/components/round-button';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/state/context';
import { savedSelection } from '@/state/store';
import type { LayerDef } from './catalog';
import { COLUMN_OVERLAYS, QUICK_OVERLAY_GROUPS, type QuickLayerGroup, quickTarget } from './quick-layers';
import { DEFAULT_SELECTION } from './selection';
import { isListed, type LayerSettings } from './settings';

// Quick layers on the right (design layer-thumbnails, design pinned-basemaps): the circles of the pinned basemaps, the
// Strava heatmap button, the mountain shade button (design shade-always-pinned), the buttons of the pinned overlays
// (design pinned-overlays) and the dated imagery button. They are the choice of one click; all layers are in the list
// of the All layers button in LayerSwitcher (design layers-one-list: before, each button had a menu under a badge,
// design quick-layer-menus).

// Overlay button icons by the first code of a group in QUICK_OVERLAY_GROUPS or by a code of COLUMN_OVERLAYS or
// PINNABLE_OVERLAYS. Icons
// instead of previews: overlay tiles are transparent
const OVERLAY_ICONS: Record<string, ComponentType> = {
    Sa: FlameIcon,
    Sh: EclipseIcon,
    Ct: WavesHorizontalIcon,
    Gh: TypeIcon,
    Wh: FootprintsIcon,
    Wc: BikeIcon,
    Ot: WaypointsIcon,
};

// Images from the build (scripts/layer-thumbnails.mjs): the app does not request tiles for the previews. Vite puts
// files smaller than 4 KB into the bundle (assetsInlineLimit)
const THUMBNAILS = import.meta.glob<string>('./thumbnails/*.webp', { eager: true, import: 'default' });

export function thumbnailOf(code: string): string | undefined {
    return THUMBNAILS[`./thumbnails/${code}.webp`];
}

// A round button inside a MapLibre control: its CSS outside @layer sets the background rgba(0, 0, 0, 0.05) on
// .maplibregl-ctrl button on hover and on press, and overrides the hover of ROUND_BUTTON, hence the !
const CIRCLE_BUTTON = cn(ROUND_BUTTON, 'hover:bg-white! active:bg-white!');

// A button of the layers capsule (LayerSwitcher, design chrome-polish): the capsule is the glass, the button is a circle
// of 34 px in it, as the buttons of the zoom capsule
export const CAPSULE_BUTTON =
    'size-(--capsule-button) touch:size-(--capsule-button) rounded-full hover:bg-black/5! active:bg-black/5!';

// Pressed buttons have the --primary fill, as Street View (MapButtons); the hover of a ghost button darkens the icon,
// so a pressed button has its own hover
const PRESSED =
    'bg-primary! text-primary-foreground hover:bg-primary/90! hover:text-primary-foreground active:bg-primary/90!';

// The ring and the shadow of a basemap circle (owner 2026-10-29, variant C, design quick-circle-contrast): without
// them, a light preview (Google Map) merged with a light map. The shadow is not wider than the column padding (py-1,
// pr-1 in LayerSwitcher): otherwise the overflow-hidden of the column would cut it with a step. With !: glass sets its
// own shadow
const CIRCLE_RING = 'shadow-[0_0_0_1.5px_rgb(0_0_0/0.45),0_1px_4px_rgb(0_0_0/0.35)]!';

// The layers of a group that its button can select: no layer that is unchecked in Configure layers (the check box of a
// group layer is on by default, listedByDefault), except the layer that is on the map now and the first layer of the
// group, which is the button itself
export function choices(
    group: QuickLayerGroup,
    layers: ReadonlyMap<string, LayerDef>,
    settings: LayerSettings,
    current: string | undefined,
): string[] {
    return group.codes.filter((code) => {
        const layer = layers.get(code);
        return layer && (code === group.codes[0] || code === current || isListed(layer, settings));
    });
}

// The circles are the pinned basemaps (owner 2026-12-19, design pinned-basemaps; research basemap-circles.md): a
// circle always selects its own basemap, and only the pin in All layers changes the circles. Before, a circle was a
// type that remembered the last basemap of its group, and a choice in All layers changed it without a sign. A circle
// is marked when its basemap is on the map, as the radio in All layers; during a basemap fallback (Of → Tt) the
// circle of Of is not marked, and a press tries Of again (selectBase resets the fallback)
export function QuickBases() {
    const layers = useAppStore((state) => state.layers);
    const pinned = useAppStore((state) => state.settings.pinned);
    const selected = useAppStore((state) => state.selection.base);
    const selectBase = useAppStore((state) => state.selectBase);
    return pinned.flatMap((code) => {
        const layer = layers.get(code);
        if (!layer) {
            return [];
        }
        const current = selected === code;
        return (
            <LabelTooltip key={code} label={layer.title}>
                <Button
                    variant="ghost"
                    size="icon-lg"
                    className={cn(
                        CIRCLE_BUTTON,
                        CIRCLE_RING,
                        'overflow-hidden p-0',
                        // outline-solid: Button has outline-none, and cn replaces it only with the same property
                        current && 'outline-solid outline-2 outline-primary outline-offset-2',
                    )}
                    aria-label={layer.title}
                    aria-pressed={current}
                    onClick={() => selectBase(code)}
                >
                    {/* no pointer: otherwise the mouse drags the image, and the click does not reach the button */}
                    <img
                        src={thumbnailOf(code)}
                        alt=""
                        draggable={false}
                        className="pointer-events-none size-full object-cover"
                    />
                </Button>
            </LabelTooltip>
        );
    });
}

// The heatmap button is the check box «Strava heatmap» of All layers: it turns the heatmap on and off, and the radio of
// the kind in All layers decides which heatmap (design pinned-basemaps)
export function QuickOverlays() {
    return QUICK_OVERLAY_GROUPS.map((group) => <QuickOverlay key={group.codes[0]} group={group} />);
}

function QuickOverlay({ group }: { group: QuickLayerGroup }) {
    const layers = useAppStore((state) => state.layers);
    const settings = useAppStore((state) => state.settings);
    const enabled = useAppStore((state) => state.selection.overlays);
    const setQuickOverlay = useAppStore((state) => state.setQuickOverlay);
    const main = layers.get(group.codes[0]);
    const Icon = OVERLAY_ICONS[group.codes[0]];
    if (!main || !Icon) {
        return null;
    }
    const current = group.codes.find((code) => enabled.includes(code));
    const target = quickTarget(group, settings.quickLayers, current, choices(group, layers, settings, current));
    const title = layers.get(target)?.title ?? main.title;
    return (
        <LabelTooltip label={title}>
            <Button
                variant="ghost"
                size="icon-lg"
                className={cn(CAPSULE_BUTTON, current && PRESSED)}
                aria-label={title}
                aria-pressed={current !== undefined}
                onClick={() => setQuickOverlay(group, current ? null : target)}
            >
                <Icon />
            </Button>
        </LabelTooltip>
    );
}

// The permanent overlay buttons come first (COLUMN_OVERLAYS, design shade-always-pinned), then the pinned ones. A button
// is the check box of its overlay in All layers (design pinned-overlays): only the pin adds or removes a pinned button,
// and the pin does not turn the overlay on or off
export function QuickOverlayButtons() {
    const layers = useAppStore((state) => state.layers);
    const pinned = useAppStore((state) => state.settings.pinnedOverlays);
    const enabled = useAppStore((state) => state.selection.overlays);
    const toggleOverlay = useAppStore((state) => state.toggleOverlay);
    return [...COLUMN_OVERLAYS, ...pinned].flatMap((code) => {
        const layer = layers.get(code);
        const Icon = OVERLAY_ICONS[code];
        if (!layer || !Icon) {
            return [];
        }
        const current = enabled.includes(code);
        return (
            <LabelTooltip key={code} label={layer.title}>
                <Button
                    variant="ghost"
                    size="icon-lg"
                    className={cn(CAPSULE_BUTTON, current && PRESSED)}
                    aria-label={layer.title}
                    aria-pressed={current}
                    onClick={() => toggleOverlay(code)}
                >
                    <Icon />
                </Button>
            </LabelTooltip>
        );
    });
}

// Dated imagery has its own button under the previews (owner 2026-10-12, design quick-dated-imagery): a click selects
// it, the next click returns the basemap that was selected before it, or, without one (a link with l=Hls at once), the
// default basemap. The button is present even if Configure layers hides the layer: it is a function, not a list row
export function QuickDated() {
    const layers = useAppStore((state) => state.layers);
    const selected = useAppStore((state) => state.selection.base);
    // after the fallback from Tracestrack to OSM, return to Tracestrack: a fallback is not a selection and must not go
    // into the circle memory
    const chosen = useAppStore((state) => savedSelection(state).base);
    const selectBase = useAppStore((state) => state.selectBase);
    const lastBase = useRef<string | null>(null);
    const dated = [...layers.values()].find((layer) => layer.dated);
    const active = dated !== undefined && selected === dated.code;
    useEffect(() => {
        if (!layers.get(selected)?.dated) {
            lastBase.current = chosen;
        }
    }, [layers, selected, chosen]);
    if (!dated) {
        return null;
    }
    return (
        <LabelTooltip label={dated.title}>
            <Button
                variant="ghost"
                size="icon-lg"
                className={cn(CAPSULE_BUTTON, active && PRESSED)}
                aria-label={dated.title}
                aria-pressed={active}
                onClick={() => {
                    if (!active) {
                        selectBase(dated.code);
                        return;
                    }
                    // the previous basemap can be gone (a deleted custom layer): then the default basemap
                    const previous = lastBase.current;
                    selectBase(previous && layers.has(previous) ? previous : DEFAULT_SELECTION.base);
                }}
            >
                <SatelliteIcon />
            </Button>
        </LabelTooltip>
    );
}
