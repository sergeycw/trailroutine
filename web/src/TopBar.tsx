import { PlusIcon, RulerIcon } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { SavedRoutes } from '@/account/SavedRoutes';
import { ROUND_BUTTON } from '@/components/round-button';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import { config } from '@/config';
import { cn } from '@/lib/utils';
import { usePageShown } from '@/route-page/page';
import { EditPanel } from '@/routing/EditPanel';
import { useRouteEditing } from '@/routing/editing-context';
import { RulerPanel } from '@/routing/RulerPanel';
import { SearchBox } from '@/search/SearchBox';
import { useAppStore } from '@/state/context';
import { useTrackActions } from '@/tracks/actions-context';
import { PointPanel } from '@/tracks/PointPanel';
import { TrackCard } from '@/tracks/TrackCard';
import { TrackList, TracksButton } from '@/tracks/TrackList';
import { FirstVisitCard } from './FirstVisitCard';

// «Measure distance»: a temporary line with distance ticks, and the drawing starts at once (design modes-and-ruler; in
// the old client, control-ruler.js, the line was a track of the list)
function RulerButton() {
    const editing = useRouteEditing();
    return (
        <LabelTooltip label="Measure distance" side="bottom">
            <Button
                variant="ghost"
                size="icon-lg"
                className={ROUND_BUTTON}
                aria-label="Measure distance"
                onClick={editing.measure}
            >
                <RulerIcon />
            </Button>
        </LabelTooltip>
    );
}

// The route zone at the top left (three zones, design layout-three-zones): the search capsule, the round Tracks, New
// and the ruler. While a line is in edit or the user places track points, the bar becomes their panel. The track list
// is a panel below the bar: the Tracks button opens it, and only the same button or the cross of the panel closes it. A
// press on the map does not: a person compares tracks with the map and needs the checkboxes all the time (design
// track-list-stays).
interface TopBarProps {
    fetch: typeof window.fetch;
    firstVisit: boolean;
    // the person chose a place in the search results
    onPlaceFound?: () => void;
}

export function TopBar({ fetch, firstVisit, onPlaceFound }: TopBarProps) {
    const editing = useRouteEditing();
    const actions = useTrackActions();
    const fileInput = useRef<HTMLInputElement>(null);
    const [intro, setIntro] = useState(firstVisit);
    const closeIntro = useCallback(() => setIntro(false), []);
    const openFile = () => fileInput.current?.click();
    const lineEdited = useAppStore((state) => state.routeEdit !== null);
    const measuring = useAppStore((state) => state.routeEdit?.ruler === true);
    const pointMode = useAppStore((state) => state.pointTool !== null);
    const panel = useAppStore((state) => state.tracksPanel);
    const setPanel = useAppStore((state) => state.setTracksPanel);
    // the page of a route (RoutePage.tsx) stands in this place; only the file input stays
    const page = usePageShown();

    let bar = (
        // each button is its own glass, and the gaps between them show the map (design layout-three-zones,
        // «Зоны и компоненты»)
        <div className="flex w-full animate-in items-center gap-1 fade-in-0 animation-duration-150 motion-reduce:animate-none">
            {/* relative z-20: the glass has its own stacking context (backdrop-filter), and without it the open list
                below the bar would draw above the search results */}
            <div
                className="glass pointer-events-auto relative z-20 flex h-(--map-button) min-w-0 flex-1 items-center rounded-full"
                data-testid="search-bar"
            >
                <SearchBox
                    sources={{ fetch, corsProxyUrl: config.corsProxyUrl }}
                    onOpenFile={openFile}
                    onPlaceFound={onPlaceFound}
                />
            </div>
            <TracksButton open={panel !== null} onToggle={() => setPanel(panel ? null : 'tracks')} />
            <LabelTooltip label="New track" side="bottom">
                <Button
                    variant="ghost"
                    size="icon-lg"
                    // the accent of the main button (mock-up 4a) is the icon color: the button stays glass, as the buttons
                    // next to it
                    className={cn(ROUND_BUTTON, 'text-primary hover:text-primary')}
                    aria-label="New track"
                    // the routing engine loads while the pointer goes to the map (spec browser-routing-engine)
                    onPointerEnter={editing.prepare}
                    onFocus={editing.prepare}
                    onClick={() => editing.newTrack('')}
                >
                    <PlusIcon />
                </Button>
            </LabelTooltip>
            <RulerButton />
        </div>
    );
    if (lineEdited) {
        bar = measuring ? <RulerPanel /> : <EditPanel />;
    } else if (pointMode) {
        bar = <PointPanel />;
    }

    return (
        // on the right, space for the column of map buttons (--button-column = margins + button); at the bottom, above the
        // profile button and the bottom panels (--bottom-inset); clicks between the panels go to the map
        <div
            className={cn(
                'pointer-events-none absolute top-3 left-3 z-10 flex max-h-[calc(100dvh-5rem-var(--bottom-inset))] flex-col items-start gap-2',
                lineEdited
                    ? 'w-fit min-w-[min(30rem,calc(100vw-var(--button-column)))] max-w-[calc(100vw-var(--button-column))]'
                    : 'w-[min(30rem,calc(100vw-var(--button-column)))]',
                // The row of the editor grows with the numbers of the route: at a fixed width the time was cut. The numbers
                // go away while a leg waits for the router: 34rem has room for long numbers, so Undo does not move then
                lineEdited && !measuring && 'min-w-[min(34rem,calc(100vw-var(--button-column)))]',
                // the 44 px tools of the editor take the room of the track name
                lineEdited && 'touch:min-w-[min(42rem,calc(100vw-var(--button-column)))]',
            )}
            data-testid="top-bar"
        >
            {!page && bar}
            {/* the file input of the search hint and of the first visit card: both go away while the file dialog is
                open, and an input inside them would not deliver the files */}
            <input
                ref={fileInput}
                type="file"
                multiple
                hidden
                data-testid="top-bar-file-input"
                onChange={(event) => {
                    closeIntro();
                    actions.openFiles([...(event.target.files ?? [])]);
                    event.target.value = '';
                }}
            />
            {intro && !page && !lineEdited && !pointMode && (
                <FirstVisitCard onClose={closeIntro} onOpenFile={openFile} />
            )}
            {/* the card of the selected track is under the open list: above it, each selection would move the rows from
                under the pointer. The editor, the ruler and the point panel need the map, so the list hides and comes
                back after them: tracksPanel does not change (design track-list-stays) */}
            {!page && !lineEdited && !pointMode && (
                <>
                    {panel === 'tracks' && <TrackList />}
                    {panel === 'saved' && <SavedRoutes />}
                    <TrackCard />
                </>
            )}
        </div>
    );
}
