import type { RoutingEngine } from '@/config';
import type { AppStore, MenuTarget } from '@/state/store';
import type { Count } from '@/statistics/events';
import { NEW_TRACK_NAME, nearestPlace, type Place, pointsName, routeName } from '@/tracks/auto-name';
import { formatLength, tracksLength } from '@/tracks/geometry';
import { prepareImport } from '@/tracks/import-result';
import { geoData, type LatLng, type Track } from '@/tracks/model';
import { saveActivity, savedActivity } from './activity';
import { getActivity, RoutingError } from './brouter';
import { createRouteEditor, type End, type RouteEditor } from './editor';
import { fromSegment, type RouteLine, type SegmentRoute, settledRoute, toSegment } from './line';
import { cutLine, joinLines, joinSeam, type LinePlace } from './line-tools';
import { type HikingOptions, saveHikingOptions, withHikingOptions } from './options';
import { type Router, routerDownHint, type WarmUpPlace } from './router';

// The connection between the editor and the store, without React, as createTrackActions (design add-web-route-editor,
// «Связь со стором и картой»). An editor lives longer than editing: after the exit it waits for router responses and
// keeps the history («История переживает выход из редактирования»). Editors are keyed by the point array of the segment
// that they last wrote to the track: any external change (reverse, track removal, a new track from a file) gives a
// different array, and such an editor is discarded: otherwise its response would overwrite another edit, and the
// history would belong to a different line.

// The line of the ruler: not a palette color, so that it does not look like a track of the user
const RULER_COLOR = '#334155';

export type Notify = (title: string, type?: 'error' | 'success') => void;

export interface RouteEditingDeps {
    store: AppStore;
    router: Router;
    engine: RoutingEngine;
    notify: Notify;
    storage: Storage | null;
    // the named places that the map has loaded (map/places.ts) and the date: the name of a new track comes from them
    places?: () => readonly Place[];
    now?: () => Date;
    // usage statistics (statistics/events.ts)
    count?: Count;
}

// The place of one end of a line: found one time for a point, when the user puts the end there and the map shows it.
// Later the map can show another area, and its tiles would not have the place.
interface EndPlace {
    at: LatLng;
    place: string | null;
}

// The name that the app gave to a track of «New track» (design live-route-stats)
interface AutoName {
    name: string;
    start: EndPlace | null;
    finish: EndPlace | null;
}

interface Session {
    trackId: string;
    editor: RouteEditor;
    // the point array of the segment that the editor last wrote to the track
    written: readonly LatLng[];
    // null: the track has a name from a file, a link or the user, and the app does not change it
    autoName: AutoName | null;
}

function endPlace(known: EndPlace | null, at: LatLng, places: () => readonly Place[]): EndPlace {
    if (known && known.at.lat === at.lat && known.at.lng === at.lng) {
        return known;
    }
    return { at, place: nearestPlace(places(), at) };
}

