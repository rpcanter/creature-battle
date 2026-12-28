import {it, expect, vi} from 'vitest';
import {byName, checkRoster} from '../src/roster.js';
import {createGame, newMember, nextRound} from '../src/battle.js';
import {checkRosterText} from '../tools/roster-plugin.js';

it('reads old healing and coal amounts at full chance', () => {
  const pet = {...byName('Boar'), jollyRide: 0.2, naughtyList: 10};
  const {good} = checkRoster([pet]);
  expect(good[0].jollyRide).toEqual({chance: 1, heal: 0.2});
  expect(good[0].naughtyList).toEqual({chance: 1, damage: 10});
});

it.each([[0, 1, 0.2, 0.7, 0, 10], [1, 0, 0.5, 0, 10, 0],
  [0.4, 0.4, 0.39, 0.4, 10, 0], [0.4, 0.4, 0.4, 0.39, 0, 10]])(
  'checks healing %f and coal %f separately on rolls %f and %f', (heal, coal, first, second, healed, damage) => {
    const pet = byName('Santa');
    const original = {...pet};
    const rng = vi.spyOn(Math, 'random').mockReturnValueOnce(second).mockReturnValueOnce(first);
    try {
      pet.jollyRide = {chance: heal, heal: 0.2};
      pet.naughtyList = {chance: coal, damage: 10};
      const g = createGame('free');
      g.teams.blue = ['Santa', 'Boar', 'Boar'].map(name => newMember(g, name));
      const target = newMember(g, 'Boar');
      g.teams.red = [target];
      target.freeze = 1;
      for (const ally of g.teams.blue.slice(1)) ally.hp = 5;
      nextRound(g);
      for (const ally of g.teams.blue.slice(1)) expect(ally.hp).toBe(5 + healed);
      expect(target.hp).toBe(target.max - pet.dmg - damage);
    } finally {
      rng.mockRestore();
      delete pet.jollyRide;
      delete pet.naughtyList;
      Object.assign(pet, original);
    }
  });

it.each([0, 3])('Jolly Ride heals from last place after attacks at level %i only if unlocked', level => {
  const g = createGame('cpu');
  const front = newMember(g, 'Boar');
  const santa = newMember(g, 'Santa', level);
  g.teams.blue = [front, newMember(g, 'Boar'), santa];
  g.teams.red = [newMember(g, 'Boar')];
  nextRound(g);
  const heal = level >= 3 ? Math.min(byName('Boar').dmg, front.max * byName('Santa').jollyRide.heal) : 0;
  expect(front.hp).toBe(front.max - byName('Boar').dmg + heal);
  expect(g.events.filter(e => e.type === 'heal')).toHaveLength(level >= 3 ? 1 : 0);
});

it('a stunned back-line healer waits until the next round', () => {
  const g = createGame('free');
  const [front, santa] = g.teams.blue = ['Boar', 'Santa'].map(name => newMember(g, name));
  g.teams.red = [newMember(g, 'Boar')];
  g.teams.red[0].freeze = 2;
  front.hp = 5;
  santa.stun = 1;
  nextRound(g);
  expect(front.hp).toBe(5);
  nextRound(g);
  expect(front.hp).toBeGreaterThan(5);
});

it('rejects invalid activation chances on save', () => {
  for (const chance of [-0.01, 1.01, null]) {
    for (const skill of [{jollyRide: {chance, heal: 0.1}}, {naughtyList: {chance, damage: 5}}]) {
      expect(checkRosterText(JSON.stringify([{...byName('Boar'), ...skill}])).length).toBeGreaterThan(0);
    }
  }
});
