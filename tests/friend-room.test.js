// Tests for a Play a friend room (server/room.js), with pretend players.
import {it, expect, afterEach} from 'vitest';
import {Room} from '../server/room.js';
import {RULES_ID, playOut, spinCreature, setupBattle} from '../src/match.js';
import {rulesId, RULE_FILES} from '../tools/rules-id.js';
import {readFileSync} from 'node:fs';
import {RARITIES, MATCH_SPINS, MATCH_WINS, ORDER_SECONDS, SPIN_SECONDS} from '../src/config.js';
import {wheelRoster} from '../src/roster.js';
import {nextRound} from '../src/battle.js';
import {useSeed} from '../src/rng.js';

afterEach(() => useSeed(null));

function makeRoom() {
  const inbox = new Map(), timers = [];
  let clock = 0;
  const room = new Room({
    send: (conn, msg) => inbox.get(conn).push(msg),
    later: (fn, ms) => { const t = {fn, ms, on: true}; timers.push(t); return () => { t.on = false; }; },
    seed: () => 42,
    now: () => clock,
  });
  const player = (name) => { inbox.set(name, []); return name; };
  const last = (conn, t) => inbox.get(conn).filter(m => m.t === t).at(-1);
  const runTimers = () => { for (const t of timers.splice(0)) if (t.on) t.fn(); };
  const wait = ms => { clock += ms; };
  return {room, player, last, runTimers, inbox, wait, timers};
}

it('lets a host make a room and one friend join', () => {
  const {room, player, last} = makeRoom();
  const host = player('host'), guest = player('guest'), third = player('third');
  expect(room.join(guest, {create: false, rules: RULES_ID})).toBe(false);
  expect(last(guest, 'error').reason).toBe('no-room');
  expect(room.join(host, {create: true, rules: RULES_ID})).toBe(true);
  expect(last(host, 'joined').side).toBe('blue');
  expect(room.join(guest, {create: false, rules: RULES_ID})).toBe(true);
  expect(last(guest, 'joined').side).toBe('red');
  expect(room.join(third, {create: false, rules: RULES_ID})).toBe(false);
  expect(last(third, 'error').reason).toBe('full');
  // both get their own spins, and see the friend's spins too
  const hostDraft = last(host, 'draft'), guestDraft = last(guest, 'draft');
  expect(hostDraft.spins).toHaveLength(MATCH_SPINS);
  expect(hostDraft.friendSpins).toEqual(guestDraft.spins);
  expect(guestDraft.friendSpins).toEqual(hostDraft.spins);
  // the order timer starts after the wheels have turned on screen
  expect(hostDraft.seconds).toBe(ORDER_SECONDS + SPIN_SECONDS);
});

it('turns away a game with different creatures or settings', () => {
  const {room, player, last} = makeRoom();
  const host = player('host');
  expect(room.join(host, {create: true, rules: 'old'})).toBe(false);
  expect(last(host, 'error').reason).toBe('version');
});

it('plays the battle when both are ready, with the orders they chose', () => {
  const {room, player, last} = makeRoom();
  const host = player('host'), guest = player('guest');
  room.join(host, {create: true, rules: RULES_ID});
  room.join(guest, {create: false, rules: RULES_ID});
  const spins = last(host, 'draft').spins;
  const mine = spins.map((s, i) => s.name ? i : -1).filter(i => i >= 0).reverse();
  room.message(host, {t: 'ready', order: [...mine, 99, mine[0]]}); // junk and repeats are ignored
  expect(last(guest, 'friendReady')).toBeTruthy();
  expect(last(host, 'battle')).toBeUndefined();
  room.message(guest, {t: 'ready'});
  const b = last(host, 'battle');
  expect(b).toEqual(last(guest, 'battle'));
  expect(b.blue).toEqual(mine.map(i => spins[i].name));
  expect(b.result).toBe(playOut(b.blue, b.red, b.seed));
  expect(b.score[b.result]).toBe(1);
});

