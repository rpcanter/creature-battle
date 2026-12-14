// A friend match needs both players' games to show the same battle.
// With the same seed, a battle must play out exactly the same, move for move.
import {it, expect, afterEach} from 'vitest';
import {createGame, newMember, nextRound} from '../src/battle.js';
import {wheelRoster} from '../src/roster.js';
import {useSeed, seededRandom} from '../src/rng.js';

afterEach(() => useSeed(null));

function play(seed, blue, red) {
  useSeed(seed);
  const g = createGame('free'), lines = [];
  g.log = html => lines.push(html);
  g.teams.blue = blue.map(n => newMember(g, n));
  g.teams.red = red.map(n => newMember(g, n));
  for (let i = 0; !g.over && i < 3000; i++) nextRound(g);
  useSeed(null);
  return {result: g.result, log: lines.join('\n')};
}

it('plays the same battle twice from the same seed', () => {
  const names = wheelRoster.map(c => c.name), pickName = seededRandom(7);
  let differ = 0;
  for (let i = 0; i < 100; i++) {
    const team = () => Array.from({length: 5}, () => names[Math.floor(pickName() * names.length)]);
    const blue = team(), red = team();
    const a = play(1000 + i, blue, red), b = play(1000 + i, blue, red);
    expect(b.log).toBe(a.log);
    if (play(9000 + i, blue, red).log !== a.log) differ++;
  }
  // a different seed should usually give a different battle
  expect(differ).toBeGreaterThan(50);
});

it('goes back to normal random numbers without a seed', () => {
  useSeed(5);
  useSeed(null);
  const g = createGame('free');
  g.teams.blue = [newMember(g, wheelRoster[0].name)];
  g.teams.red = [newMember(g, wheelRoster[1].name)];
  expect(() => nextRound(g)).not.toThrow();
});
