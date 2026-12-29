import { LinkIcon, LoaderCircleIcon, Share2Icon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAppStore } from '@/state/context';
import { DESCRIPTION_LIMIT, type Track } from '@/tracks/model';
import { useRoutePage } from './context';
import { PhotoChoice } from './PhotoChoice';
import { usePagePhotos } from './page-photos';

// «Share route» (spec route-page, «Share dialog»; design card-for-own-routes): the author writes the description and
// removes photos, and the main button makes the link. The card, the row of the list and a saved route open it. Until the
// press of the main button nothing goes to the server.

const FORM = 'share-route';

function ShareForm({ track }: { track: Track }) {
    const page = useRoutePage();
    const { photos, searching } = usePagePhotos(track);
    const [description, setDescription] = useState(track.description ?? '');
    const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
    const [busy, setBusy] = useState(false);
    const kept = photos.filter((photo) => !removed.has(photo.file));

    // the write to the clipboard starts in this press: no await before shareRoute (Safari)
    const share = async () => {
        if (busy) {
            return;
        }
        setBusy(true);
        const removedSome = kept.length < photos.length;
        const done = await page.shareRoute(track, {
            description,
            photos: removedSome ? kept : undefined,
            // before the end of the search the author sees only a part of the photos: the page of the link looks for all
            foundPhotos: removedSome || searching || track.photos ? undefined : photos,
        });
        setBusy(false);
        if (done) {
            page.closeShare(track);
        }
    };

    return (
        <Dialog open onOpenChange={(open) => !open && page.closeShare(track)}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Share route</DialogTitle>
                </DialogHeader>
                <form
                    id={FORM}
                    className="grid min-w-0 gap-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void share();
                    }}
                >
                    <label className="flex flex-col gap-1.5 text-sm">
                        Description
                        <textarea
                            className="field-sizing-content max-h-[30dvh] min-h-24 w-full resize-none rounded-sm border border-input bg-transparent px-2.5 py-2 font-normal text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm touch:text-base"
                            placeholder="What should people know?"
                            maxLength={DESCRIPTION_LIMIT}
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                        />
                    </label>
                    <PhotoChoice
                        photos={kept}
                        searching={searching}
                        onRemove={(photo) => setRemoved((files) => new Set(files).add(photo.file))}
                    />
                </form>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => page.closeShare(track)}>
                        Cancel
                    </Button>
                    {/* not disabled while the link waits for the picture: a disabled button loses the focus */}
                    <Button type="submit" form={FORM} aria-busy={busy}>
                        {busy ? <LoaderCircleIcon className="animate-spin" /> : <MainIcon />}
                        {page.shareName}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function MainIcon() {
    const { sharesBySheet } = useRoutePage();
    return sharesBySheet ? <Share2Icon /> : <LinkIcon />;
}

export function ShareRouteDialog() {
    const sharing = useAppStore((state) => state.sharing);
    // the route of the list as it is now; a saved route can be not on the map
    const listed = useAppStore((state) => state.tracks.find((item) => item.id === state.sharing?.id));
    const track = listed ?? sharing;
    return track ? <ShareForm key={track.id} track={track} /> : null;
}
