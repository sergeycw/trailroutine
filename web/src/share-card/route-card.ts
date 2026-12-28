import { fetchElevations } from '@/elevation/api';
import { type Elevation, type ProfileSamples, profileStats, sampleSegments } from '@/elevation/profile';
import { formatLength, tracksLength } from '@/tracks/geometry';
import type { TrackData } from '@/tracks/model';
import type { TrackSources } from '@/tracks/sources';

// Card of a shared route in a messenger (change add-messenger-card, spec shared-link-card): the browser of the author
// draws the picture and sends it with the texts to the track storage, before the link gets into the clipboard. A
// messenger reads the page of the link once, at the first paste, and keeps the preview: a card that comes later does
// not get into it. No failure here reaches the user, the link works without a card.

export type CardTrack = Pick<TrackData, 'name' | 'segments' | 'color' | 'description'>;

export interface CardProfile {
    samples: ProfileSamples;
    values: Elevation[];
}

export type DrawCard = (track: CardTrack, profile: CardProfile | null, signal: AbortSignal) => Promise<Blob>;

export interface CardLimits {
    // wait for the elevations; without them the card has the map and the length only
    elevations: number;
    // wait for the picture from the press; then the texts go without it, the picture follows when it is ready
    picture: number;
    // the longest wait of the link for the card
    total: number;
    // the drawing stops: the map did not load
    drawing: number;
}

export const CARD_LIMITS: CardLimits = { elevations: 3000, picture: 4500, total: 6000, drawing: 20_000 };

// Messengers show two or three lines; the storage takes 300 characters (workers/tracks/src/card.js)
const DESCRIPTION_LENGTH = 200;

export function cardTexts(track: CardTrack, ascent: number | null): { title: string; description: string } {
    const numbers = [formatLength(tracksLength(track.segments))];
    if (ascent !== null) {
        numbers.push(`${Math.round(ascent)} m ascent`);
    }
    const about = (track.description ?? '').replace(/\s+/gu, ' ').trim();
    const chars = [...about];
    const start =
        chars.length > DESCRIPTION_LENGTH ? `${chars.slice(0, DESCRIPTION_LENGTH).join('').trimEnd()}…` : about;
    return {
        title: track.name.trim() || 'Route',
        description: start ? `${numbers.join(' · ')}. ${start}` : numbers.join(' · '),
    };
}

interface Prepared {
    segments: CardTrack['segments'];
    color: CardTrack['color'];
    profile: Promise<CardProfile | null>;
    picture: Promise<Blob | null>;
}

export interface RouteCards {
    // starts the drawing before the press of «Copy link»: the dialog «Share route» gives this time
    prepare: (track: CardTrack) => void;
    // sends the card of the link; never rejects and does not last longer than limits.total
    attach: (key: string, track: CardTrack) => Promise<void>;
}

function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
    return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(null), Math.max(0, ms));
        promise.then(resolve, () => resolve(null)).finally(() => clearTimeout(timer));
    });
}

export function createRouteCards(deps: {
    sources: Pick<TrackSources, 'fetch' | 'tracksStorageServer' | 'elevationsServer'>;
    draw: DrawCard;
    limits?: CardLimits;
}): RouteCards {
    const { sources, draw } = deps;
    const limits = deps.limits ?? CARD_LIMITS;
    // only the last route: the dialog prepares the route that its button then copies
    let last: Prepared | null = null;

    async function loadProfile(track: CardTrack): Promise<CardProfile | null> {
        const samples = sampleSegments(track.segments);
        const values = await fetchElevations(
            samples.points,
            { fetch: sources.fetch, url: sources.elevationsServer },
            AbortSignal.timeout(limits.elevations),
        );
        return values.some((value) => value !== null) ? { samples, values } : null;
    }

    function prepared(track: CardTrack): Prepared {
        if (last && last.segments === track.segments && last.color === track.color) {
            return last;
        }
        const profile = within(loadProfile(track), limits.elevations);
        const picture = profile
            .then((loaded) => draw(track, loaded, AbortSignal.timeout(limits.drawing)))
            .catch(() => null);
        const card = { segments: track.segments, color: track.color, profile, picture };
        last = card;
        // a failed drawing is not kept: the next copy tries again
        void picture.then((ready) => {
            if (!ready && last === card) {
                last = null;
            }
        });
        return card;
    }

    async function send(key: string, texts: { title: string; description: string }, picture: Blob | null) {
        const form = new FormData();
        form.set('title', texts.title);
        form.set('description', texts.description);
        if (picture) {
            form.set('picture', picture, 'card.jpg');
        }
        await sources.fetch(`${sources.tracksStorageServer}/card/${key}`, { method: 'POST', body: form });
    }

    async function upload(key: string, track: CardTrack): Promise<void> {
        const started = Date.now();
        const card = prepared(track);
        const profile = await card.profile;
        const texts = cardTexts(track, profile && profileStats(profile.samples, profile.values).ascent);
        const picture = await within(card.picture, limits.picture - (Date.now() - started));
        await send(key, texts, picture);
        if (!picture) {
            // the storage lets a card without a picture get one later; the link does not wait for it
            void card.picture.then((late) => late && send(key, texts, late)).catch(() => {});
        }
    }

    return {
        prepare: (track) => {
            if (track.segments.length > 0) {
                prepared(track);
            }
        },
        attach: async (key, track) => {
            if (track.segments.length > 0) {
                await within(upload(key, track), limits.total);
            }
        },
    };
}