it('starts the battle anyway when the order timer runs out', () => {
  const {room, player, last, runTimers} = makeRoom();
  const host = player('host'), guest = player('guest');
  room.join(host, {create: true, rules: RULES_ID});
  room.join(guest, {create: false, rules: RULES_ID});
  room.message(host, {t: 'ready', order: []});
  runTimers();
  expect(last(guest, 'battle')).toBeTruthy();
});

it('uses the order on screen when the timer starts the battle', () => {
  const {room, player, last, runTimers} = makeRoom();
  const host = player('host'), guest = player('guest');
  room.join(host, {create: true, rules: RULES_ID});
  room.join(guest, {create: false, rules: RULES_ID});
  const spins = last(host, 'draft').spins;
  const mine = spins.map((s, i) => s.name ? i : -1).filter(i => i >= 0).reverse();
  room.message(host, {t: 'order', order: mine}); // moved, but never pressed Ready
  runTimers();
  expect(last(host, 'battle').blue).toEqual(mine.map(i => spins[i].name));
});

it('ends the match at MATCH_WINS wins and can start a rematch', () => {
  const {room, player, last} = makeRoom();
  const host = player('host'), guest = player('guest');
  room.join(host, {create: true, rules: RULES_ID});
  room.join(guest, {create: false, rules: RULES_ID});
  let b;
  for (let i = 0; i < 10; i++) {
    room.message(host, {t: 'ready'}); room.message(guest, {t: 'ready'});
    b = last(host, 'battle');
    if (b.over) break;
    room.message(host, {t: 'next'}); room.message(guest, {t: 'next'});
  }
  expect(b.over).toBe(true);
  expect(Math.max(b.score.blue, b.score.red) >= MATCH_WINS || b.battle === 5).toBe(true);
  room.message(host, {t: 'next'}); room.message(guest, {t: 'next'});
  expect(last(host, 'draft').battle).toBe(1);
  expect(last(host, 'draft').score).toEqual({blue: 0, red: 0, draw: 0});
});

it('keeps a dropped player\'s place for a while, then tells the other they left', () => {
  const {room, player, last, runTimers} = makeRoom();
  const host = player('host'), guest = player('guest');
  room.join(host, {create: true, rules: RULES_ID});
  room.join(guest, {create: false, rules: RULES_ID});
  room.leave(host);
  expect(last(guest, 'away').seconds).toBe(60);
  expect(room.players).toHaveLength(2);
  expect(last(guest, 'left')).toBeUndefined();
  runTimers(); // RECONNECT_SECONDS later (the draft timer also runs, starting the battle)
  expect(last(guest, 'left')).toBeTruthy();
  expect(room.players).toHaveLength(1);
});

it('lets a dropped player come back to their draft with the order they set', () => {
  const {room, player, last, wait} = makeRoom();
  const host = player('host'), guest = player('guest'), again = player('again'), stranger = player('stranger');
  room.join(host, {create: true, rules: RULES_ID});
  room.join(guest, {create: false, rules: RULES_ID});
  const {token} = last(guest, 'joined');
  const spins = last(guest, 'draft').spins;
  const mine = spins.map((s, i) => s.name ? i : -1).filter(i => i >= 0).reverse();
  room.message(guest, {t: 'order', order: mine});
  room.leave(guest);
  wait(20000);
  expect(room.join(stranger, {rules: RULES_ID, rejoin: 'wrong'})).toBe(false);
  expect(last(stranger, 'error').reason).toBe('expired');
  expect(room.join(again, {rules: RULES_ID, rejoin: token})).toBe(true);
  expect(last(again, 'joined')).toEqual({t: 'joined', side: 'red', token});
  expect(last(host, 'back')).toBeTruthy();
  const draft = last(again, 'draft');
  expect(draft.spins).toEqual(spins);
  expect(draft.order).toEqual(mine);
  expect(draft.seconds).toBe(ORDER_SECONDS + SPIN_SECONDS - 20);
  expect(draft.friendSpins).toEqual(last(host, 'draft').spins);
  // the match goes on with the new connection
  room.message(again, {t: 'ready'}); room.message(host, {t: 'ready'});
  expect(last(again, 'battle').red).toEqual(mine.map(i => spins[i].name));
});

