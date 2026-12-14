// ===== FRIEND MATCH RULES =====
// Shared by the friend page (src/friend.js) and the room server (server/room.js),
// so both run exactly the same spins and battles. No screen code here.
import {RARITIES} from './config.js';
import {classesFor, wheelRoster} from './roster.js';
import {createGame, newMember, nextRound} from './battle.js';
import {pick, randomItem} from './util.js';
import {useSeed} from './rng.js';

// One spin with the normal wheel odds. An empty pool stays empty (name: null).
export function spinCreature() {
  const r = pick(RARITIES), c = pick(classesFor(r.n));
  const pool = wheelRoster.filter(x => x.rarity === r.n && x.cls === c.v);
  return {rarity: r.n, cls: c.v, name: pool.length ? randomItem(pool).name : null};
}

// Sets up a friend battle. It is a Free battle (every ability works, pet level 0),
// with the host as Blue and the guest as Red on both screens.
// Leaves the seed switched on: call useSeed(null) when the battle is over.
export function setupBattle(blue, red, seed) {
  useSeed(seed);
  const g = createGame('free');
  g.teams.blue = blue.map(name => newMember(g, name));
  g.teams.red = red.map(name => newMember(g, name));
  // A team with no creatures (every spin empty) loses straight away.
  if (!blue.length || !red.length) {
    g.over = true;
    g.result = !blue.length && !red.length ? 'draw' : blue.length ? 'blue' : 'red';
  }
  return g;
}

// Plays a whole battle at once. The server uses this to decide the winner.
export function playOut(blue, red, seed) {
  const g = setupBattle(blue, red, seed);
  for (let i = 0; !g.over && i < 10000; i++) nextRound(g);
  useSeed(null);
  return g.over ? g.result : 'draw';
}

// The rules fingerprint (see tools/rules-id.js), built in by Vite or by the
// server's deploy script. Both players and the server must have the same one.
/* global __RULES_ID__ */
export const RULES_ID = typeof __RULES_ID__ === 'string' ? __RULES_ID__ : 'unknown';
