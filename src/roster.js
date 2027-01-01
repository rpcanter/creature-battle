import data from './data/roster.json';
import {ALL_RARITIES, CLASSES, DRAGON_EVOLUTIONS} from './config.js';
import {checkRoster} from './check-roster.js';

export {checkRoster};

const checked = checkRoster(data);
export const ROSTER = checked.good;
export const rosterProblems = checked.problems;
export const byName = n => ROSTER.find(x => x.name === n);
// Ice Dragon and Fire Dragon only come from evolving a Dragon, never from the wheels
export const campaignRoster = ROSTER.filter(c => c.rarity !== 'Admin' && c.rarity !== 'Code');
export const wheelRoster = campaignRoster.filter(c => !DRAGON_EVOLUTIONS.includes(c.name));
export const rarityColor = r => ALL_RARITIES.find(x => x.n === r).c;

// Use the picker order, including manual-only creatures and both Dragon forms.
export function rosterByRarity() {
  return ALL_RARITIES.flatMap(r => ROSTER.filter(c => c.rarity === r.n));
}

// Copies keep each spin's drawing angles independent in a multi-spin.
export function classesFor(rarity, pool = wheelRoster) {
  const hasFourth = pool.some(c => c.rarity === rarity && c.cls === 4);
  return CLASSES.filter(c => hasFourth || c.v !== 4).map(c => ({
    ...c, p: !hasFourth && c.v === 1 ? 60 : c.p,
  }));
}
