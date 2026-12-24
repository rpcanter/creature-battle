import {it, expect} from 'vitest';
import {codeHash, redeem, available, grantPets, codeProblem} from '../src/codes.js';
import codes from '../src/data/codes.json';
import {byName, ROSTER, wheelRoster} from '../src/roster.js';
import {createGame, newMember, nextRound} from '../src/battle.js';
import {checkRosterText} from '../tools/roster-plugin.js';

const empty = {admin: false, pets: []};
it('ignores case and extra spaces, rejects disabled codes and duplicate claims', async () => {
  const hash = await codeHash('  TEST    code! ');
  const code = {hash, enabled: true, label: 'Test', admin: false, pets: ['Santa', 'Elf']};
  expect(hash).toBe(await codeHash('test code!'));
  expect(redeem([code], 'wrong', empty).rewards).toBeUndefined();
  expect(redeem([{...code, enabled: false}], hash, empty).rewards).toBeUndefined();
  const {rewards} = redeem([code], hash, empty);
  expect(available(byName('Santa'), rewards)).toBe(true);
  expect(available(byName('Bowie'), rewards)).toBe(false);
  expect(redeem([code], hash, rewards).rewards).toBeUndefined();
  expect(codeProblem([code, code], ROSTER)).toBeTruthy();
  expect(codeProblem(codes, ROSTER)).toBe('');
});

it('keeps Code pets off wheels, separates Admin access and grants one copy per save', () => {
  const holiday = codes.find(c => c.label === 'Christmas');
  const admin = codes.find(c => c.label === 'Admin');
  const owned = redeem(codes, holiday.hash, empty).rewards;
  expect(owned.pets).toEqual(['Santa', 'Elf']);
  const access = redeem(codes, admin.hash, empty).rewards;
  expect(available(byName('Bowie'), access)).toBe(true);
  expect(available(byName('Elf'), access)).toBe(false);
  expect(wheelRoster.some(c => c.rarity === 'Code')).toBe(false);
  const added = [], run = {};
  grantPets(run, ROSTER, owned, name => added.push(name));
  grantPets(JSON.parse(JSON.stringify(run)), ROSTER, owned, name => added.push(name));
  expect(added).toEqual(['Santa', 'Elf']);
});

it('Jolly Ride heals living teammates, respects max HP and skips the caster', () => {
  const g = createGame('free');
  const [santa, ally, full, dead] = g.teams.blue = ['Santa', 'Boar', 'Boar', 'Boar'].map(n => newMember(g,n));
  g.teams.red = [newMember(g, 'Boar')];
  g.teams.red[0].freeze = 1;
  santa.hp = ally.hp = 10;
  full.hp--;
  dead.hp = 0;
  nextRound(g);
  expect([santa.hp, ally.hp, full.hp, dead.hp]).toEqual([10, 15, 50, 0]);
});

it.each([0, 3])('Naughty List adds coal damage only when unlocked at level %i', level => {
  const g = createGame('cpu');
  const elf = newMember(g, 'Elf', level);
  g.teams.blue = [elf];
  const target = newMember(g, 'Boar');
  g.teams.red = [target];
  nextRound(g);
  expect(target.hp).toBeCloseTo(50 - (level ? 8.8 + 5 : 8));
});
it('validates editable coal damage and team healing', () => {
  expect(checkRosterText(JSON.stringify([byName('Santa'),byName('Elf')]))).toEqual([]);
  for (const changes of [{naughtyList: -1}, {jollyRide: 1.01}, {jollyRide: 0}]) {
    expect(checkRosterText(JSON.stringify([{...byName('Boar'), ...changes}])).length).toBeGreaterThan(0);
  }
});
