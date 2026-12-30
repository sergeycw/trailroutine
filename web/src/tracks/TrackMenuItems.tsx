import { SaveItems } from '@/account/SaveInCard';
import { DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { useElevationProfile } from '@/elevation/context';
import { useRouteEditing } from '@/routing/editing-context';
import { useTrackActions } from './actions-context';
import type { Track } from './model';
import { TrackExportItems } from './TrackExportItems';

// The items of the track menu. The texts are from the old client, and the tests find the items by them.

interface MenuItemsProps {
    track: Track;
    onRename: (track: Track) => void;
}

// the items that the row of the list shares with the «More» menu of the card
export function TrackEditItems({ track, onRename }: MenuItemsProps) {
    const actions = useTrackActions();
    const editing = useRouteEditing();
    return (
        <>
            <DropdownMenuItem onClick={() => editing.addSegment(track.id)}>Add segment</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.startAddPoint(track)}>Add point</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onRename(track)}>Rename</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.duplicate(track)}>Duplicate</DropdownMenuItem>
            <DropdownMenuItem onClick={() => actions.reverse(track)}>Reverse</DropdownMenuItem>
        </>
    );
}

export function DistanceMarksItem({ track }: { track: Track }) {
    const actions = useTrackActions();
    return (
        // a Base UI checkbox item does not close the menu by itself (as RadioItem)
        <DropdownMenuCheckboxItem
            closeOnClick
            checked={track.measureTicksShown}
            onCheckedChange={(checked) => actions.setMeasureTicks(track, checked)}
        >
            Show distance marks
        </DropdownMenuCheckboxItem>
    );
}

// the removal is the last item, apart from the others and red (design undo-track-delete): it was between Reverse and
// the profile, one row from a miss
export function DeleteItem({ track }: { track: Track }) {
    const actions = useTrackActions();
    return (
        <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => actions.remove(track)}>
                Delete
            </DropdownMenuItem>
        </>
    );
}

export function TrackMenuItems({ track, onRename }: MenuItemsProps) {
    const editing = useRouteEditing();
    const profile = useElevationProfile();
    return (
        <>
            {/* a click on a line does not start an edit (the owner 2026-12-14): the list needs its own way in */}
            <DropdownMenuItem onClick={() => editing.edit(track.id)}>Edit</DropdownMenuItem>
            <TrackEditItems track={track} onRename={onRename} />
            <DropdownMenuItem onClick={() => profile.open(track.id)}>Show elevation profile</DropdownMenuItem>
            <DistanceMarksItem track={track} />
            <DropdownMenuSeparator />
            <SaveItems track={track} />
            <TrackExportItems track={track} />
            <DeleteItem track={track} />
        </>
    );
}
