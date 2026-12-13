import {expect, it} from 'vitest';
import {createGame, newMember, label, tag, resetFight} from '../src/battle.js';

it('keeps individual names across saves and resets without changing the species', () => {
  const g = createGame('cpu');
  const pet = newMember(g, 'Boar');
  pet.nickname = 'Coco';
  g.teams.blue = [JSON.parse(JSON.stringify(pet)), newMember(g, 'Boar')];
  resetFight(g);
  const [first, second] = g.teams.blue;
  expect(first.name).toBe('Boar');
  expect(label(g, 'blue', first)).toBe('Coco');
  expect(label(g, 'blue', second)).toBe('Boar');
  second.nickname = 'Coco';
  expect(label(g, 'blue', second)).toBe('Coco #2');
  second.nickname = '';
  expect(label(g, 'blue', second)).toBe('Boar');
});

it('escapes names in battle logs and ignores them in Free battle', () => {
  const g = createGame('cpu');
  const pet = newMember(g, 'Boar');
  pet.nickname = '<b>Kit</b>';
  g.teams.blue.push(pet);
  expect(tag(g, 'blue', pet)).not.toContain('<b>');
  g.mode = 'free';
  expect(label(g, 'blue', pet)).toBe('Boar');
});
