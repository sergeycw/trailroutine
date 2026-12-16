import { useMap } from '@vis.gl/react-maplibre';
import { useMemo, useRef } from 'react';
import { useAtPoint } from '@/map/at-point';
import { useAppStore } from '@/state/context';
import { toolOrigin } from './line-tools';

// The hint for the Join and Shortcut choice at the point that the choice starts from (mock-up 4a, design
// editor-hint-at-point). Clicks go through the hint to the map: under it there can be a line that the user clicks.
export function ToolHintOnMap() {
    const { current } = useMap();
    const map = current?.getMap();
    const tool = useAppStore((state) => state.lineTool);
    const line = useAppStore((state) => state.routeEdit?.line);
    // Shortcut mid-link gives a new projection point on each call: without memo, the effect would rerun on each render
    const origin = useMemo(() => (tool && line ? toolOrigin(line, tool) : null), [tool, line]);
    const ref = useRef<HTMLDivElement>(null);
    const probe = useRef<HTMLDivElement>(null);
    useAtPoint(map, origin, ref, probe);

    if (!tool || !origin) {
        return null;
    }
    const hint = tool.kind === 'join' ? 'Click a track line to join it' : 'Click the line where the shortcut ends';
    // font-sans: inside the map, the font from the MapLibre CSS applies
    return (
        <>
            <div ref={probe} className="pointer-events-none invisible absolute bottom-0 h-(--bottom-inset)" />
            <div
                ref={ref}
                className="glass pointer-events-none absolute top-0 left-0 z-10 max-w-[calc(100%-64px)] truncate rounded-lg px-2.5 py-1 font-medium font-sans text-xs"
                data-testid="tool-hint"
            >
                {hint}
            </div>
        </>
    );
}
