// The vector tiles in one PMTiles file, by tippecanoe (a package of Ubuntu). TIPPECANOE is the command to run it, for
// example in a container that has the directory of the files as its own working directory:
//     TIPPECANOE='docker exec <container> tippecanoe'

import {execFileSync} from 'node:child_process';

export const LAYER = 'trails';
// the zooms of MapLibre where the basemap has no trails or only a part of them (web/src/layers/far-trails.ts)
export const ZOOMS = {minzoom: 8, maxzoom: 13};

// Each trail from its zoom z. Not by the mark «tippecanoe: {minzoom}» of a feature: tippecanoe 2.49 of Ubuntu 24.04 then
// drops most of the lines without a message
function fromItsZoom() {
    const zooms = Array.from({length: ZOOMS.maxzoom - ZOOMS.minzoom + 1}, (_, i) => ZOOMS.minzoom + i);
    return {[LAYER]: ['any', ...zooms.map((zoom) => ['all', ['==', '$zoom', zoom], ['<=', 'z', zoom]])]};
}

export function makeTiles({directory, input, output}) {
    const [command, ...prefix] = (process.env.TIPPECANOE ?? 'tippecanoe').split(' ');
    const args = [
        ...['--output', output, '--force', '--quiet', '--layer', LAYER, '--read-parallel'],
        ...['--minimum-zoom', ZOOMS.minzoom, '--maximum-zoom', ZOOMS.maxzoom].map(String),
        ...['--name', 'Main trails for hikers', '--attribution', '© OpenStreetMap contributors'],
        ...['--feature-filter', JSON.stringify(fromItsZoom())],
        // the trails of a tile with the same zoom are one feature
        ...['--coalesce', '--reorder', '--simplification', '4', '--no-feature-limit', '--no-tile-size-limit'],
        input,
    ];
    execFileSync(command, [...prefix, ...args], {cwd: directory, stdio: 'inherit'});
}
