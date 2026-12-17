import { AttributionControl, GeolocateControl, ScaleControl, useMap } from '@vis.gl/react-maplibre';
import { BinocularsIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LabelTooltip } from '@/components/ui/tooltip';
import { config } from '@/config';
import { routingAttribution } from '@/engine/credit';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/state/context';
import { useStreetView } from '@/streetview/context';
import { ControlPortal } from './control-portal';
import { forgetPosition, savePosition } from './locate';

// The map buttons on the right under the quick layers (three zones, design layout-three-zones and layer-thumbnails):
// Street View, zoom as a capsule, MapLibre geolocation; the scale bar and the attribution are at the bottom left
// (design map-chrome). Custom controls use ControlPortal (control-portal.tsx). The controls look like round glass, the
// rules are in index.css.

// Zoom: buttons with the markup and the classes of the MapLibre NavigationControl (the icons come from its CSS, the
// tests look for .maplibregl-ctrl-zoom-in), as a capsule without the zoom number (design layout-three-zones); the zoom
// is necessary only to disable the buttons at the limits. There is no compass: the map rotation is off (BaseMap)
function ZoomControl() {
    const { current } = useMap();
    const map = current?.getMap();
    const [zoom, setZoom] = useState(() => map?.getZoom() ?? 0);
    useEffect(() => {
        if (!map) {
            return;
        }
        const update = () => setZoom(map.getZoom());
        update();
        map.on('zoom', update);
        return () => {
            map.off('zoom', update);
        };
    }, [map]);
    return (
        <ControlPortal className="maplibregl-ctrl-group zoom-control">
            <LabelTooltip label="Zoom in">
                <button
                    type="button"
                    className="maplibregl-ctrl-zoom-in"
                    aria-label="Zoom in"
                    disabled={map !== undefined && zoom >= map.getMaxZoom()}
                    onClick={(event) => map?.zoomIn({}, { originalEvent: event.nativeEvent })}
                >
                    <span className="maplibregl-ctrl-icon" aria-hidden="true" />
                </button>
            </LabelTooltip>
            <LabelTooltip label="Zoom out">
                <button
                    type="button"
                    className="maplibregl-ctrl-zoom-out"
                    aria-label="Zoom out"
                    disabled={map !== undefined && zoom <= map.getMinZoom()}
                    onClick={(event) => map?.zoomOut({}, { originalEvent: event.nativeEvent })}
                >
                    <span className="maplibregl-ctrl-icon" aria-hidden="true" />
                </button>
            </LabelTooltip>
        </ControlPortal>
    );
}

// Street View mode (the button and Alt+P of the old panorama control; code, not key: on macOS Alt changes the
// character)
function StreetViewControl() {
    const streetView = useStreetView();
    const enabled = useAppStore((state) => state.streetView.enabled);
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            // in an input field, Option+P on macOS is the character «π», not Street View (the name field in the
            // editor, Rename)
            const target = event.target instanceof HTMLElement ? event.target : null;
            if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA'].includes(target.tagName))) {
                return;
            }
            if (event.altKey && event.code === 'KeyP') {
                event.preventDefault();
                streetView.toggle();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [streetView]);
    return (
        <ControlPortal className="maplibregl-ctrl-group street-view-control">
            <LabelTooltip label="Street View (Alt+P)">
                <button
                    type="button"
                    // the MapLibre CSS outside @layer sets display: block and a transparent background on the group
                    // buttons: flex and the pressed background need !
                    className={cn(
                        'flex! items-center justify-center [&_svg]:size-[18px]',
                        enabled && 'bg-primary! text-primary-foreground',
                    )}
                    aria-label="Street View"
                    aria-pressed={enabled}
                    onClick={() => streetView.toggle()}
                >
                    <BinocularsIcon />
                </button>
            </LabelTooltip>
        </ControlPortal>
    );
}

// The error texts are locationErrorMessage of the old client (src/App.js)
export function geolocationErrorMessage(code: number, message: string): string {
    switch (code) {
        case 0:
            return 'Your browser does not support geolocation.';
        case 1:
            return 'Geolocation is blocked for this site. Please, enable in browser setting.';
        case 2:
            return 'Failed to acquire position for unknown reason.';
        default:
            return `Geolocation error: ${message}`;
    }
}

// A disabled geolocation button (access denied before, or no API) gets no click, and the tooltip «Location not
// available» shows only on hover, which is not possible on a phone (spec web-client, «Геолокация недоступна»). While
// the button is disabled, it lets the pointer through, and the control container catches the click: a toast with the
// reason
function useDisabledGeolocateToast(notify: (title: string) => void) {
    const { current } = useMap();
    const map = current?.getMap();
    useEffect(() => {
        const button = map?.getContainer().querySelector<HTMLButtonElement>('.maplibregl-ctrl-geolocate');
        const group = button?.parentElement;
        if (!button || !group) {
            return;
        }
        // the button holds the tooltip «Location not available»; while the button lets the pointer through, the group
        // has the same tooltip
        const sync = () => {
            button.style.pointerEvents = button.disabled ? 'none' : '';
            group.title = button.disabled ? button.title : '';
        };
        sync();
        const observer = new MutationObserver(sync);
        observer.observe(button, { attributes: true, attributeFilter: ['disabled'] });
        const onClick = (event: MouseEvent) => {
            if (button.disabled && event.target === group) {
                notify('geolocation' in navigator ? geolocationErrorMessage(1, '') : geolocationErrorMessage(0, ''));
            }
        };
        group.addEventListener('click', onClick);
        return () => {
            observer.disconnect();
            group.removeEventListener('click', onClick);
        };
    }, [map, notify]);
}

