import {expect, it} from 'vitest';
import {createGame, newMember} from '../src/battle.js';
import {sellPet, undoSale} from '../src/campaign.js';
import {TEAM_LIMIT} from '../src/config.js';

const g = createGame('cpu');
const pets = count => Array.from({length: count}, () => newMember(g, 'Boar'));

it('puts a sold pet back in its place and returns the coins', () => {
  for (const equipped of [true, false]) {
    const blue = pets(3), reserve = pets(3), run = {coins: 7, earned: 9};
    const before = [[...blue], [...reserve]];
    const sale = sellPet(blue, reserve, (equipped ? blue : reserve)[1].id, run);
    expect(undoSale(blue, reserve, run, sale)).toBe(true);
    expect([blue, reserve]).toEqual(before);
    expect(run).toEqual({coins: 7, earned: 9});
  }
});

it('puts the pet in reserve when its place in the team was taken', () => {
  const blue = pets(TEAM_LIMIT), reserve = [], run = {coins: 0, earned: 0};
  const sale = sellPet(blue, reserve, blue[0].id, run);
  blue.push(newMember(g, 'Boar'));
  expect(undoSale(blue, reserve, run, sale)).toBe(true);
  expect(blue).toHaveLength(TEAM_LIMIT);
  expect(reserve).toEqual([sale.member]);
});

it('cannot undo when the coins are spent', () => {
  const blue = pets(2), reserve = [], run = {coins: 0, earned: 0};
  const sale = sellPet(blue, reserve, blue[0].id, run);
  run.coins = 0;
  expect(undoSale(blue, reserve, run, sale)).toBe(false);
  expect(blue).toHaveLength(1);
});
