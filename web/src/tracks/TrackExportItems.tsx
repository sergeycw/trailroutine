import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useTrackActions } from './actions-context';
import type { Track } from './model';

// Export and link of one track: menu items shared by the track menu in the list, the «Share» menu of the track card and
// the «Share track» menu of the editor (design editor-name-share). «Share route…» is the only way to a link for one
// track: a second item that copied a link at once gave a link without photos and a description (design one-share-entry).
// onShare opens ShareRouteDialog, which the caller renders outside the menu: a closed menu unmounts its content.
export function TrackExportItems({ track, onShare }: { track: Track; onShare: (track: Track) => void }) {
    const actions = useTrackActions();
    return (
        <>
            <DropdownMenuItem onClick={() => onShare(track)}>Share route…</DropdownMenuItem>
            {/* GPX always has elevations; the label does not say it (the owner 2026-10-29, design trim-track-menus) */}
            <DropdownMenuItem onClick={() => void actions.saveGpx(track)}>Save as GPX</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.saveKml(track)}>Save as KML</DropdownMenuItem>
        </>
    );
}
