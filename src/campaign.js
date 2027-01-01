// ===== YOU VS COMPUTER: computer team and saving =====
import {
  RARITIES, DRAGON_EVOLUTIONS, MAX_PET_LEVEL, TEAM_LIMIT, SAVE_KEY, UPGRADE_COST,
  ROBOT_FULL_LEVEL_WAVE, ROBOT_LEVEL_WAVE, ROBOT_LEVEL_CHANCE, ROBOT_WAVE_BANDS,
} from './config.js';
import {PERKS, PERK_SLOTS} from './config.js';
import {byName, wheelRoster, classesFor} from './roster.js';
import {newMember} from './battle.js';
import {pick, randomItem} from './util.js';

const waveBand = wave => ROBOT_WAVE_BANDS.find(band => wave <= band.through);

export function canRetryWave(g, run) {
  return g.mode === 'cpu' && run?.lives === 'infinite' && g.over && g.result === 'red';
}

export function buyPerk(run, kind) {
  const slots = run.slots ?? 1;
  const perks = run.perks ?? [];
  const slot = kind === 'slot';
  const cost = slot ? PERK_SLOTS[slots] : PERKS[kind]?.cost;
  if (!Number.isFinite(cost) || run.coins < cost || (!slot && perks.length >= slots)) return false;
  run.coins -= cost;
  if (slot) run.slots = slots + 1;
  else run.perks = [...perks, {kind, left: PERKS[kind].waves}];
  return true;
}

// How special a spun creature is: 0 for Common to Epic, then 1 Legendary,
// 2 Exotic, 3 Mythic, 4 Eternal. Only for the sound and sparks, not the odds.
export function findTier(rarity) {
  const index = RARITIES.findIndex(r => r.n === rarity);
  return Math.max(0, index - RARITIES.findIndex(r => r.n === 'Legendary') + 1);
}

// Which tip a new player needs right now. The tips follow the first two waves
// and are over ('done') from wave 3. '' means: nothing to explain at this moment.
export function nextTip({wave, round, over, spins, canUpgrade}) {
  if (wave > 2) return 'done';
  if (over) return '';
  if (round > 0) return wave === 1 ? 'watch' : '';
  if (wave === 1) return spins ? 'spin' : 'order';
  return spins ? 'newSpins' : canUpgrade ? 'upgrade' : '';
}

// What a player can still do to get stronger after losing a wave
export function lossAdvice(run, spins, equipped, reserve) {
  const canLevelUp = m => !m.loaner && m.petLevel < MAX_PET_LEVEL && run.coins >= UPGRADE_COST[m.petLevel + 1];
  return {
    spins,
    // Where the pet is that can level up, because its Upgrade button is there too
    upgrade: equipped.some(canLevelUp) ? 'team' : reserve.some(canLevelUp) ? 'reserve' : '',
    // Try each purchase on a copy, so nothing is really bought
    perk: [...Object.keys(PERKS), 'slot'].some(kind => buyPerk({...run}, kind)),
  };
}

export function redTiers(wave) {
  const {from, to} = waveBand(wave);
  return RARITIES.slice(RARITIES.findIndex(r => r.n === from), RARITIES.findIndex(r => r.n === to) + 1);
}

// What Red brings in a wave: how many creatures and from which rarities
export function waveInfo(wave) {
  const {from, to, slots} = waveBand(wave);
  return {from, to, size: wave === 1 ? 2 : slots};
}

export function robotLevelCap(wave) {
  if (wave < ROBOT_LEVEL_WAVE) return 0;
  return wave < ROBOT_FULL_LEVEL_WAVE ? 3 : MAX_PET_LEVEL;
}

export function draftRed(g, wave) {
  const {from, to, size} = waveInfo(wave);
  const allowed = redTiers(wave);
  const tiers = allowed.filter(r => wheelRoster.some(c => c.rarity === r.n && c.cls !== null));
  const forms = DRAGON_EVOLUTIONS.filter(name => allowed.some(r => r.n === byName(name)?.rarity));
  const team = [];
  const maxLevel = robotLevelCap(wave);
  // Red drafts from eligible pools. The player's two wheels still allow empty rolls.
  for (let i = 0; tiers.length && i < size; i++) {
    const rarity = pick(tiers);
    const matching = wheelRoster.filter(c => c.rarity === rarity.n && c.cls !== null);
    const cls = pick(classesFor(rarity.n).filter(c => matching.some(pet => pet.cls === c.v)));
    const pet = randomItem(matching.filter(c => c.cls === cls.v));
    let level = wave >= ROBOT_LEVEL_WAVE && Math.random() < ROBOT_LEVEL_CHANCE
      ? 1 + Math.floor(Math.random() * maxLevel) : 0;
    if (pet.name === 'Dragon' && !forms.length) level = Math.min(level, 2);
    team.push(newMember(g, pet.name, level, forms));
  }
  return {team, from, to};
}

