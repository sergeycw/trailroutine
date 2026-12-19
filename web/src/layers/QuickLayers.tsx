import { FlameIcon, SatelliteIcon } from 'lucide-react';
import { type ComponentType, useEffect, useRef } from 'react';
import { ROUND_BUTTON } from '@/components/round-button';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/state/context';
import { savedSelection } from '@/state/store';
import type { LayerDef } from './catalog';
import { QUICK_BASE_GROUPS, QUICK_OVERLAY_GROUPS, type QuickLayerGroup, quickTarget } from './quick-layers';
import { DEFAULT_SELECTION } from './selection';
import { isListed, type LayerSettings } from './settings';

// Quick layers on the right (design layer-thumbnails, design three-quick-bases): three basemap circles by type, the
// Strava heatmap button and the dated imagery button. They are the choice of one click; all layers, also the other
// layers of the groups, are in the list of the All layers button in LayerSwitcher (design layers-one-list: before, each
// button had a menu under a badge, design quick-layer-menus).

// Overlay button icons by the first code of a group in QUICK_OVERLAY_GROUPS. Icons instead of previews: overlay tiles
// are transparent
const OVERLAY_ICONS: Record<string, ComponentType> = { Sa: FlameIcon };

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

// The same ring for the small circle of a row in All layers (design circle-layer-in-list): a smaller shadow, as the
// image is 24 px, not 36 px
export const ROW_CIRCLE_RING = 'shadow-[0_0_0_1.5px_rgb(0_0_0/0.45),0_1px_3px_rgb(0_0_0/0.3)]';

// The layers of a group that its button can select: no layer that is unchecked in Configure layers (the check box of a
// group layer is on by default, listedByDefault), except the layer that is on the map now and the first layer of the
// group, which is the button itself
function choices(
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

// The layer that a click on a basemap circle selects. selected is the basemap on the map, chosen is the user selection:
// during a basemap fallback (Of → Tt), the map shows the fallback basemap, and the selection is the basemap that the
// fallback started from. The click target is the user selection, not the fallback basemap: otherwise a click on the
// marked topo map circle during the OpenFreeMap fallback would record Tracestrack as the selection and would continue
// to spend its quota (diff review of openfreemap-default-basemap). All layers marks the same layer in the section of
// the circle (design circle-layer-in-list)
export function circleTarget(
    group: QuickLayerGroup,
    layers: ReadonlyMap<string, LayerDef>,
    settings: LayerSettings,
    selected: string,
    chosen: string,
): string {
    const current = group.codes.includes(selected) ? selected : undefined;
    return quickTarget(
        group,
        settings.quickLayers,
        group.codes.includes(chosen) ? chosen : current,
        choices(group, layers, settings, current),
    );
}

// The three circles are always the same types QUICK_BASE_GROUPS (owner 2026-10-28), even if Configure layers hides the
// basemap of a circle: this is a column function, as QuickDated. A circle is a type, not a basemap (owner 2026-10-29,
// design quick-layer-menus): the image is of the first basemap of the group, the circle is marked for any basemap of
// the group, and a click selects the last selected basemap of the group (quickTarget)
export function QuickBases() {
    return QUICK_BASE_GROUPS.map((group) => <QuickBase key={group.codes[0]} group={group} />);
}

function QuickBase({ group }: { group: QuickLayerGroup }) {
    const layers = useAppStore((state) => state.layers);
    const settings = useAppStore((state) => state.settings);
    const selected = useAppStore((state) => state.selection.base);
    const chosen = useAppStore((state) => savedSelection(state).base);
    const selectBase = useAppStore((state) => state.selectBase);
    const main = layers.get(group.codes[0]);
    if (!main) {
        return null;
    }
    const current = group.codes.includes(selected) ? selected : undefined;
    const target = circleTarget(group, layers, settings, selected, chosen);
    const title = layers.get(target)?.title ?? main.title;
    return (
        <LabelTooltip label={title}>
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
                aria-label={title}
                aria-pressed={current !== undefined}
                onClick={() => selectBase(target)}
            >
                {/* no pointer: otherwise the mouse drags the image, and the click does not reach the button */}
                <img
                    src={thumbnailOf(main.code)}
                    alt=""
                    draggable={false}
                    className="pointer-events-none size-full object-cover"
                />
            </Button>
        </LabelTooltip>
    );
}

// The overlay button is like a basemap circle: it turns on the group layer that was selected last and turns off the
// group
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
