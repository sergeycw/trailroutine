import type { Map as MaplibreMap } from 'maplibre-gl';
import { type RefObject, useLayoutEffect } from 'react';
import { nearTo } from '@/routing/MapEditor';
import type { LatLng } from '@/tracks/model';

// The position of a small box at a map point (the Join and Shortcut hint, the name field of a track point): above the
// point, or below it if there is not enough space above. If the point is outside the visible part, the box stays at
// its edge and does not disappear. The position goes to the style on each map move and size change, past React.

// the gap between the point and the box, px
const GAP = 12;
// margins of the visible part: at the top, the editor row (over the full width, although the row is only on the left),
// at the right, the control column, at the bottom, the profile button and the scale bar above the bottom panels
// (--bottom-inset). MARGIN is the gap to the window edge, to the row and to the screen keyboard
const INSET = { right: 64, bottom: 60 };
const MARGIN = 8;

// The row has one or two lines (EditPanel.tsx), so its bottom is measured. Without a row, the place of one line
function topInset(): number {
    const row = document.querySelector('[data-top-row]');
    return (row ? row.getBoundingClientRect().bottom : 64) + MARGIN;
}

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
            // the screen keyboard makes only the visual viewport smaller: the map keeps its size under the keyboard, and
            // iOS can also scroll the visual viewport down
            const view = window.visualViewport;
            const viewTop = view?.offsetTop ?? 0;
            const viewBottom = view ? viewTop + view.height : container.clientHeight;
            const maxX = container.clientWidth - INSET.right - width;
            const maxY = Math.min(
                container.clientHeight - inset.offsetHeight - INSET.bottom - height,
                viewBottom - MARGIN - height,
            );
            // above the keyboard of a phone on its side there is no height for both: the box covers the row
            const minY = Math.max(viewTop + MARGIN, Math.min(topInset(), maxY));
            const above = point.y - GAP - height;
            const y = above >= minY ? above : point.y + GAP;
            const x = point.x - width / 2;
            node.style.transform = `translate(${clamp(x, MARGIN, maxX)}px, ${clamp(y, minY, maxY)}px)`;
        };
        place();
        map.on('move', place);
        map.on('resize', place);
        window.visualViewport?.addEventListener('resize', place);
        window.visualViewport?.addEventListener('scroll', place);
        // the box width (a font loaded) and the bottom panels (the profile opened) change without a map move
        const observer = new ResizeObserver(place);
        observer.observe(node);
        observer.observe(inset);
        return () => {
            map.off('move', place);
            map.off('resize', place);
            window.visualViewport?.removeEventListener('resize', place);
            window.visualViewport?.removeEventListener('scroll', place);
            observer.disconnect();
        };
    }, [map, origin, ref, probe]);
}

// a window narrower than the box (max < min) takes min: the box stays at the left or top margin, not outside the edge
function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, max));
}
