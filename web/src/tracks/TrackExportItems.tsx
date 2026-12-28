import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useTrackActions } from './actions-context';
import type { Track } from './model';

// Files of one track: menu items shared by the track menu in the list and the «Save track» menu of the editor. The link
// of one route is only on its page (design route-page).
export function TrackExportItems({ track }: { track: Track }) {
    const actions = useTrackActions();
    return (
        <>
            {/* GPX always has elevations; the label does not say it (the owner 2026-10-29, design trim-track-menus) */}
            <DropdownMenuItem onClick={() => void actions.saveGpx(track)}>Save as GPX</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.saveKml(track)}>Save as KML</DropdownMenuItem>
        </>
    );
}
