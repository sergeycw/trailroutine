import { type FormEvent, useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTrackActions } from '@/tracks/actions-context';
import { DESCRIPTION_LIMIT, type Track } from '@/tracks/model';
import type { RoutePhoto } from '@/tracks/photos';
import { PhotoChoice } from './PhotoChoice';
import { PHOTOS_MIN } from './photo-search';

// The description and the photos go into the link as a part of the track, so a link that is already sent does not change. The track
// keeps both for the next link.
export function ShareRouteDialog({ track, onClose }: { track: Track; onClose: () => void }) {
    const actions = useTrackActions();
    // the card takes seconds to draw: it starts while the author writes the description
    useEffect(() => actions.prepareCard(track), [actions, track]);
    const [text, setText] = useState(track.description ?? '');
    const { photos, searching, remove } = useRoutePhotos(track);
    const formId = useId();
    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        void actions.shareRoute(track, text, photos);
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
                            className="min-h-32 w-full resize-y rounded-sm border border-input bg-transparent px-2.5 py-2 font-normal text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm touch:text-base"
                            placeholder="What should people know?"
                            maxLength={DESCRIPTION_LIMIT}
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                        />
                    </label>
                </form>
                <PhotoChoice photos={photos ?? []} searching={searching} onRemove={remove} />
                <DialogFooter>
                    <Button type="submit" form={formId}>
                        Copy link
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// The photos of the track, or the found ones when the track has none yet. An empty list of the track is a choice of the
// author too: the app does not search again. Fewer than PHOTOS_MIN found photos are not a row: they stay undefined, and
// the next link searches again.
function useRoutePhotos(track: Track) {
    const actions = useTrackActions();
    const [found, setFound] = useState<readonly RoutePhoto[]>(track.photos ?? []);
    const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
    const [searching, setSearching] = useState(!track.photos);
    useEffect(() => {
        if (track.photos) {
            return;
        }
        const search = new AbortController();
        void actions.findPhotos(track, setFound, search.signal).then(() => {
            if (!search.signal.aborted) {
                setSearching(false);
            }
        });
        return () => search.abort();
    }, [actions, track]);
    const enough = track.photos !== undefined || found.length >= PHOTOS_MIN;
    return {
        photos: enough ? found.filter(({ file }) => !removed.has(file)) : undefined,
        searching,
        remove: (file: string) => setRemoved((files) => new Set(files).add(file)),
    };
}