export function createRouteEditing({
    store,
    router,
    engine,
    notify,
    storage,
    places = () => [],
    now = () => new Date(),
    count = () => {},
}: RouteEditingDeps) {
    const state = () => store.getState();
    const sessions = new WeakMap<readonly LatLng[], Session>();
    let current: Session | null = null;
    let drawing: End | null = null;
    // the track of «New track» until its first edit ends: only then the row has «Discard track»
    let newTrackId: string | null = null;

    function findSegment(session: Session): { track: Track; index: number } | null {
        const track = state().tracks.find((item) => item.id === session.trackId);
        const index = track?.segments.indexOf(session.written as LatLng[]) ?? -1;
        return track && index >= 0 ? { track, index } : null;
    }

    function publish() {
        const located = current && findSegment(current);
        if (!current || !located) {
            state().setRouteEdit(null);
            return;
        }
        state().setRouteEdit({
            trackId: current.trackId,
            segment: located.index,
            ruler: located.track.temporary === true,
            isNew: current.trackId === newTrackId,
            line: current.editor.line(),
            drawing,
            canUndo: current.editor.canUndo(),
            canRedo: current.editor.canRedo(),
            revision: current.editor.revision(),
        });
    }

    // The line changed (an edit or a router response, also after the exit): write segment and markup to the track
    function write(session: Session) {
        const located = findSegment(session);
        if (!located) {
            discard(session);
            return;
        }
        const { track, index } = located;
        const { points, route } = toSegment(session.editor.line());
        sessions.delete(session.written);
        session.written = points;
        sessions.set(points, session);
        const segments = track.segments.slice();
        segments[index] = points;
        const routes = segments.map((_, i) => (i === index ? route : (track.routes?.[i] ?? null)));
        const name = nextName(session, track.name, segments);
        state().updateTrack(track.id, name === null ? { segments, routes } : { segments, routes, name });
        if (session === current) {
            publish();
        }
    }

    // The name of a track of «New track» follows its line: the places at the two ends, or the date and the length
    // (tracks/auto-name.ts). It stops when the track has another name: the user gave one. null: no new name.
    function nextName(session: Session, trackName: string, segments: readonly (readonly LatLng[])[]): string | null {
        const auto = session.autoName;
        if (!auto) {
            return null;
        }
        if (trackName !== auto.name) {
            session.autoName = null;
            return null;
        }
        const lines = segments.filter((line) => line.length >= 2);
        if (lines.length === 0) {
            return null;
        }
        const last = lines[lines.length - 1];
        auto.start = endPlace(auto.start, lines[0][0], places);
        auto.finish = endPlace(auto.finish, last[last.length - 1], places);
        const name = routeName(auto.start.place, auto.finish.place, formatLength(tracksLength(segments)), now());
        if (name === auto.name) {
            return null;
        }
        auto.name = name;
        return name;
    }

    function discard(session: Session) {
        sessions.delete(session.written);
        session.editor.dispose();
        if (session === current) {
            current = null;
            drawing = null;
            newTrackId = null;
            state().setRouteDrag(null);
            closeTools();
            publish();
        }
    }

    // the map choice and the menu belong to the edited line: without the line they do not exist
    function closeTools() {
        if (state().lineTool) {
            state().setLineTool(null);
        }
        const target = state().mapMenu?.target.kind;
        if (target === 'waypoint' || target === 'line') {
            state().setMapMenu(null);
        }
    }

    function onRouteError(error: unknown) {
        if (error instanceof RoutingError && error.unreachable) {
            // one warning per change from «worked» to «failed» (spec routing, «Недоступный роутер»)
            if (state().routerReachable) {
                state().setRouterReachable(false);
                notify(`${routerDownHint(engine)}. Lines stay straight until then.`, 'error');
            }
            return;
        }
        notify(`Routing failed: ${error instanceof Error ? error.message : String(error)}`, 'error');
    }

    function session(trackId: string, points: readonly LatLng[], route: SegmentRoute | null) {
        const existing = sessions.get(points);
        if (existing && existing.trackId === trackId) {
            return existing;
        }
        const created: Session = {
            trackId,
            written: points,
            autoName: null,
            editor: createRouteEditor(fromSegment(points, route), {
                route: (from, to, activityId, signal) => {
                    const activity = getActivity(activityId);
                    if (!activity) {
                        return Promise.reject(new RoutingError(`unknown activity ${activityId}`));
                    }
                    // the options at the time of the request: a change applies to the legs that are routed next
                    return router.route(from, to, withHikingOptions(activity, state().hikingOptions), signal);
                },
                onChange: () => write(created),
                onRouteError,
                onRouted: () => state().setRouterReachable(true),
            }),
        };
        sessions.set(points, created);
        return created;
    }

    // A segment with fewer than two points is removed, and so is a track without segments and points (onLineEditEnd of
    // the old client)
    function cleanUp(finished: Session) {
        const located = findSegment(finished);
        if (!located) {
            return;
        }
        const { track, index } = located;
        if (track.segments[index].length >= 2) {
            return;
        }
        sessions.delete(finished.written);
        finished.editor.dispose();
        const segments = track.segments.filter((_, i) => i !== index);
        if (segments.length === 0 && track.points.length === 0) {
            state().removeTracks([track.id]);
            return;
        }
        state().updateTrack(track.id, {
            segments,
            routes: segments.map((_, i) => track.routes?.[i < index ? i : i + 1] ?? null),
        });
    }

    const isTemporary = (trackId: string | undefined) =>
        state().tracks.some((track) => track.id === trackId && track.temporary);

    function stop() {
        const finished = current;
        const isNew = finished !== null && finished.trackId === newTrackId;
        current = null;
        drawing = null;
        newTrackId = null;
        state().setRouteDrag(null);
        closeTools();
        publish();
        if (finished) {
            // the first edit of a new route ended with a line; the ruler is a new track too
            if (isNew && !isTemporary(finished.trackId) && finished.editor.line().waypoints.length > 1) {
                count('route-finished');
            }
            cleanUp(finished);
            // a measurement ends together with its edit (spec tracks, «Линейка»)
            if (isTemporary(finished.trackId)) {
                state().removeTracks([finished.trackId]);
            }
            // the track stays selected after the edit: its card has the numbers and the link (spec tracks, «Track
            // card»); a track that the cleanup removed or that is hidden is not selected
            state().selectTrack(finished.trackId, findSegment(finished)?.index ?? null);
        }
    }

    // the warm-up route goes to the map center with the options of the next leg
    function warmUpPlace(): WarmUpPlace | undefined {
        const activity = getActivity(state().routingActivity);
        if (!activity) {
            return undefined;
        }
        const { lat, lng } = state().view;
        return { at: { lat, lng }, activity: withHikingOptions(activity, state().hikingOptions) };
    }

    // the engine start is idempotent: a second call returns the same start
    function prepare() {
        if (state().routingActivity) {
            router.warmUp(warmUpPlace());
        }
    }

    function start(trackId: string, segment: number, startDrawing: End | null = null, named = true) {
        const track = state().tracks.find((item) => item.id === trackId);
        const points = track?.segments[segment];
        if (!track || !points) {
            return;
        }
        // a line edit without a hover on «New track» before it (a touch, a click on a track line)
        if (!track.temporary) {
            prepare();
        }
        const next = session(trackId, points, track.routes?.[segment] ?? null);
        if (!named) {
            next.autoName = { name: track.name, start: null, finish: null };
        }
        if (current && current !== next) {
            stop();
        }
        // line editing and placing track points exclude each other (_beginPointEdit of the old client)
        if (state().pointTool) {
            state().setPointTool(null);
        }
        current = next;
        drawing = startDrawing;
        state().selectTrack(trackId, segment);
        publish();
    }

    // The track was hidden, removed or changed from outside during editing: editing ends
    store.subscribe((next, prev) => {
        // the track point mode ends if its track or the moved point is removed: the mode has no panel any more, and it
        // would take map clicks without a message (diff review)
        const tool = next.pointTool;
        if (tool && next.tracks !== prev.tracks) {
            const track = next.tracks.find((item) => item.id === tool.trackId);
            if (!track || (tool.kind === 'move' && !track.points.includes(tool.point))) {
                state().setPointTool(null);
                return;
            }
        }
        if (current && next.pointTool && !prev.pointTool) {
            stop();
            return;
        }
        if (!current || next.tracks === prev.tracks) {
            return;
        }
        const located = findSegment(current);
        if (!located) {
            discard(current);
        } else if (!located.track.visible) {
            stop();
        }
    });

    const editor = () => current?.editor ?? null;

    // A track segment from the line of a list operation: pending legs become unrouted, no editor knows their new array,
    // and no response comes (design add-web-line-tools, «Операции — функции над линией редактора»)
    function segmentOf(line: RouteLine) {
        const { points, route } = toSegment(line);
        return { points, route: settledRoute(route) };
    }

    // A list operation on the edited segment: the segment at index is replaced with parts, and remove is one more
    // segment of the same track (Join). The editor of the old segment is discarded (the store subscription: its array
    // is no longer in the track); edit is the index of the part to edit next, without it editing ends.
    function replaceEdited(parts: RouteLine[], options: { remove?: number; edit?: number } = {}) {
        const located = current && findSegment(current);
        if (!current || !located) {
            return;
        }
        const { track, index } = located;
        // the store subscription below discards the old editor and with it this mark
        const keptNew = newTrackId;
        const built = parts.map(segmentOf);
        const segments: LatLng[][] = [];
        const routes: (SegmentRoute | null)[] = [];
        let editIndex = -1;
        track.segments.forEach((points, i) => {
            if (i === options.remove) {
                return;
            }
            if (i !== index) {
                segments.push(points);
                routes.push(track.routes?.[i] ?? null);
                return;
            }
            built.forEach((part, k) => {
                if (k === options.edit) {
                    editIndex = segments.length;
                }
                segments.push(part.points);
                routes.push(part.route);
            });
        });
        state().updateTrack(track.id, { segments, routes });
        if (editIndex >= 0) {
            start(track.id, editIndex);
            newTrackId = keptNew;
            publish();
        } else {
            stop();
        }
    }

    function line(): RouteLine | null {
        return current?.editor.line() ?? null;
    }

    // named: false is «New track»: the track has no name of its own, and the app names it by its line
    function addSegment(trackId: string, named = true) {
        const track = state().tracks.find((item) => item.id === trackId);
        if (!track) {
            return;
        }
        if (!track.visible) {
            state().updateTrack(trackId, { visible: true });
        }
        const segments = [...track.segments, []];
        state().updateTrack(trackId, {
            segments,
            routes: segments.map((_, i) => track.routes?.[i] ?? null),
        });
        start(trackId, segments.length - 1, 'end', named);
    }

    return {
        start,
        stop,
        addSegment,
        // «Edit» of the page of a route (design selected-track-card): the segment that the user clicked on the map, else
        // the first segment with a line; a track without lines gets a new segment, and the drawing starts
        edit(trackId: string, segment: number | null = null) {
            const track = state().tracks.find((item) => item.id === trackId);
            if (!track) {
                return;
            }
            const index =
                segment !== null && track.segments[segment]
                    ? segment
                    : track.segments.findIndex((points) => points.length > 1);
            if (index < 0) {
                addSegment(trackId);
                return;
            }
            start(trackId, index);
        },
        // «New track»: a track and drawing at once (addTrackAndEdit of the old client)
        newTrack(name: string) {
            const [track] = state().addTracks(prepareImport([geoData(name || NEW_TRACK_NAME)], true).tracks);
            addSegment(track.id, name !== '');
            newTrackId = track.id;
            publish();
        },
        // «Add point here» of the map menu (design map-context-menu): the track that gets the point. The track in edit,
        // else the selected track, else a new one, which becomes selected: the next point goes to it too
        trackForPoint(at: LatLng): string {
            const known = current?.trackId ?? state().selected?.trackId;
            if (known) {
                return known;
            }
            const [track] = state().addTracks([geoData(pointsName(nearestPlace(places(), at), now()))]);
            state().selectTrack(track.id);
            return track.id;
        },
        // «Measure distance»: a temporary line with distance ticks, always straight (design modes-and-ruler)
        measure() {
            const [track] = state().addTracks([
                geoData('Ruler', { color: RULER_COLOR, measureTicksShown: true, temporary: true }),
            ]);
            addSegment(track.id);
        },
        // «Save as track»: the measured line becomes an ordinary track with a palette color and a name as of «New
        // track», and the edit ends: its card shows that the track is in the list
        keepMeasurement() {
            const measured = current && isTemporary(current.trackId) ? line() : null;
            if (!measured || measured.waypoints.length < 2) {
                return;
            }
            const { points, route } = segmentOf(measured);
            const name = routeName(
                nearestPlace(places(), points[0]),
                nearestPlace(places(), points[points.length - 1]),
                formatLength(tracksLength([points])),
                now(),
            );
            stop();
            const [track] = state().addTracks([
                geoData(name, { segments: [points], routes: [route], measureTicksShown: true }),
            ]);
            state().selectTrack(track.id, 0);
        },
        isEditing: (trackId?: string) => current !== null && (trackId === undefined || current.trackId === trackId),
        drawing: () => drawing,
        startDrawing(end: End) {
            if (current) {
                drawing = end;
                publish();
            }
        },
        stopDrawing() {
            drawing = null;
            state().setRouteDrag(null);
            publish();
        },
        // a map click while drawing; alt: a straight leg without the router, as each leg of the ruler
        click(latlng: LatLng, alt = false) {
            if (drawing) {
                const straight = alt || isTemporary(current?.trackId);
                editor()?.addWaypoint(drawing, latlng, straight ? null : state().routingActivity);
            }
        },
        removeLastDrawn() {
            if (drawing) {
                editor()?.removeEndWaypoint(drawing);
            }
        },
        moveWaypoint: (index: number, latlng: LatLng) => editor()?.moveWaypoint(index, latlng),
        removeWaypoint: (index: number) => editor()?.removeWaypoint(index),

        // Line tools (spec route-editing; design add-web-line-tools, «Undo»): Cut, Join, deletion and extraction of a
        // segment are list operations without undo, Shortcut and Reverse are editor edits with undo.
        cut(place: LinePlace) {
            const edited = line();
            const parts = edited && cutLine(edited, place);
            if (parts) {
                replaceEdited(parts, { edit: 0 });
            }
        },
        reverse: () => editor()?.reverse(),
        deleteSegment: () => replaceEdited([]),
        newTrackFromSegment() {
            const edited = line();
            if (!edited) {
                return;
            }
            const { points, route } = segmentOf(edited);
            state().addTracks([geoData('New track', { segments: [points], routes: [route] })]);
        },
        startJoin(end: End) {
            if (current) {
                drawing = null;
                publish();
                state().setLineTool({ kind: 'join', end });
            }
        },
        // a click on the segment segment of the track trackId during the Join choice: that segment attaches with its
        // near end otherEnd
        join(trackId: string, segment: number, otherEnd: End) {
            const tool = state().lineTool;
            const located = current && findSegment(current);
            const edited = line();
            const other = state().tracks.find((track) => track.id === trackId);
            const points = other?.segments[segment];
            if (tool?.kind !== 'join' || !located || !edited || !other || !points) {
                return;
            }
            const sameTrack = other.id === located.track.id;
            if (sameTrack && segment === located.index) {
                return;
            }
            const otherLine = fromSegment(points, other.routes?.[segment]);
            const joined = joinLines(edited, tool.end, otherLine, otherEnd);
            replaceEdited([joined], { edit: 0, remove: sameTrack ? segment : undefined });
            // the seam is routed with the current activity at once; with routing off it stays straight (spec
            // route-editing, «Склейка отрезков»)
            const activity = state().routingActivity;
            if (activity) {
                editor()?.routeLeg(joinSeam(edited, tool.end, otherLine), activity);
            }
        },
        startShortcut(from: LinePlace) {
            if (current) {
                drawing = null;
                publish();
                state().setLineTool({ kind: 'shortcut', from });
            }
        },
        // a click on place to in the Shortcut choice; false: nothing to remove, the choice goes on (getShortCutNodes)
        shortcut(to: LinePlace) {
            const tool = state().lineTool;
            if (tool?.kind !== 'shortcut' || !editor()?.shortcut(tool.from, to)) {
                return false;
            }
            state().setLineTool(null);
            return true;
        },
        cancelTool: () => state().setLineTool(null),
        // a menu at the screen point x, y. The menu of the line ends drawing (contextmenu of the old editor:
        // stopDrawingLine); the menu of a track point and of the empty map does not
        openMenu(x: number, y: number, target: MenuTarget) {
            if ((target.kind === 'waypoint' || target.kind === 'line') && drawing) {
                drawing = null;
                state().setRouteDrag(null);
                publish();
            }
            state().setLineTool(null);
            state().setMapMenu({ x, y, target });
        },
        closeMenu: () => state().setMapMenu(null),
        insertWaypoint: (leg: number, latlng: LatLng) => editor()?.insertWaypoint(leg, latlng) ?? -1,
        undo: () => editor()?.undo(),
        redo: () => editor()?.redo(),
        pending: () => editor()?.pending() ?? 0,

        // a route for the drag preview with the current activity and options; null when routing is off or fails (the
        // preview stays straight)
        async previewRoute(from: LatLng, to: LatLng, signal: AbortSignal): Promise<LatLng[] | null> {
            const activity = getActivity(state().routingActivity);
            if (!activity || isTemporary(current?.trackId)) {
                return null;
            }
            try {
                const route = await router.route(
                    from,
                    to,
                    withHikingOptions(activity, state().hikingOptions),
                    signal,
                    'preview',
                );
                return route.points;
            } catch {
                return null;
            }
        },

        setHikingOptions(options: HikingOptions) {
            state().setHikingOptions(options);
            saveHikingOptions(storage, options);
        },

        setActivity(id: string | null) {
            state().setRoutingActivity(id);
            saveActivity(storage, id);
            if (id) {
                router.warmUp(warmUpPlace());
            }
        },
        // at a page load the engine warms up only for an activity that the user selected: the default activity of a
        // first visit does not load the runtime for a visitor who only looks at the map (spec
        // browser-routing-engine, «Запуск движка при выборе активности»)
        warmUp() {
            if (state().routingActivity && savedActivity(storage)) {
                router.warmUp(warmUpPlace());
            }
        },
        // the user is about to draw (the pointer or the focus is on «New track»): the engine loads before the first
        // map click
        prepare,
        // the mode and the engine state for the routing button (useSyncExternalStore)
        engine,
        engineStatus: () => router.status(),
        subscribeEngine: (listener: () => void) => router.subscribe(listener),
        async checkRouter() {
            const reachable = await router.isReachable();
            state().setRouterReachable(reachable);
        },
    };
}

export type RouteEditing = ReturnType<typeof createRouteEditing>;
