// Opens a closed account again. Only the owner of the service runs it, from this folder, with the wrangler sign-in:
//     node reopen.js person@example.com
// One id under «opened» in the answer means success. No id: there is no closed account with this address.
// With --local after the address it works on the local database of `wrangler dev`.

import {spawnSync} from 'node:child_process';
import {reopenSql} from './reopen-sql.js';

const [email, place = '--remote'] = process.argv.slice(2);
// no shell here: the address is only an argument
const {status} = spawnSync(
    'npx',
    ['--yes', 'wrangler@4.148.0', 'd1', 'execute', 'trailroutine-account', place, '--command', reopenSql(email)],
    {cwd: import.meta.dirname, stdio: 'inherit'},
);
process.exitCode = status ?? 1;
