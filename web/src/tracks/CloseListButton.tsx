import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import { useAppStore } from '@/state/context';

// The cross in the header of the track list and of the saved routes. It does the same as the pressed Tracks button
// (design track-list-stays): a button that opened the list is not a clear way to close it
export function CloseListButton() {
    const setPanel = useAppStore((state) => state.setTracksPanel);
    return (
        <LabelTooltip label="Close list" side="bottom">
            <Button variant="ghost" size="icon-sm" aria-label="Close list" onClick={() => setPanel(null)}>
                <XIcon />
            </Button>
        </LabelTooltip>
    );
}
