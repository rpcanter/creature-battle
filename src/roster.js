import data from './data/roster.json';
import {RARITIES, DRAGON_EVOLUTIONS} from './config.js';
import {checkRoster} from './check-roster.js';

export {checkRoster};

const checked = checkRoster(data);
export const ROSTER = checked.good;
export const rosterProblems = checked.problems;
export const byName = n => ROSTER.find(x => x.name === n);
// Ice Dragon and Fire Dragon only come from evolving a Dragon, never from the wheels
export const wheelRoster = ROSTER.filter(c => !DRAGON_EVOLUTIONS.includes(c.name));
export const rarityColor = r => RARITIES.find(x => x.n === r).c;
