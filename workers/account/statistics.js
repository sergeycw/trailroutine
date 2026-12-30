// Prints the usage statistics (spec usage-statistics). Only the owner of the service runs it, from this folder, with the
// wrangler sign-in. The answer has addresses of people: do not paste it anywhere.
//     node statistics.js        the last 30 days
//     node statistics.js 7      the last 7 days
// With --local at the end it reads the local database of `wrangler dev`.

import {spawnSync} from 'node:child_process';
import {statisticsReport, statisticsSql} from './statistics-report.js';

const args = process.argv.slice(2);
const place = args.includes('--local') ? '--local' : '--remote';
const days = args.find((arg) => !arg.startsWith('--')) ?? '30';
const {status, stdout} = spawnSync(
    'npx',
    [
        ...['--yes', 'wrangler@4.148.0', 'd1', 'execute', 'trailroutine-account', place, '--json'],
        ...['--command', statisticsSql(Number(days))],
    ],
    {cwd: import.meta.dirname, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024},
);
if (status === 0) {
    const [counts, actions] = JSON.parse(stdout);
    console.log(statisticsReport(counts.results, actions.results));
} else {
    // with --json wrangler writes its error to the standard output
    console.error(stdout);
    process.exitCode = status ?? 1;
}
