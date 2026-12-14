// ===== RULES FINGERPRINT =====
// A short code made from every file that decides how a friend battle goes. The game
// and the room server each get it built in (vite.config.js and server/deploy.js).
// If they differ, the server turns players away as "a different version", because
// the same seed could then give a different battle on each screen.
//
// Run `node tools/rules-id.js` to print it. The automatic server deploy
// (.github/workflows/room-server.yml) compares it with the live server's.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';

// When battle.js or match.js import a new file from src/, add it here.
// tests/friend-room.test.js checks that none is missing.
export const RULE_FILES = [
  'src/battle.js', 'src/rng.js', 'src/util.js', 'src/roster.js', 'src/check-roster.js',
  'src/config.js', 'src/match.js', 'src/data/roster.json', 'server/room.js',
];

const root = fileURLToPath(new URL('..', import.meta.url));

export function rulesId() {
  const hash = createHash('sha256');
  for (const file of RULE_FILES) {
    // Windows and Linux line endings give the same code
    let text = readFileSync(root + file, 'utf8').replace(/\r\n/g, '\n');
    // The server's own address is set after deploying and changes no rule
    if (file === 'src/config.js') text = text.replace(/^export const FRIEND_SERVER = .*$/m, '');
    hash.update(file + '\n' + text + '\n');
  }
  return hash.digest('hex').slice(0, 12);
}

// Print it when run on its own
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(rulesId());
