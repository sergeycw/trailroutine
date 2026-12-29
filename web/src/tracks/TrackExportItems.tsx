import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useRoutePage } from '@/route-page/context';
import { routePending } from '@/routing/line';
import { useTrackActions } from './actions-context';
import type { Track } from './model';

// The link and the files of one track in the track menu of the list. The link has one way for the card, the list and the
// saved routes: the dialog «Share route» (design card-for-own-routes).
export function TrackExportItems({ track }: { track: Track }) {
    const actions = useTrackActions();
    const page = useRoutePage();
    // a leg without the answer of the router is not in a link
    const pending = track.routes?.some(routePending) ?? false;
    return (
        <>
            <DropdownMenuItem disabled={pending} onClick={() => void page.openShare(track)}>
                Share…
            </DropdownMenuItem>
            {/* GPX always has elevations; the label does not say it (the owner 2026-10-29, design trim-track-menus) */}
            <DropdownMenuItem onClick={() => void actions.saveGpx(track)}>Save as GPX</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.saveKml(track)}>Save as KML</DropdownMenuItem>
        </>
    );
}
