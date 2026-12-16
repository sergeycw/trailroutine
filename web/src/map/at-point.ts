import type { Map as MaplibreMap } from 'maplibre-gl';
import { type RefObject, useLayoutEffect } from 'react';
import { nearTo } from '@/routing/MapEditor';
import type { LatLng } from '@/tracks/model';

// The position of a small box at a map point (the Join and Shortcut hint, the name field of a track point): above the
// point, or below it if there is not enough space above. If the point is outside the visible part, the box stays at
// its edge and does not disappear. The position goes to the style on each map move and size change, past React.

// the gap between the point and the box, px
const GAP = 12;
// margins of the visible part: at the top, the editor row (top-3 in TopBar.tsx + h-13 in EditPanel.tsx; over the full
// width, although the row is only on the left), at the right, the control column, at the bottom, the profile button and
// the scale bar above the bottom panels (--bottom-inset)
const INSET = { top: 72, right: 56, bottom: 60, left: 8 };

// probe: an invisible element with the height --bottom-inset: the variable is a calc(…) string, getPropertyValue
// returns it as text, not a number
export function useAtPoint(
    map: MaplibreMap | undefined,
    origin: LatLng | null,
    ref: RefObject<HTMLElement | null>,
    probe: RefObject<HTMLElement | null>,
) {
    // before the paint: otherwise, for one frame, the box stands in the map corner
    useLayoutEffect(() => {
        const node = ref.current;
        const inset = probe.current;
        if (!map || !node || !inset || !origin) {
            return;
        }
        const place = () => {
            // the world copy near the view center: a point from a neighbor copy would go outside the edge
            const center = map.getCenter();
            const at = nearTo(origin, { lat: center.lat, lng: center.lng });
            const point = map.project([at.lng, at.lat]);
            const container = map.getContainer();
            const width = node.offsetWidth;
            const height = node.offsetHeight;
            const maxX = container.clientWidth - INSET.right - width;
            const maxY = container.clientHeight - inset.offsetHeight - INSET.bottom - height;
            const above = point.y - GAP - height;
            const y = above >= INSET.top ? above : point.y + GAP;
            const x = point.x - width / 2;
            node.style.transform = `translate(${clamp(x, INSET.left, maxX)}px, ${clamp(y, INSET.top, maxY)}px)`;
        };
        place();
        map.on('move', place);
        map.on('resize', place);
        // the box width (a font loaded) and the bottom panels (the profile opened) change without a map move
        const observer = new ResizeObserver(place);
        observer.observe(node);
        observer.observe(inset);
        return () => {
            map.off('move', place);
            map.off('resize', place);
            observer.disconnect();
        };
    }, [map, origin, ref, probe]);
}

// a window narrower than the box (max < min) takes min: the box stays at the left or top margin, not outside the edge
function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, max));
}