it('shows a returning player the battle so far', () => {
  const {room, player, last, wait} = makeRoom();
  const host = player('host'), guest = player('guest'), again = player('again');
  room.join(host, {create: true, rules: RULES_ID});
  room.join(guest, {create: false, rules: RULES_ID});
  const {token} = last(host, 'joined');
  room.message(host, {t: 'ready'}); room.message(guest, {t: 'ready'});
  const battle = last(guest, 'battle');
  room.leave(host);
  wait(4500);
  room.join(again, {rules: RULES_ID, rejoin: token});
  expect(last(again, 'battle')).toEqual({...battle, elapsed: 4500, watched: false});
});

it('tells a player who comes back that their friend left while both were away', () => {
  const {room, player, last, timers} = makeRoom();
  const host = player('host'), guest = player('guest'), again = player('again');
  room.join(host, {create: true, rules: RULES_ID});
  room.join(guest, {create: false, rules: RULES_ID});
  const {token} = last(guest, 'joined');
  room.leave(host);
  const hostGone = timers.at(-1);
  room.leave(guest);
  hostGone.fn(); // only the host's minute runs out
  room.join(again, {rules: RULES_ID, rejoin: token});
  expect(last(again, 'joined').side).toBe('blue');
  expect(last(again, 'left')).toBeTruthy();
  expect(last(again, 'draft')).toBeUndefined();
  expect(room.players).toHaveLength(1);
});

it('lets a friend join while the host is briefly away', () => {
  const {room, player, last} = makeRoom();
  const host = player('host'), guest = player('guest'), again = player('again');
  room.join(host, {create: true, rules: RULES_ID});
  const {token} = last(host, 'joined');
  room.leave(host);
  expect(room.join(guest, {create: false, rules: RULES_ID})).toBe(true);
  room.join(again, {rules: RULES_ID, rejoin: token});
  expect(last(again, 'draft').battle).toBe(1);
});

it('spins with the normal wheel and never swaps in another creature', () => {
  const rarities = RARITIES.map(r => r.n);
  for (let i = 0; i < 500; i++) {
    const s = spinCreature();
    expect(rarities).toContain(s.rarity);
    if (s.name) {
      const c = wheelRoster.find(x => x.name === s.name);
      expect([c.rarity, c.cls]).toEqual([s.rarity, s.cls]);
    } else {
      expect(wheelRoster.some(x => x.rarity === s.rarity && x.cls === s.cls)).toBe(false);
    }
  }
});

it('shows the same battle on screen as the server decided', () => {
  const names = wheelRoster.map(c => c.name);
  for (let seed = 1; seed <= 30; seed++) {
    const blue = names.slice(seed % 10, seed % 10 + 4), red = names.slice(seed % 7 + 3, seed % 7 + 8);
    const decided = playOut(blue, red, seed);
    // the friend page plays round by round instead of all at once
    const g = setupBattle(blue, red, seed);
    for (let i = 0; !g.over && i < 10000; i++) nextRound(g);
    useSeed(null);
    expect(g.result).toBe(decided);
  }
});

it('a team with no creatures loses', () => {
  expect(playOut(['Rat'], [], 1)).toBe('blue');
  expect(playOut([], [], 1)).toBe('draw');
});

it('builds the rules fingerprint into the game', () => {
  expect(RULES_ID).toBe(rulesId());
  expect(RULES_ID).toMatch(/^[0-9a-f]{12}$/);
});

it('lists every file the friend battle rules use in the fingerprint', () => {
  // Follow the imports from the rule files: each src/ or server/ file they use must be listed
  const missing = [];
  for (const file of RULE_FILES.filter(f => f.endsWith('.js'))) {
    const dir = file.slice(0, file.lastIndexOf('/') + 1);
    for (const [, path] of readFileSync(file, 'utf8').matchAll(/from '(\.{1,2}\/[^']+)'/g)) {
      const used = new URL(path, 'file:///' + dir).pathname.slice(1);
      if (!RULE_FILES.includes(used)) missing.push(`${used} (used by ${file})`);
    }
  }
  expect(missing).toEqual([]);
});
