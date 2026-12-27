import { type FormEvent, useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTrackActions } from '@/tracks/actions-context';
import { DESCRIPTION_LIMIT, type Track } from '@/tracks/model';

// The description goes into the link as a part of the track, so a link that is already sent does not change. The track
// keeps the text for the next link.
export function ShareRouteDialog({ track, onClose }: { track: Track; onClose: () => void }) {
    const actions = useTrackActions();
    // the card takes seconds to draw: it starts while the author writes the description
    useEffect(() => actions.prepareCard(track), [actions, track]);
    const [text, setText] = useState(track.description ?? '');
    const formId = useId();
    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        void actions.shareRoute(track, text);
        onClose();
    };
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Share route</DialogTitle>
                </DialogHeader>
                <form id={formId} onSubmit={onSubmit}>
                    <label className="flex flex-col gap-1.5 font-medium text-sm">
                        Description
                        <textarea
                            className="min-h-32 w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 font-normal text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm touch:text-base"
                            placeholder="What should people know?"
                            maxLength={DESCRIPTION_LIMIT}
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                        />
                    </label>
                </form>
                <DialogFooter>
                    <Button type="submit" form={formId}>
                        Copy link
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
