import { getActivity } from './brouter';

// The selected activity in localStorage (spec routing, «Выбор активности сохраняется»). Own key: the origin is shared
// with the old client. While there is no own key, the app takes the old client selection (trackListRoutingActivity),
// as the layer settings do (layers/settings.ts): the app only reads the old key. An unknown identifier: routing is off.
// Without a saved selection the activity is DEFAULT_ACTIVITY (change routing-on-first-track: a new visitor drew
// straight lines until the routing menu was found).

const STORAGE_KEY = 'nakarte-web:routing-activity';
const LEGACY_STORAGE_KEY = 'trackListRoutingActivity';

export const DEFAULT_ACTIVITY = 'hiking';

function read(storage: Storage, key: string): string | null {
    try {
        return storage.getItem(key);
    } catch {
        return null;
    }
}

// The saved selection: an activity identifier, null for «Off» (also an unknown identifier), undefined when the user
// never selected anything. The engine start at the page load depends on it (routing/editing.ts, warmUp)
export function savedActivity(storage: Storage | null): string | null | undefined {
    if (!storage) {
        return undefined;
    }
    const saved = read(storage, STORAGE_KEY) ?? read(storage, LEGACY_STORAGE_KEY);
    return saved === null ? undefined : (getActivity(saved)?.id ?? null);
}

export function loadActivity(storage: Storage | null): string | null {
    const saved = savedActivity(storage);
    return saved === undefined ? DEFAULT_ACTIVITY : saved;
}

// «Off» is saved as an empty string, not as a removal of the key: without the own key the default activity (or the
// selection of the old client) would come back after a reload. The app does not touch the old key.
export function saveActivity(storage: Storage | null, id: string | null): void {
    try {
        storage?.setItem(STORAGE_KEY, id ?? '');
    } catch {
        // the storage is not available or is full: the selection lives until a reload
    }
}
