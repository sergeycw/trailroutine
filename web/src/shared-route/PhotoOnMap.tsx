import { Marker } from '@vis.gl/react-maplibre';
import { useAppStore } from '@/state/context';

// The place of a photo of the route panel (design add-route-photos): a dot while the photo is under the mouse or in
// focus, and after a press on its place in the viewer. The other photos are not on the map: the map stays clean.
export function PhotoOnMap() {
    const point = useAppStore((state) => state.photoPoint);
    if (!point) {
        return null;
    }
    return (
        <Marker longitude={point.lng} latitude={point.lat} className="pointer-events-none">
            <div
                data-testid="photo-point"
                className="size-4 rounded-full border-[3px] border-white bg-primary shadow-md"
            />
        </Marker>
    );
}
