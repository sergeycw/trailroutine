import { DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { useElevationProfile } from '@/elevation/context';
import { useRouteEditing } from '@/routing/editing-context';
import { useAppStore } from '@/state/context';
import { useTrackActions } from './actions-context';
import type { Track } from './model';
import { TrackExportItems } from './TrackExportItems';

// The items of the track menu, shared by the row of the list and the «More» menu of the track card (design
// selected-track-card). The texts are from the old client, and the tests find the items by them. card: the card has
// «Edit», «Profile», «Share» and «Delete» as buttons, so its menu has only the other items and needs no onShare.
export function TrackMenuItems({
    track,
    onRename,
    ...place
}: {
    track: Track;
    onRename: (track: Track) => void;
} & ({ card: true } | { card?: false; onShare: (track: Track) => void })) {
    const actions = useTrackActions();
    const editing = useRouteEditing();
    const profile = useElevationProfile();
    const setSharedRoute = useAppStore((state) => state.setSharedRoute);
    return (
        <>
            {/* a click on a line does not start an edit (the owner 2026-12-14): the list needs its own way in */}
            {!place.card && <DropdownMenuItem onClick={() => editing.edit(track.id)}>Edit</DropdownMenuItem>}
            {place.card && track.description && (
                <DropdownMenuItem onClick={() => setSharedRoute(track.id)}>Show description</DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => editing.addSegment(track.id)}>Add segment</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.startAddPoint(track)}>Add point</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onRename(track)}>Rename</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.duplicate(track)}>Duplicate</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.reverse(track)}>Reverse</DropdownMenuItem>
            {!place.card && (
                <DropdownMenuItem onClick={() => profile.open(track.id)}>Show elevation profile</DropdownMenuItem>
            )}
            {/* a Base UI checkbox item does not close the menu by itself (as RadioItem) */}
            <DropdownMenuCheckboxItem
                closeOnClick
                checked={track.measureTicksShown}
                onCheckedChange={(checked) => actions.setMeasureTicks(track, checked)}
            >
                Show distance marks
            </DropdownMenuCheckboxItem>
            {!place.card && (
                <>
                    <DropdownMenuSeparator />
                    <TrackExportItems track={track} onShare={place.onShare} />
                    {/* the removal is the last item, apart from the others and red (design undo-track-delete): it was
                        between Reverse and the profile, one row from a miss */}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => actions.remove(track)}>
                        Delete
                    </DropdownMenuItem>
                </>
            )}
        </>
    );
}