export function equipPet(blue, reserve, id, swapId) {
  const index = reserve.findIndex(m => m.id === id);
  if (index < 0) return false;
  if (blue.length < TEAM_LIMIT) {
    blue.push(...reserve.splice(index, 1));
  } else {
    const slot = blue.findIndex(m => m.id === swapId);
    if (slot < 0) return false;
    [blue[slot], reserve[index]] = [reserve[index], blue[slot]];
  }
  return true;
}

export function unequipPet(blue, reserve, id) {
  const index = blue.findIndex(m => m.id === id);
  if (index < 0) return false;
  reserve.push(...blue.splice(index, 1));
  return true;
}

export const saleValue = member => RARITIES.findIndex(r => r.n === byName(member.name).rarity) + 1;

export function sellPet(blue, reserve, id, run) {
  if ([...blue, ...reserve].filter(m => !m.loaner).length < 2) return null;
  const group = blue.some(m => m.id === id) ? blue : reserve;
  const index = group.findIndex(m => m.id === id);
  if (index < 0 || group[index].loaner) return null;
  const [member] = group.splice(index, 1);
  const coins = saleValue(member);
  run.coins += coins;
  run.earned += coins;
  return {member, coins, index, equipped: group === blue};
}

// Takes a sale back: the pet returns to its old place and the coins go back.
// Not possible once the coins are spent.
export function undoSale(blue, reserve, run, {member, coins, index, equipped}) {
  if (run.coins < coins) return false;
  run.coins -= coins;
  run.earned -= coins;
  // Its place may be taken by now; then it goes to the reserve
  if (equipped && blue.length < TEAM_LIMIT) blue.splice(index, 0, member);
  else if (equipped) reserve.push(member);
  else reserve.splice(index, 0, member);
  return true;
}

// Settle the whole batch together. Prefer keeping an unmarked pet if
// one was rolled, even when it came after an auto-sell selection.
export function collectSpins(blue, reserve, run, results) {
  const pets = results.filter(r => r.got);
  const marked = r => run.autoSell?.includes(r.got.name);
  const hasPet = [...blue, ...reserve].some(m => !m.loaner);
  const protect = hasPet ? null : pets.find(r => !marked(r)) ?? pets[0];
  for (const result of pets) {
    if (marked(result) && result !== protect) {
      result.sold = saleValue(result.got);
      run.coins += result.sold;
      run.earned += result.sold;
    } else {
      result.protected = !!marked(result);
      (blue.length < TEAM_LIMIT ? blue : reserve).push(result.got);
    }
  }
}

export function makeLoaner(g) {
  const starter = wheelRoster.find(c => c.rarity === 'Common' && c.cls !== null);
  return starter ? {...newMember(g, starter.name), loaner: true} : null;
}

// Keep the original testing flag so existing test saves retain Admin.
export function adminAmount(run, amount) {
  return run?.testing === true && Number.isSafeInteger(amount) && amount > 0;
}

export function spawnPet(g, run, reserve, name, level, team = 'blue') {
  if (team !== 'blue' && team !== 'red') return;
  if (team === 'red' && g.teams.red.length >= TEAM_LIMIT) return;
  if (!run?.testing || g.mode !== 'cpu' || g.over || g.round || !byName(name)) return;
  if (!Number.isInteger(level) || level < 0 || level > MAX_PET_LEVEL) return;
  const pet = newMember(g, name, level);
  const group = g.teams[team].length < TEAM_LIMIT ? g.teams[team] : reserve;
  group.push(pet);
  return pet;
}

// Admin matches can jump waves, so only normal matches set the best wave.
export function bestWave(best, run, wave) {
  return run?.testing ? best : Math.max(best, wave);
}

// Only the selected match is live. A lost one-life run stays in history.
export function switchMatch(saved, index) {
  const previous = saved.active;
  saved.active = index === undefined ? null : saved.others.splice(index, 1)[0];
  if (previous && !(previous.run.lives === 'one' && previous.outcome === 'loss')) {
    saved.others.unshift(previous);
  }
}

// Build a new save first so a failed write leaves the current match intact.
export function withoutRun(saved, group, index) {
  if (group === 'active') return {...saved, active: null};
  if (!['others', 'history'].includes(group) || !saved[group][index]) return null;
  const next = {...saved, [group]: saved[group].filter((_, i) => i !== index)};
  // A just-finished one-life match also occupies the result screen.
  if (group === 'history' && index === 0 && saved.active?.outcome === 'loss' &&
      saved.active.run.lives === 'one') next.active = null;
  return next;
}

// ----- Saving in the browser -----
export function loadSave() {
  const out = {best: 0, history: [], active: null, others: []};
  try {
    out.best = +localStorage.getItem('creatureBattle.best') || 0;
    const stored = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (Array.isArray(stored.history)) out.history = stored.history;
    out.best = Math.max(out.best, stored.best || 0);
    if (Array.isArray(stored.others)) out.others = stored.others;
    if (stored.active) out.active = stored.active;
  } catch (e) { /* a broken save just starts fresh */ }
  return out;
}

export function writeSave(data) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
}
