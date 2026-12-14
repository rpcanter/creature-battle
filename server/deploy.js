// Runs wrangler with the rules fingerprint built in (see tools/rules-id.js).
//   node deploy.js        puts the server online (npm run deploy)
//   node deploy.js dev    runs it on your own computer (npm run dev)
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {rulesId} from '../tools/rules-id.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const wrangler = fileURLToPath(new URL('./node_modules/wrangler/bin/wrangler.js', import.meta.url));
const command = process.argv[2] === 'dev' ? ['dev', ...process.argv.slice(3)] : ['deploy', ...process.argv.slice(2)];
const id = rulesId();
console.log('Rules fingerprint: ' + id);
const run = spawnSync(process.execPath, [wrangler, ...command, '--define', `__RULES_ID__:"${id}"`], {stdio: 'inherit', cwd: here});
process.exit(run.status ?? 1);
