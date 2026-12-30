import type { AccountStore } from '@/account/controller';
import { QUICK_OVERLAY_GROUPS } from '@/layers/quick-layers';
import type { AppState, AppStore } from '@/state/store';
import type { Count } from './events';

// The actions that the state shows. The others have a call of `count` at the place where they succeed: a finished
// route in routing/editing.ts, a link in route-page/controller.ts and tracks/actions.ts, files in tracks/actions.ts, a
// saved route in account/controller.ts, the profile in elevation/controller.ts, the search in TopBar.tsx.

const HEATMAPS = QUICK_OVERLAY_GROUPS[0].codes;

const hasHeatmap = ({ selection }: AppState) => selection.overlays.some((code) => HEATMAPS.includes(code));

// Subscribe after the start of the store: the layers of the address and of the last visit are not an action
export function watchActions(store: AppStore, account: AccountStore, count: Count): () => void {
    // the new route that has its first point: undo and redo of that point are not a new route
    let started: string | null = null;

    const stopStore = store.subscribe((state, before) => {
        const edit = state.routeEdit;
        if (edit?.isNew && !edit.ruler && edit.trackId !== started && edit.line.waypoints.length > 0) {
            started = edit.trackId;
            count('route-started');
        }
        if (state.selection !== before.selection && hasHeatmap(state) && !hasHeatmap(before)) {
            count('heatmap-on');
        }
    });
    const stopAccount = account.subscribe(({ dialog }, before) => {
        // the return from Google with an error opens the window again without a press
        if (dialog?.kind === 'sign-in' && dialog.error === null && before.dialog?.kind !== 'sign-in') {
            count('sign-in-opened');
        }
    });
    return () => {
        stopStore();
        stopAccount();
    };
}
