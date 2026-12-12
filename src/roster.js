import data from './data/roster.json';
import {RARITIES, DRAGON_EVOLUTIONS} from './config.js';

// Checks the roster for typos. Returns the good creatures and a message for each bad one.
export function checkRoster(list) {
  const good = [], problems = [];
  list.forEach((c, i) => {
    const name = c.name || `Creature number ${i + 1}`, bad = [];
    if (!c.name) bad.push('has no name');
    else if (list.findIndex(x => x.name === c.name) !== i) bad.push('has the same name as another creature');
    if (!RARITIES.some(r => r.n === c.rarity)) bad.push(`has an unknown rarity "${c.rarity}" (use ${RARITIES.map(r => r.n).join(', ')})`);
    if (![null, 1, 2, 3].includes(c.cls)) bad.push(`has class ${c.cls}, but it must be 1, 2, 3 or null`);
    if (!(c.hp > 0)) bad.push('needs hp above 0');
    if (!(c.dmg >= 0)) bad.push('needs a dmg number');
    if (bad.length) problems.push(`${name} ${bad.join(' and ')}. It has been left out of the game until this is fixed.`);
    else good.push(c);
  });
  return {good, problems};
}

const checked = checkRoster(data);
export const ROSTER = checked.good;
export const rosterProblems = checked.problems;
export const byName = n => ROSTER.find(x => x.name === n);
// Ice Dragon and Fire Dragon only come from evolving a Dragon, never from the wheels
export const wheelRoster = ROSTER.filter(c => !DRAGON_EVOLUTIONS.includes(c.name));
export const rarityColor = r => RARITIES.find(x => x.n === r).c;
