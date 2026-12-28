import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { ChevronLeftIcon, ChevronRightIcon, Trash2Icon, XIcon } from 'lucide-react';
import { type KeyboardEvent, type TouchEvent, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/state/context';
import type { ProfileData } from '@/state/store';
import { formatLength } from '@/tracks/geometry';
import type { LatLng } from '@/tracks/model';
import { licenceUrl, photoPage, photoTitle, photoUrl, type RoutePhoto } from '@/tracks/photos';
import { nearestOnLine } from './place';

// Photos of the places along the route (spec route-page, «Photos on the page»; design route-page). The pictures come from Wikimedia Commons. A picture that does not load leaves
// the row: a file on Commons can get a new name or be deleted after the author sent the link.

// a photo is up to 300 m from the line, and the points of a long profile are far from each other, m
const NEAR_PHOTO = 1000;
// a shorter movement of a finger is a tap, px
const SWIPE = 40;

const ROUND =
    'flex size-10 cursor-pointer touch:size-11 items-center justify-center rounded-full bg-black/50 text-white outline-none hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-white';
const LINK = 'underline underline-offset-2 hover:text-white';

// The places of the photos: the first one is large, the others share the room next to it, so there is no empty place
const SMALL: Record<number, string[]> = {
    1: [],
    2: ['col-span-2 row-span-2'],
    3: ['col-span-2', 'col-span-2'],
    4: ['col-span-2', '', ''],
};
const GRID = 5;

function placeClass(index: number, count: number): string {
    if (index === 0) {
        return count === 1 ? 'col-span-4 row-span-2' : 'col-span-2 row-span-2';
    }
    return SMALL[count]?.[index - 1] ?? '';
}

// sheet: on a phone the photos are one row that scrolls. onRemove: the author removes a photo from the route.
export function RoutePhotos({
    photos,
    searching = false,
    sheet = false,
    data,
    onShowPoint,
    onRemove,
}: {
    photos: readonly RoutePhoto[];
    searching?: boolean;
    sheet?: boolean;
    data: ProfileData | null;
    onShowPoint: (point: LatLng) => void;
    onRemove?: (photo: RoutePhoto) => void;
}) {
    const setPhotoPoint = useAppStore((state) => state.setPhotoPoint);
    const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
    const [open, setOpen] = useState<string | null>(null);
    useEffect(() => () => setPhotoPoint(null), [setPhotoPoint]);

    const list = sheet
        ? '-mx-4 flex shrink-0 gap-1.5 overflow-x-auto overscroll-x-contain px-4'
        : 'grid aspect-2/1 shrink-0 grid-cols-4 grid-rows-2 gap-1.5';
    if (searching) {
        return (
            <div className={list} aria-hidden="true" data-testid="photos-searching">
                {Array.from({ length: GRID }, (_, index) => (
                    <div
                        // biome-ignore lint/suspicious/noArrayIndexKey: equal places without content
                        key={index}
                        className={cn('rounded-sm bg-muted', sheet ? 'h-23 w-33 shrink-0' : placeClass(index, GRID))}
                    />
                ))}
            </div>
        );
    }
    const shown = photos.filter(({ file }) => !broken.has(file));
    if (shown.length === 0) {
        return null;
    }
    const index = shown.findIndex(({ file }) => file === open);
    const tiles = sheet ? shown : shown.slice(0, GRID);
    const more = shown.length - tiles.length;

    return (
        <>
            <ul aria-label="Photos nearby" className={list}>
                {tiles.map((photo, place) => (
                    <li
                        key={photo.file}
                        className={cn('relative min-h-0', sheet ? 'shrink-0' : placeClass(place, tiles.length))}
                    >
                        <button
                            type="button"
                            className="block size-full overflow-hidden rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                            onClick={() => setOpen(photo.file)}
                            onPointerEnter={(event) => event.pointerType === 'mouse' && setPhotoPoint(photo)}
                            onPointerLeave={(event) => event.pointerType === 'mouse' && setPhotoPoint(null)}
                            onFocus={() => setPhotoPoint(photo)}
                            onBlur={() => setPhotoPoint(null)}
                        >
                            <img
                                src={photoUrl(photo, 500)}
                                alt={photoTitle(photo)}
                                loading="lazy"
                                className={cn('bg-muted object-cover', sheet ? 'h-23 w-33' : 'size-full')}
                                onError={() => setBroken((files) => new Set(files).add(photo.file))}
                            />
                            {more > 0 && place === tiles.length - 1 && (
                                <span className="absolute inset-0 flex items-center justify-center rounded-sm bg-black/50 font-medium text-lg text-white">
                                    +{more}
                                </span>
                            )}
                        </button>
                    </li>
                ))}
            </ul>
            {index >= 0 && (
                <Viewer
                    photos={shown}
                    index={index}
                    data={data}
                    onOpen={(next) => setOpen(shown[next].file)}
                    onClose={() => setOpen(null)}
                    onRemove={
                        onRemove &&
                        ((photo) => {
                            // the next photo takes the place; after the last one, the viewer closes
                            setOpen((shown[index + 1] ?? shown[index - 1])?.file ?? null);
                            onRemove(photo);
                        })
                    }
                    onShowPoint={(photo) => {
                        setOpen(null);
                        setPhotoPoint(photo);
                        onShowPoint(photo);
                    }}
                />
            )}
        </>
    );
}

// One photo on the whole screen. The author and the licence are always in sight: the licences demand it.
function Viewer({
    photos,
    index,
    data,
    onOpen,
    onClose,
    onRemove,
    onShowPoint,
}: {
    photos: readonly RoutePhoto[];
    index: number;
    data: ProfileData | null;
    onOpen: (index: number) => void;
    onClose: () => void;
    onRemove?: (photo: RoutePhoto) => void;
    onShowPoint: (photo: RoutePhoto) => void;
}) {
    const touchStart = useRef<number | null>(null);
    const photo = photos[index];
    const near = nearestOnLine(photo, data, NEAR_PHOTO);
    const licence = licenceUrl(photo);
    const move = (step: number) => {
        const next = index + step;
        if (next >= 0 && next < photos.length) {
            onOpen(next);
        }
    };
    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft') {
            move(-1);
        }
        if (event.key === 'ArrowRight') {
            move(1);
        }
    };
    const onTouchStart = (event: TouchEvent) => {
        touchStart.current = event.touches.length === 1 ? event.touches[0].clientX : null;
    };
    const onTouchEnd = (event: TouchEvent) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (start === null) {
            return;
        }
        const moved = event.changedTouches[0].clientX - start;
        if (Math.abs(moved) >= SWIPE) {
            move(moved > 0 ? -1 : 1);
        }
    };
    return (
        <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
            <DialogPrimitive.Portal>
                {/* the name of the slot keeps the keys away from the map (MapEditor.tsx) */}
                <DialogPrimitive.Popup
                    data-slot="dialog-content"
                    className="fixed inset-0 z-50 flex flex-col bg-neutral-950 text-neutral-300 outline-none"
                    onKeyDown={onKeyDown}
                >
                    <DialogPrimitive.Title className="sr-only">{photoTitle(photo)}</DialogPrimitive.Title>
                    <div className="flex shrink-0 items-center justify-between p-2 pl-4 text-sm tabular-nums">
                        <span>
                            {index + 1} / {photos.length}
                        </span>
                        <span className="flex gap-2">
                            {onRemove && (
                                <button
                                    type="button"
                                    aria-label="Remove photo"
                                    className={ROUND}
                                    onClick={() => onRemove(photo)}
                                >
                                    <Trash2Icon className="size-5" />
                                </button>
                            )}
                            <DialogPrimitive.Close aria-label="Close" className={ROUND}>
                                <XIcon className="size-5" />
                            </DialogPrimitive.Close>
                        </span>
                    </div>
                    <div className="relative min-h-0 flex-1" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                        {/* the small picture is loaded already: it stays under the big one until that one comes */}
                        <img
                            key={photo.file}
                            src={photoUrl(photo, 1280)}
                            alt={photoTitle(photo)}
                            className="absolute inset-0 size-full bg-center bg-contain bg-no-repeat object-contain"
                            style={{ backgroundImage: `url("${photoUrl(photo, 500)}")` }}
                        />
                        {index > 0 && (
                            <button
                                type="button"
                                aria-label="Previous photo"
                                className={`${ROUND} absolute top-1/2 left-2 -translate-y-1/2`}
                                onClick={() => move(-1)}
                            >
                                <ChevronLeftIcon className="size-5" />
                            </button>
                        )}
                        {index < photos.length - 1 && (
                            <button
                                type="button"
                                aria-label="Next photo"
                                className={`${ROUND} absolute top-1/2 right-2 -translate-y-1/2`}
                                onClick={() => move(1)}
                            >
                                <ChevronRightIcon className="size-5" />
                            </button>
                        )}
                    </div>
                    <p className="flex min-h-11 shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-3 text-center text-xs">
                        {near >= 0 && data?.samples && (
                            <button type="button" className={LINK} onClick={() => onShowPoint(photo)}>
                                {formatLength(data.samples.distances[near])}
                            </button>
                        )}
                        <span>{photo.author}</span>
                        {licence ? (
                            <a className={LINK} href={licence} target="_blank" rel="noreferrer">
                                {photo.licence}
                            </a>
                        ) : (
                            <span>{photo.licence}</span>
                        )}
                        <a className={LINK} href={photoPage(photo)} target="_blank" rel="noreferrer">
                            Wikimedia Commons
                        </a>
                    </p>
                </DialogPrimitive.Popup>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
