import { useMap } from '@vis.gl/react-maplibre';
import { useEffect } from 'react';
import { isSnowSeason } from './season';
import { startSnow } from './snow';

// Snow for 6 s after the map loads, in the New Year season only (change new-year-snow, owner 2026-12-20: «not
// distract the user, easy to remove»). Then the flakes fade out in 3 s and the canvas goes away. No snow
// with prefers-reduced-motion.
const SNOW = { flakes: 110, duration: 6000 };

export function NewYearSnow({ now = () => new Date() }: { now?: () => Date }) {
    const { current } = useMap();
    // biome-ignore lint/correctness/useExhaustiveDependencies: one snowfall for a page load, a new now() of a render must not start it again
    useEffect(() => {
        const map = current?.getMap();
        if (!map || !isSnowSeason(now())) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let stop = () => {};
        // the snow falls over the map, not over an empty container
        const start = () => {
            stop = startSnow(map.getContainer(), SNOW);
        };
        if (map.loaded()) start();
        else map.once('load', start);
        return () => {
            map.off('load', start);
            stop();
        };
    }, [current]);
    return null;
}
