import { LoaderCircleIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { photoTitle, photoUrl, type RoutePhoto } from '@/tracks/photos';

// The photos that the page of the link will show (spec route-page, «Choice of photos»). The app finds them, the author
// removes the bad ones: the search knows the place and the size of a picture, but not what is on it.
export function PhotoChoice({
    photos,
    searching,
    onRemove,
}: {
    photos: readonly RoutePhoto[];
    searching: boolean;
    onRemove: (photo: RoutePhoto) => void;
}) {
    // a picture that does not load is not a choice of the author: it stays in the link, and the page hides it too
    const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
    const shown = photos.filter((photo) => !broken.has(photo.file));
    return (
        // the dialog is a grid: without min-w-0 the row makes it wider than the screen
        <div className="min-w-0">
            <div className="mb-1.5 flex items-center justify-between gap-2">
                <h3 className="text-sm">Photos nearby</h3>
                {/* the search takes up to 30 seconds and shows the first photos early: without this line the author
                    takes them for all photos */}
                {searching && shown.length > 0 && (
                    <p role="status" className="flex items-center gap-1.5 text-muted-foreground text-xs">
                        <LoaderCircleIcon className="size-3 shrink-0 animate-spin" aria-hidden="true" />
                        Looking for more…
                    </p>
                )}
            </div>
            {/* the height of one row of photos: the dialog does not jump when they come */}
            {shown.length === 0 && (
                <p
                    role="status"
                    className="flex h-20 items-center justify-center gap-2 rounded-sm bg-muted px-3 text-center text-muted-foreground text-sm"
                >
                    {searching && <LoaderCircleIcon className="size-4 shrink-0 animate-spin" aria-hidden="true" />}
                    {searching ? 'Looking for photos…' : 'No photos'}
                </p>
            )}
            {shown.length > 0 && (
                <ul aria-label="Photos nearby" className="grid grid-cols-4 gap-1.5 max-sm:grid-cols-3">
                    {shown.map((photo) => (
                        <li key={photo.file} className="relative">
                            <img
                                src={photoUrl(photo, 500)}
                                alt={photoTitle(photo)}
                                className="h-20 w-full rounded-sm bg-muted object-cover"
                                onError={() => setBroken((files) => new Set(files).add(photo.file))}
                            />
                            <button
                                type="button"
                                aria-label={`Remove ${photoTitle(photo)}`}
                                className="group absolute top-0 right-0 flex size-8 touch:size-11 items-start justify-end p-1 outline-none"
                                onClick={() => onRemove(photo)}
                            >
                                <span className="flex size-5 touch:size-6 items-center justify-center rounded-full bg-black/60 text-white group-hover:bg-black/80 group-focus-visible:ring-2 group-focus-visible:ring-white">
                                    <XIcon className="size-3" />
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
