import {expect, it} from 'vitest';
import {createGame, newMember, nextRound} from '../src/battle.js';
import {startTally, tallyRound, battleResult} from '../src/battle-result.js';
import {draftRed, waveInfo} from '../src/campaign.js';

function battle() {
  const g = createGame('cpu'), run = {coins: 20, earned: 50};
  g.teams.blue.push(newMember(g, 'Boar'), newMember(g, 'Boar'));
  g.teams.red.push(newMember(g, 'Boar'));
  startTally(run);
  return {g, run, blue: g.teams.blue, red: g.teams.red[0]};
}
const attack = (id, target, dealt) => ({type: 'attack', id, target, dealt});

it('picks the pet with the most damage to Red and counts the coins', () => {
  const {g, run, blue, red} = battle();
  g.events = [attack(blue[0].id, red.id, 5), attack(blue[1].id, red.id, 3), attack(red.id, blue[0].id, 99)];
  tallyRound(g, run);
  g.events = [attack(blue[1].id, red.id, 4)];
  tallyRound(g, run);
  run.earned += 30;
  run.battle.lost = 5;
  expect(battleResult(g, run)).toEqual({coins: 25, best: blue[1], damage: 7});
});

it('ignores damage to your own pets, and recruited Red creatures', () => {
  const {g, run, blue, red} = battle();
  red.homeTeam = 'red';
  g.teams.blue.push(g.teams.red.pop());
  g.teams.red.push(newMember(g, 'Boar'));
  g.events = [attack(blue[0].id, blue[1].id, 9), attack(blue[0].id, blue[0].id, 9), attack(red.id, g.teams.red[0].id, 9)];
  tallyRound(g, run);
  expect(battleResult(g, run)).toEqual({coins: 0, best: null, damage: 0});
});

it('works with a real round and with saves from before this feature', () => {
  const {g, run} = battle();
  nextRound(g);
  tallyRound(g, run);
  expect(battleResult(g, run).best).toBe(g.teams.blue[0]);
  tallyRound(g, {earned: 0});
  expect(battleResult(g, {earned: 0})).toBeNull();
});

it('announces the same number of creatures as Red really drafts', () => {
  const g = createGame('cpu');
  for (const wave of [1, 2, 5, 6, 11, 21]) {
    const {team, from, to} = draftRed(g, wave);
    expect(waveInfo(wave)).toEqual({from, to, size: team.length});
  }
});