// The attribution is an (i) button on a computer too (design map-chrome and attribution-auto-collapse). On the first visit
// of a browser it is expanded, and it collapses by itself 5 s after the map loads. On later visits it is collapsed from
// the start. A map move by the user collapses it at once. The OSMF guideline permits this and not less: 5 s, or an
// interaction with the map, and no repeat at later visits
// (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines, «Interactive maps»)
const ATTRIBUTION_OPEN_MS = 5000;
const ATTRIBUTION_COLLAPSE_MS = 250;
const EXPANDED = 'maplibregl-compact-show';

// To collapse, do the same as _updateCompactMinimize of MapLibre: remove the class. The container has an automatic width,
// and CSS cannot animate it to the size of the button in all browsers, so this animates the measured size
function collapseSlowly(box: HTMLElement): Animation | null {
    const inner = box.querySelector<HTMLElement>('.maplibregl-ctrl-attrib-inner');
    if (!inner || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        box.classList.remove(EXPANDED);
        return null;
    }
    const { width, height } = box.getBoundingClientRect();
    const { padding } = getComputedStyle(box);
    // the text keeps its lines while the box gets narrow
    inner.style.width = `${inner.getBoundingClientRect().width}px`;
    inner.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ATTRIBUTION_COLLAPSE_MS, fill: 'none' });
    const animation = box.animate(
        [
            { width: `${width}px`, height: `${height}px`, padding, overflow: 'hidden' },
            // the padding too: with it, the box cannot get as narrow as the button
            { width: '28px', height: '28px', padding: '0px', overflow: 'hidden' },
        ],
        { duration: ATTRIBUTION_COLLAPSE_MS, easing: 'ease-in-out' },
    );
    animation.onfinish = () => {
        box.classList.remove(EXPANDED);
        inner.style.width = '';
    };
    animation.oncancel = () => {
        inner.style.width = '';
    };
    return animation;
}

function useAttributionCollapse(open: boolean) {
    const { current } = useMap();
    const map = current?.getMap();
    useEffect(() => {
        const box = map?.getContainer().querySelector<HTMLElement>('.maplibregl-ctrl-attrib');
        if (!map || !box) {
            return;
        }
        let timer: ReturnType<typeof setTimeout> | undefined;
        let animation: Animation | null = null;
        // the timer works one time: after any action of the user the attribution is under their control
        const stopTimer = () => {
            clearTimeout(timer);
            map.off('load', startTimer);
            animation?.cancel();
            animation = null;
        };
        const collapseByTimer = () => {
            // the user reads the text or goes to a link in it
            if (box.matches(':hover, :focus-within')) {
                timer = setTimeout(collapseByTimer, 1000);
                return;
            }
            animation = collapseSlowly(box);
        };
        function startTimer() {
            timer = setTimeout(collapseByTimer, ATTRIBUTION_OPEN_MS);
        }
        // MapLibre itself collapses it only on drag, but the wheel, a pinch and the zoom buttons are moves too.
        // Programmatic moves (the view from the address, fitBounds of tracks, geolocation at the visit) have no
        // originalEvent and do not collapse it
        const onMove = (event: { originalEvent?: Event }) => {
            if (event.originalEvent) {
                stopTimer();
                box.classList.remove(EXPANDED);
            }
        };
        const button = box.querySelector('.maplibregl-ctrl-attrib-button');
        map.on('movestart', onMove);
        button?.addEventListener('click', stopTimer);
        if (!open) {
            // without a text yet, the control has no class compact, and MapLibre adds it together with the expanded
            // state when the first text comes: with the class already there, it leaves the state as it is
            box.classList.add('maplibregl-compact');
            box.classList.remove(EXPANDED);
        } else if (map.loaded()) {
            startTimer();
        } else {
            map.once('load', startTimer);
        }
        return () => {
            stopTimer();
            map.off('movestart', onMove);
            button?.removeEventListener('click', stopTimer);
        };
    }, [map, open]);
}

export interface MapButtonsProps {
    notify: (title: string) => void;
    storage: Storage | null;
    // the attribution is expanded at the start: the first visit of the browser
    attributionOpen: boolean;
}

export function MapButtons({ notify, storage, attributionOpen }: MapButtonsProps) {
    useDisabledGeolocateToast(notify);
    useAttributionCollapse(attributionOpen);
    return (
        <>
            <StreetViewControl />
            <ZoomControl />
            <GeolocateControl
                position="top-right"
                trackUserLocation
                // MapLibre has a 6 s timeout: on a phone the first GPS fix takes longer; the old one had no timeout
                positionOptions={{ enableHighAccuracy: true, timeout: 30_000, maximumAge: 0 }}
                // maxAutoZoom 17 of the old client, in MapLibre zoom
                fitBoundsOptions={{ maxZoom: 16 }}
                onGeolocate={(event) =>
                    savePosition(storage, { lat: event.coords.latitude, lng: event.coords.longitude })
                }
                onError={(event) => {
                    if (event.code === 1) {
                        forgetPosition(storage);
                    }
                    notify(geolocationErrorMessage(event.code, event.message));
                }}
            />
            {/* the attribution and the scale bar at the bottom left: at the bottom center is the profile button
                (MapActions); MapLibre puts each next bottom control higher, so the scale bar is above the attribution.
                maxWidth 80 (MapLibre has 100): the collapsed column fits to the left of the profile button on a phone
                (design map-chrome) */}
            <AttributionControl
                position="bottom-left"
                compact
                customAttribution={routingAttribution(config.routingEngine)}
            />
            <ScaleControl position="bottom-left" unit="metric" maxWidth={80} />
        </>
    );
}
