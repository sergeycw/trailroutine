import { LoaderCircleIcon, XIcon } from 'lucide-react';
import { photoTitle, photoUrl, type RoutePhoto } from '@/tracks/photos';

// The photos that go into the link (design add-route-photos). The app finds them, the author removes the bad ones:
// the search knows the place and the size of a picture, but not what is on it.
export function PhotoChoice({
    photos,
    searching,
    onRemove,
}: {
    photos: readonly RoutePhoto[];
    searching: boolean;
    onRemove: (file: string) => void;
}) {
    if (!searching && photos.length === 0) {
        return null;
    }
    return (
        // the dialog is a grid: without min-w-0 the row makes it wider than the screen
        <div className="min-w-0">
            <h3 className="mb-1 flex items-center gap-1.5 font-medium text-muted-foreground text-xs">
                Photos nearby
                {searching && <LoaderCircleIcon role="status" aria-label="Searching" className="size-3 animate-spin" />}
            </h3>
            {photos.length > 0 && (
                <ul aria-label="Photos nearby" className="grid grid-cols-3 gap-1.5">
                    {photos.map((photo) => (
                        <li key={photo.file} className="relative">
                            <img
                                src={photoUrl(photo, 500)}
                                alt={photoTitle(photo)}
                                className="h-20 w-full rounded-[10px] bg-muted object-cover"
                                onError={() => onRemove(photo.file)}
                            />
                            <button
                                type="button"
                                aria-label={`Remove ${photoTitle(photo)}`}
                                className="group absolute top-0 right-0 flex size-8 touch:size-11 items-start justify-end p-1 outline-none"
                                onClick={() => onRemove(photo.file)}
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
