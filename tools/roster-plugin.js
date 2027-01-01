// Lets the roster editor read and save src/data/roster.json while `npm run dev` runs.
// It only exists on the dev server on your own computer: the published game has no
// way to change the roster.
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {codeProblem} from '../src/codes.js';
import {checkRoster, PET_ABILITIES} from '../src/check-roster.js';

const ROSTER_FILE = fileURLToPath(new URL('../src/data/roster.json', import.meta.url));
const CODE_FILE = fileURLToPath(new URL('../src/data/codes.json', import.meta.url));
const ABILITY_KEYS = ['naughtyList', 'jollyRide', 'burn', 'freeze', 'thorns', 'rebirth', 'raiseDead', 'ranged', 'pounce', 'grab', 'strangle', 'flashbang',
  'slam', 'venom', 'blizzard', 'darkMagic', 'infection', 'mirror'];
const ALLOWED_KEYS = ['name', 'rarity', 'hp', 'dmg', 'cls', ...ABILITY_KEYS, 'fireBall'];

// Returns a list of problems; an empty list means the text is safe to save.
export function checkRosterText(text) {
  let list;
  try { list = JSON.parse(text); } catch (error) { return [`It is not valid JSON: ${error.message}`]; }
  if (!Array.isArray(list) || list.length === 0) return ['The roster must be a list with at least one creature.'];
  const problems = checkRoster(list).problems.map(p => p.replace(' It has been left out of the game until this is fixed.', ''));
  for (const c of list) {
    const unknown = Object.keys(c).filter(k => !ALLOWED_KEYS.includes(k) && !PET_ABILITIES.includes(k));
    if (unknown.length) problems.push(`${c.name} has unknown fields: ${unknown.join(', ')}.`);
  }
  return problems;
}

export default function rosterPlugin() {
  return {
    name: 'roster-editor-save',
    apply: 'serve', // dev server only, never part of the build
    // When roster.json changes, only the game reloads (src/main.js listens for this),
    // so the editor page keeps its place and its "Saved" message.
    handleHotUpdate({file, server}) {
      if (![ROSTER_FILE, CODE_FILE].some(path => file.replace(/\\/g, '/') === path.replace(/\\/g, '/'))) return;
      server.ws.send({type: 'custom', event: 'roster:changed'});
      return [];
    },
    configureServer(server) {
      function register(endpoint, path) {
        server.middlewares.use(endpoint, async (req, res) => {
          const reply = (status, body) => {
            res.statusCode = status;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(body));
          };
          try {
            if (req.method === 'GET') return reply(200, {text: await readFile(path, 'utf8')});
            if (req.method !== 'PUT') return reply(405, {problems: ['Only GET and PUT work here.']});
            let text = '';
            for await (const chunk of req) {
              text += chunk;
              if (text.length > 1_000_000) return reply(413, {problems: ['That roster is far too big.']});
            }
            let problems;
            if (path === CODE_FILE) {
              const rows = JSON.parse(text);
              const roster = JSON.parse(await readFile(ROSTER_FILE, 'utf8'));
              problems = [codeProblem(rows, roster)].filter(Boolean);
            } else {
              problems = checkRosterText(text);
            }
            if (problems.length) return reply(400, {problems});
            // Keep the file's line endings (Windows checkouts use \r\n), so git sees only real changes
            const windows = (await readFile(path, 'utf8')).includes('\r\n');
            const lines = text.replace(/\r\n/g, '\n');
            await writeFile(path, windows ? lines.replace(/\n/g, '\r\n') : lines, 'utf8');
            reply(200, {saved: true});
          } catch (error) {
            reply(500, {problems: [error.message]});
          }
        });
      }
      register('/__roster', ROSTER_FILE);
      register('/__codes', CODE_FILE);
    },
  };
}
