import { useMap } from '@vis.gl/react-maplibre';
import { useEffect, useMemo, useReducer } from 'react';
import { useAppStore } from '@/state/context';
import { nearTo } from './MapEditor';
import { pendingLegs } from './pending-legs';

// A leg that waits for the router (spec route-editing, «Пунктир на ожидающем отрезке»; change pending-leg-feedback):
// dots in the track color run along the straight line from the start of the leg to its end. Before, the leg was a gap,
// and with a cold engine start of 10 to 20 s the route looked hung (design audit 2026-12-14).
//
// The dots are SVG over the map, not a MapLibre layer: a CSS animation of stroke-dashoffset does not repaint the map,
// so the map still becomes idle while a leg waits (the browser tests wait for idle), and prefers-reduced-motion is a
// media query (index.css, .pending-leg). The canvas sources keep the gap: a click on the dots does not insert a point.
// The ends are projected again on each map move.

// the waypoint circle of the editor is radius 6 + outline 2 (edit-style.ts), and 2 px of air
const WAYPOINT_EDGE = 10;

export function PendingLegsOnMap() {
    const { current } = useMap();
    const map = current?.getMap();
    const tracks = useAppStore((state) => state.tracks);
    const legs = useMemo(() => pendingLegs(tracks), [tracks]);
    const waiting = legs.length > 0;
    const [, redraw] = useReducer((count: number) => count + 1, 0);

    useEffect(() => {
        if (!map || !waiting) {
            return;
        }
        map.on('move', redraw);
        map.on('resize', redraw);
        return () => {
            map.off('move', redraw);
            map.off('resize', redraw);
        };
    }, [map, waiting]);

    if (!map || !waiting) {
        return null;
    }
    // the world copy near the view center, as the tool hint does
    const center = map.getCenter();
    return (
        <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden="true" data-testid="pending-legs">
            {legs.map((leg) => {
                const from = nearTo(leg.from, { lat: center.lat, lng: center.lng });
                const a = map.project([from.lng, from.lat]);
                const to = nearTo(leg.to, from);
                const b = map.project([to.lng, to.lat]);
                // the dots start and end at the edge of the waypoint circles, not under them
                const length = Math.hypot(b.x - a.x, b.y - a.y);
                const trim = length > 2 * WAYPOINT_EDGE ? WAYPOINT_EDGE / length : 0;
                const ends = {
                    x1: a.x + (b.x - a.x) * trim,
                    y1: a.y + (b.y - a.y) * trim,
                    x2: b.x - (b.x - a.x) * trim,
                    y2: b.y - (b.y - a.y) * trim,
                };
                return (
                    <g key={leg.key} data-testid="pending-leg">
                        {/* a white ring around each dot: the dots show on satellite imagery and on a dark map */}
                        <line {...ends} className="pending-leg" stroke="#fff" strokeWidth={8} />
                        <line {...ends} className="pending-leg" stroke={leg.color} strokeWidth={5} />
                    </g>
                );
            })}
        </svg>
    );
}
