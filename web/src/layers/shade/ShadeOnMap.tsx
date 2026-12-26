import { useMap } from '@vis.gl/react-maplibre';
import { useEffect } from 'react';
import { SHADE_CODE } from '@/layers/catalog';
import { useAppStore } from '@/state/context';
import { setShadeMoment, shadeMoment } from './protocol';
import { momentOf } from './zone';

// Gives the moment of the shade control to the tiles of the layer and draws them again when it changes. MapLibre keeps
// the old tiles on the screen until the new ones are ready, but only for a source without unfinished tiles: a refresh
// in the middle of a load leaves a part of the tiles with the old moment. So a new moment waits for the end of the load,
// and while the slider moves, only the last moment is drawn.
export function ShadeOnMap() {
    const { current } = useMap();
    const map = current?.getMap();
    const moment = useAppStore((state) => (state.shade ? momentOf(state.shade) : null));

    useEffect(() => {
        if (!map || moment === null || moment === shadeMoment()) {
            return;
        }
        const stop = () => {
            map.off('sourcedata', show);
            map.off('idle', show);
        };
        const show = () => {
            // the first tiles wait for the first moment in the protocol: nothing to draw again
            const first = shadeMoment() === undefined;
            const shown = Boolean(map.getSource(SHADE_CODE));
            if (shown && !first && !map.isSourceLoaded(SHADE_CODE)) {
                return;
            }
            stop();
            setShadeMoment(moment);
            if (shown && !first) {
                map.refreshTiles(SHADE_CODE);
            }
        };
        map.on('sourcedata', show);
        map.on('idle', show);
        show();
        return stop;
    }, [map, moment]);

    return null;
}
