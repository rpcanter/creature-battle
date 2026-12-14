import {it, expect} from 'vitest';
import {createGame} from '../src/battle.js';
import {spawnPet} from '../src/campaign.js';

it('lets Admin spawn up to six high-level Red pets without using Blue reserve', () => {
  const g = createGame('cpu'), reserve = [];
  const spawn = () => spawnPet(g, {testing: true}, reserve, 'Bowie', 5, 'red');
  for (let i = 0; i < 6; i++) expect(spawn()).toMatchObject({name: 'Bowie', petLevel: 5});
  expect(spawn()).toBeUndefined();
  expect(g.teams.red).toHaveLength(6);
  expect(g.teams.blue).toEqual([]);
  expect(reserve).toEqual([]);
});

it('blocks custom opponents in normal games and during combat', () => {
  const g = createGame('cpu');
  expect(spawnPet(g, {testing: false}, [], 'Boar', 1, 'red')).toBeUndefined();
  g.round = 1;
  expect(spawnPet(g, {testing: true}, [], 'Boar', 1, 'red')).toBeUndefined();
  expect(g.teams.red).toEqual([]);
});
