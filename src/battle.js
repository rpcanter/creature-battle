// ===== BATTLE RULES =====
// Everything about how a fight works. No screen code here, so the tests in
// tests/battle.test.js can run these rules directly.
//
// A "game" object holds the fight:
//   teams {blue: [], red: []}, round, over, result ('blue' | 'red' | 'draw' | ''),
//   mode ('free' | 'cpu'), uid, hits (ids hit this round),
//   events (what happened this round, for animations),
//   log(html, cls) and onDefeat(team, member) callbacks.

import {
  RANGED_MISS_CHANCE, POUNCE_CHANCE, POUNCE_ESCAPE_CHANCE, BLIND_MISS_CHANCE, VENOM_ATTACK_MISS_CHANCE,
  VENOM_ABILITY_MISS_CHANCE, BLIZZARD_MISS_CHANCE, DODGE_CHANCE, GHOST_DODGE, GHOST_HP, THORNS_ROUNDS,
  ICE_CREATURES, FIRE_BALL_DAMAGE, FIRE_BALL_ROUNDS,
  DRAGON_EVOLUTIONS, FIRE_CREATURES, BLIZZARD_IMMUNE, HOLDS, ATTACKS, EFFECTS,
  PET_BOOST, MAX_PET_LEVEL, ABILITY_PET_LEVEL, EVOLVE_PET_LEVEL, THORNS_BASE_LEVEL,
} from './config.js';
import {PERKS, ROUND_MS} from './config.js';
import {byName} from './roster.js';
import {FLIGHT_COUNTERS, FLIGHT_HEAL} from './config.js';
import {esc, stat} from './util.js';
import {random} from './rng.js';

export const TN = {blue: 'Blue', red: 'Red'};
export const other = t => t === 'blue' ? 'red' : 'blue';
export const alive = (g, t) => g.teams[t].filter(m => m.hp > 0);

export function createGame(mode = 'free') {
  return {
    teams: {blue: [], red: []}, round: 0, over: false, result: '', mode, uid: 0,
    hits: new Set(), events: [], log() {}, onDefeat() {},
  };
}

// Pet levels make a creature stronger. Rounded to 2 decimals, so 1 damage at +1% is 1.01.
export function boosted(value, petLevel) {
  if (!petLevel) return value;
  return Math.round(value * PET_BOOST[petLevel] * 100) / 100;
}

// In Free battle every ability works. In You vs Computer they unlock at ABILITY_PET_LEVEL.
export const abilitiesUnlocked = (g, m) => g.mode === 'free' || m.petLevel >= ABILITY_PET_LEVEL;

export const thornsDamage = m => stat(byName(m.name).thorns + Math.max(0, m.petLevel - THORNS_BASE_LEVEL));

export function battleState(hp) {
  return {hp, ghost: false, ghostUsed: false, flying: false, shadowUntil: 0, eatUntil: 0, surrendered: false, burn: 0, freeze: 0, stun: 0, blind: 0, venom: 0, venomDamage: 0, blizzard: 0, thorned: 0,
    pouncedBy: null, holdKind: 'pounce', duelWith: null, duelCause: '', possessed: false, cooldowns: {}, rebirthUsed: false};
}

export function evolvedName(name, petLevel, forms = DRAGON_EVOLUTIONS) {
  if (name !== 'Dragon' || petLevel < EVOLVE_PET_LEVEL) return name;
  const eligible = forms.filter(form => byName(form) && !['Admin', 'Code'].includes(byName(form).rarity));
  return eligible[Math.floor(random() * eligible.length)] ?? name;
}

export function newMember(g, name, petLevel = 0, forms = DRAGON_EVOLUTIONS) {
  name = evolvedName(name, petLevel, forms);
  const max = boosted(byName(name).hp, petLevel);
  return {id: ++g.uid, name, petLevel, max, bountyPaid: false, ...battleState(max)};
}

// Play changes the battle line only. Keep the original order in the save.
export function restoreLineups(g) {
  const members = [...g.teams.blue, ...g.teams.red];
  if (!members.some(m => m.homeTeam)) return;
  for (const t of ['blue', 'red']) {
    g.teams[t] = members.filter(m => m.homeTeam === t).sort((a, b) => a.homeIndex - b.homeIndex);
  }
  for (const m of members) {
    delete m.homeTeam;
    delete m.homeIndex;
  }
}

// Heals everyone and clears all effects, ready for a new fight
export function resetFight(g) {
  restoreLineups(g);
  g.round = 0; g.over = false; g.result = '';
  for (const t of ['blue', 'red']) for (const m of g.teams[t]) {
    if (m.ghost) m.max = stat(m.max / GHOST_HP);
    Object.assign(m, battleState(m.max));
    if (g.mode === 'free') m.raisedThisWave = m.cuteUsed = false;
  }
}

// Species still determines the sprite, evolution and abilities.
export const petName = (g, m) => g.mode === 'cpu' && m.nickname || m.name;

export function label(g, t, m) {
  const title = petName(g, m);
  const same = g.teams[t].filter(x => petName(g, x) === title);
  const name = m.possessed ? `${m.duelCause === 'infection' ? 'Infected' : 'Dark'} ${title}` : title;
  return same.length > 1 ? `${name} #${same.indexOf(m) + 1}` : name;
}
export const tag = (g, t, m) => `<span class="${t[0]}">${TN[t]} ${esc(label(g, t, m))}</span>`;

function perkBonus(g, statName) {
  if (g.mode !== 'cpu') return 0;
  let sum = 0;
  for (const perk of g.perks ?? []) {
    if (perk.left > 0) sum += PERKS[perk.kind][statName] ?? 0;
  }
  return sum;
}

// Scale current and maximum HP together. Expiry never kills or heals a pet.
export function syncPerks(g, perks) {
  g.perks = perks;
  const health = 1 + perkBonus(g, 'defence');
  for (const pet of g.teams.blue) {
    const max = stat(boosted(byName(pet.name).hp, pet.petLevel) * health * (pet.ghost ? GHOST_HP : 1));
    if (pet.max === max) continue;
    pet.hp = pet.hp > 0 ? Math.max(0.0001, stat(pet.hp / pet.max * max)) : 0;
    pet.max = max;
  }
}

export function attackDamage(g, m, base = boosted(byName(m.name).dmg, m.petLevel)) {
  const bonus = g.teams.blue.includes(m) ? perkBonus(g, 'attack') : 0;
  return stat(base * (1 + bonus));
}

function resisted(g, m, n) {
  const reduction = g.teams.blue.includes(m) ? perkBonus(g, 'defence') : 0;
  return stat(n * (1 - reduction));
}

function damage(g, m, n) {
  m.hp = Math.max(0, stat(m.hp - n));
  g.hits.add(m.id);
}

function rebirth(g, t, m) {
  const fraction = byName(m.name).rebirth;
  if (!abilitiesUnlocked(g, m) || !fraction || m.rebirthUsed) return false;
  m.rebirthUsed = true;
  m.hp = Math.max(1, Math.floor(m.max * fraction));
  g.log(`${tag(g, t, m)} rises from the ashes with ${m.hp}/${m.max} HP!`, 'ef');
  g.events.push({type: 'rebirth', id: m.id});
  return true;
}

function defeat(g, t, m, reason = '') {
  if (!m.surrendered && !m.ghostUsed && abilitiesUnlocked(g, m) && byName(m.name).backFromTheDead) {
    releaseLinks(g, t, m);
    m.max = stat(m.max * GHOST_HP);
    Object.assign(m, battleState(m.max), {
      ghost: true, ghostUsed: true, rebirthUsed: m.rebirthUsed, cooldowns: m.cooldowns,
    });
    g.log(tag(g, t, m) + ' returns as a ghost with ' + m.hp + ' HP!', 'ef');
    g.events.push({type: 'rebirth', id: m.id});
    return;
  }
  if (m.ghost) {
    m.max = stat(m.max / GHOST_HP);
    m.ghost = false;
  }
  g.log(`${tag(g, t, m)} is defeated${reason}!`, 'ko');
  g.events.push({type: 'defeat', id: m.id});
  releaseLinks(g, t, m);
  g.onDefeat(t, m);
}

function releaseLinks(g, t, m) {
  m.pouncedBy = null;
  for (const team of Object.values(g.teams)) {
    for (const creature of team) if (creature.pouncedBy === m.id) creature.pouncedBy = null;
  }
  const partner = g.teams[t].find(creature => creature.id === m.duelWith);
  if (partner) { partner.duelWith = null; partner.duelCause = ''; partner.possessed = false; }
  m.duelWith = null;
  m.duelCause = '';
  m.possessed = false;
}

function recruit(g, t, target) {
  const enemy = other(t);
  for (const side of ['blue', 'red']) g.teams[side].forEach((pet, i) => {
    pet.homeTeam ??= side;
    pet.homeIndex ??= i;
  });
  releaseLinks(g, enemy, target);
  g.teams[enemy].splice(g.teams[enemy].indexOf(target), 1);
  g.teams[t].push(target);
  g.log(tag(g, t, target) + ' became friendly through Play and joined the back of the line!', 'ef');
}

// A caster must have allies ahead of it. Keep their place and any spent
// once-only abilities, but clear harmful effects when they return.
function raiseTheDead(g, t) {
  const team = g.teams[t];
  const index = team.findIndex(m => m.hp > 0);
  if (index < 1) return;
  const caster = team[index];
  const share = byName(caster.name).raiseDead;
  if (!share || caster.raisedThisWave || !abilitiesUnlocked(g, caster)) return;
  caster.raisedThisWave = true;
  for (const pet of team.slice(0, index)) {
    if (pet.surrendered) continue;
    reviveAlly(g, t, caster, pet, share, 'Raise the Dead');
  }
}

function reviveAlly(g, t, caster, pet, share, ability) {
  const hp = Math.max(0.0001, stat(pet.max * share));
  Object.assign(pet, battleState(hp), {rebirthUsed: pet.rebirthUsed, ghostUsed: pet.ghostUsed, cooldowns: pet.cooldowns});
  g.events.push({type: 'rebirth', id: pet.id});
  g.log(tag(g, t, caster) + ' uses ' + ability + ' on ' + tag(g, t, pet) + ' for ' + hp + ' HP.', 'ef');
}

// Team support can trigger from any position without making an attack.
function supportActivates(g, caster, kind, weakened, poisoned, stopped, held) {
  const skill = byName(caster.name)[kind];
  const stillHeld = held.has(caster.id) && caster.pouncedBy !== null;
  if (!skill || !abilitiesUnlocked(g, caster) || stopped.has(caster.id) || stillHeld) return false;
  const chanceScale = weakened.has(caster.id) ? 0.5 : 1;
  return activates(g, caster, skill, kind, chanceScale, poisoned.has(caster.id));
}

function jollyRide(g, t, weakened, poisoned, stopped, held) {
  const team = alive(g, t);
  for (const caster of team) {
    const skill = byName(caster.name).jollyRide;
    if (!skill) continue;
    const injured = team.filter(ally => ally !== caster && ally.hp < ally.max);
    if (!injured.length || !supportActivates(g, caster, 'jollyRide', weakened, poisoned, stopped, held)) continue;
    for (const ally of injured) {
      const healed = stat(Math.min(ally.max - ally.hp, ally.max * skill.heal));
      ally.hp = stat(ally.hp + healed);
      g.log(tag(g, t, caster) + ' uses Jolly Ride to heal ' + tag(g, t, ally) + ' for ' + healed + ' HP.', 'ef');
      g.events.push({type: 'heal', id: ally.id, amount: healed});
    }
  }
}

function backFromTheDead(g, t, weakened, poisoned, stopped, held) {
  const fallen = g.teams[t].filter(pet => pet.hp <= 0 && !pet.surrendered);
  if (!fallen.length) return;
  for (const caster of alive(g, t)) {
    const skill = byName(caster.name).backFromTheDead;
    if (!supportActivates(g, caster, 'backFromTheDead', weakened, poisoned, stopped, held)) continue;
    for (const pet of fallen) reviveAlly(g, t, caster, pet, skill.revive, 'Back from the Dead');
    break; // No more fallen allies, so other casters keep their cooldowns.
  }
}

const fireDamage = (m, amount) => ICE_CREATURES.has(m.name) ? amount * 2 : amount;

function tickDamage(g, t, m, key, amount, description) {
  if (!m[key]) return false;
  m[key]--;
  amount = resisted(g, m, amount);
  damage(g, m, amount);
  g.events.push({type: 'tick', id: m.id, dealt: amount, kind: key === 'burn' || key === 'fireBall' ? 'burn' : key === 'blizzard' ? 'ice' : ''});
  g.log(`${tag(g, t, m)} takes ${amount} ${description} damage (${m.hp}/${m.max} HP).`, 'ef');
  if (m.hp > 0 || rebirth(g, t, m)) return false;
  defeat(g, t, m, ` by ${description}`);
  return true;
}

function activates(g, m, ability, kind, chanceScale, poisoned) {
  const chance = ability?.chance ?? (HOLDS[kind] ? POUNCE_CHANCE : 0);
  if (!ability || g.round < (m.cooldowns[kind] ?? 0) || !(random() < chance * chanceScale)) return false;
  if (poisoned && random() < VENOM_ABILITY_MISS_CHANCE) return false;
  if (ability.cooldown > 0) m.cooldowns[kind] = g.round + ability.cooldown + 1;
  return true;
}

function mirrorAttack(g, target, mirror, poisoned) {
  if (target.flying || !abilitiesUnlocked(g, target) || !mirror || g.round < (target.cooldowns.mirror ?? 0)) return false;
  if (poisoned && random() < VENOM_ABILITY_MISS_CHANCE) return false;
  target.cooldowns.mirror = g.round + (mirror.cooldown ?? 2) + 1;
  return true;
}

function possess(g, t, member, cause) {
  const c = byName(member.name);
  if (c.darkMagic || c.infection || member.duelWith !== null) return;
  const line = g.teams[t];
  const partner = line.slice(line.indexOf(member) + 1).find(m => m.hp > 0 && m.duelWith === null);
  if (!partner) return;
  member.possessed = true;
  member.duelCause = cause;
  member.duelWith = partner.id;
  partner.duelWith = member.id;
  member.cooldowns = {};
  g.log(`${tag(g, t, member)} is ${cause === 'infection' ? 'infected' : 'possessed'} and must duel ${tag(g, t, partner)}!`, 'ef');
}

// Decides if the fight is over. Sets g.over and g.result.
export function checkWinner(g) {
  if (g.over) return true;
  const b = alive(g, 'blue').length, r = alive(g, 'red').length;
  if (b && r) return false;
  g.over = true;
  if (!b && !r) {
    g.result = 'draw';
    g.log('Both teams are defeated. Draw!', 'win');
  } else {
    g.result = b ? 'blue' : 'red';
    g.log(`${TN[g.result]} Team wins in round ${g.round}!`, 'win');
  }
  return true;
}

const ON_HIT_EFFECTS = {fireBall: 'fireBall', burn: 'burn', freeze: 'freeze', flashbang: 'blind', venom: 'venom', blizzard: 'blizzard', darkMagic: 'darkMagic', infection: 'infection'};

// Plays one round:
// 1. Burning, Venom and Frostbite deal damage, frozen and stunned creatures lose their turn
// 2. Queue leaders attack, taking turns between teams
//    (Blue goes first on odd rounds, Red on even rounds)
// 3. Effects from this round's attacks land, and start working next round
export function nextRound(g) {
  if (g.over || !g.teams.blue.length || !g.teams.red.length) return;
  resolveRound(g);
  if (g.mode === 'cpu' && g.perks?.length) {
    // Count combat time, so pauses and time spent in the shop never heal.
    const healing = perkBonus(g, 'healing') * ROUND_MS / 1000;
    if (healing) for (const pet of alive(g, 'blue')) {
      const restored = stat(Math.min(healing, pet.max - pet.hp));
      if (restored <= 0) continue;
      pet.hp = stat(pet.hp + restored);
      g.log(tag(g, 'blue', pet) + ' recovers ' + restored + ' HP from Healing.', 'ef');
    }
    // Only clearing a wave spends a perk charge. Retries stay on the same wave.
    if (g.result !== 'blue') return;
    for (const perk of g.perks) {
      if (--perk.left === 0) g.log(PERKS[perk.kind].name + ' expired.', 'ef');
    }
    // Keep the save's array reference, so expired perks free their slots.
    const active = g.perks.filter(p => p.left > 0);
    g.perks.splice(0, g.perks.length, ...active);
    syncPerks(g, g.perks);
  }
}

function resolveRound(g) {
  g.round++;
  g.events = [];
  g.log('Round ' + g.round, 'rh');

  // 1. Status effects tick before anyone acts
  const stopped = new Set(), blinded = new Set(), weakened = new Set(), poisoned = new Set(), frostbitten = new Set();
  // Held at the start of the round. Holds that land this round only start next round.
  const held = new Set([...g.teams.blue, ...g.teams.red].filter(m => m.pouncedBy !== null).map(m => m.id));
  for (const t of ['blue', 'red']) {
    for (const m of alive(g, t)) {
      m.flying = false;
      if (FIRE_CREATURES.has(m.name)) m.burn = 0;
      if (BLIZZARD_IMMUNE.has(m.name)) m.blizzard = 0;
      if (tickDamage(g, t, m, 'burn', fireDamage(m, 1), 'Burning')) continue;
      if (m.venom > 0) poisoned.add(m.id);
      if (tickDamage(g, t, m, 'venom', m.venomDamage, 'Venom')) continue;
      if (m.blizzard > 0) frostbitten.add(m.id);
      if (tickDamage(g, t, m, 'blizzard', FIRE_CREATURES.has(m.name) ? 3 : 1, 'Frostbite')) continue;
      if (m.freeze > 0) {
        stopped.add(m.id);
        m.freeze--;
        g.log(`${tag(g, t, m)} is frozen and can't act (${m.freeze} frozen round${m.freeze === 1 ? '' : 's'} left)`, 'fr');
      }
      if (m.stun > 0) {
        stopped.add(m.id);
        m.stun--;
        g.log(`${tag(g, t, m)} is stunned and can't act.`, 'ef');
      }
      if (m.blind > 0) { blinded.add(m.id); m.blind--; }
      if (m.thorned > 0) { weakened.add(m.id); m.thorned--; }
    }
  }
  if (checkWinner(g)) return;

  // Decide Flight before either side attacks so it also works when Red goes first.
  for (const t of ['blue', 'red']) {
    const pet = alive(g, t)[0], enemy = alive(g, other(t))[0];
    const flight = byName(pet.name).flight;
    if (!flight || !abilitiesUnlocked(g, pet) || pet.hp >= pet.max || pet.duelWith !== null ||
        pet.pouncedBy !== null || stopped.has(pet.id) || FLIGHT_COUNTERS.has(enemy.name)) continue;
    if (!activates(g, pet, flight, 'flight', weakened.has(pet.id) ? 0.5 : 1, poisoned.has(pet.id))) continue;
    pet.flying = true;
    stopped.add(pet.id);
    const heal = stat(Math.min(pet.max - pet.hp, FLIGHT_HEAL[pet.petLevel]));
    pet.hp = stat(pet.hp + heal);
    g.log(tag(g, t, pet) + ' rests on a branch with Flight and heals ' + heal + ' HP.', 'ef');
  }

  // 2. Attacks, taking turns between teams
  const first = g.round % 2 ? 'blue' : 'red', second = other(first);
  const order = [], shooters = [], duelists = [];
  // Pick once so a replacement waits until the next round after a knockout.
  for (const t of [first, second]) {
    const front = alive(g, t)[0];
    const partner = alive(g, t).find(m => m.id === front.duelWith);
    if (partner) {
      duelists.push([t, front, true], [t, partner, true]);
      continue;
    }
    order.push([t, front]);
    const shooter = alive(g, t)[1];
    if (shooter && byName(shooter.name).ranged) {
      shooters.push([t, shooter, false, byName(shooter.name).ranged]);
    }
  }
  // A duel takes the entire attack phase, even if the first hit ends it.
  const attacks = duelists.length ? duelists : order.concat(shooters);
  // Hide before either side attacks so turn order doesn't change the protection.
  for (const [t, pet, , ranged] of attacks) {
    const slash = byName(pet.name).shadowSlash;
    if (!slash || ranged || !abilitiesUnlocked(g, pet) || pet.shadowUntil >= g.round ||
        stopped.has(pet.id) || pet.pouncedBy !== null) continue;
    if (!activates(g, pet, slash, 'shadowSlash', weakened.has(pet.id) ? 0.5 : 1, poisoned.has(pet.id))) continue;
    pet.shadowUntil = g.round + slash.rounds - 1;
    g.log(tag(g, t, pet) + ' hides with Shadow Slash!', 'ef');
  }
  const pending = new Map();
  function applyNextRound(kind, t, member, rounds = 1, detail = {}) {
    const key = `${kind}:${member.id}`;
    const previous = pending.get(key);
    pending.set(key, {
      kind, t, member, rounds: Math.max(previous?.rounds ?? 0, rounds),
      holds: detail.source ? [...(previous?.holds ?? []), detail] : [],
      amount: Math.max(previous?.amount ?? 0, detail.amount ?? 0),
    });
  }
  for (const [t, m, duelOnly, ranged] of attacks) {
    if (ranged && alive(g, t)[1] !== m) continue;
    if (m.hp <= 0 || (duelOnly && m.duelWith === null)) continue;
    if (!g.teams[t].includes(m)) continue; // Play moved this pet during the round.
    if (m.pouncedBy !== null) {
      const hold = HOLDS[m.holdKind];
      if (random() >= POUNCE_ESCAPE_CHANCE) {
        g.log(`${tag(g, t, m)} is still held by ${hold} and can't act.`, 'ef');
        continue;
      }
      m.pouncedBy = null;
      held.delete(m.id);
      g.log(`${tag(g, t, m)} breaks free from ${hold}!`, 'ef');
    }
    if (stopped.has(m.id)) continue;
    const rival = g.teams[t].find(creature => creature.id === m.duelWith && creature.hp > 0);
    const et = rival ? t : other(t), target = rival ?? alive(g, et)[0];
    if (!target) break;
    if (ranged && random() < RANGED_MISS_CHANCE) {
      g.log(tag(g, t, m) + ' misses its Ranged attack.', 'ef');
      g.events.push({type: 'attack', t, id: m.id, target: target.id, dealt: 0, miss: true});
      continue;
    }
    if (ranged) g.log(tag(g, t, m) + ' uses Ranged from second place.', 'ef');
    if (blinded.has(m.id) && random() < BLIND_MISS_CHANCE) {
      g.log(`${tag(g, t, m)} is blinded and misses.`, 'ef');
      g.events.push({type: 'attack', t, id: m.id, target: target.id, dealt: 0, miss: true});
      continue;
    }
    if (frostbitten.has(m.id) && random() < BLIZZARD_MISS_CHANCE) {
      g.log(`${tag(g, t, m)} has Frostbite and misses.`, 'fr');
      g.events.push({type: 'attack', t, id: m.id, target: target.id, dealt: 0, miss: true});
      continue;
    }
    const c = byName(m.name), defender = byName(target.name);
    if (target.shadowUntil >= g.round && defender.shadowSlash && random() < defender.shadowSlash.dodge) {
      g.log(tag(g, et, target) + ' dodges with Shadow Slash!', 'ef');
      g.events.push({type: 'attack', t, id: m.id, target: target.id, dealt: 0, miss: true});
      continue;
    }
    const skills = abilitiesUnlocked(g, m) && !target.flying ? c : {};
    if (!rival && !target.flying && !target.cuteUsed && abilitiesUnlocked(g, target) &&
        activates(g, target, defender.tooCute, 'tooCute', weakened.has(target.id) ? 0.5 : 1, poisoned.has(target.id))) {
      target.cuteUsed = true;
      m.surrendered = true;
      m.hp = 0;
      g.log(tag(g, t, m) + ' surrenders to ' + tag(g, et, target) + ' (Too Cute).', 'ef');
      defeat(g, t, m, ' by surrender');
      if (checkWinner(g)) return;
      continue;
    }
    const chanceScale = weakened.has(m.id) ? 0.5 : 1;
    const cast = kind => activates(g, m, skills[kind], kind, chanceScale, poisoned.has(m.id));
    if (!rival && (!target.homeTeam || target.homeTeam === et) && cast('play')) {
      recruit(g, t, target);
      if (checkWinner(g)) return;
      continue;
    }
    if (!(m.eatUntil >= g.round) && cast('eat')) {
      m.eatUntil = g.round + c.eat.rounds - 1;
      g.log(tag(g, t, m) + ' uses Eat for ×' + c.eat.multiplier + ' damage for ' + c.eat.rounds + ' rounds.', 'ef');
    }
    const special = ['slam', ...Object.keys(HOLDS)].find(cast);
    const poisonedMiss = !special && poisoned.has(m.id) && random() < VENOM_ATTACK_MISS_CHANCE;
    const dodge = target.ghost ? GHOST_DODGE : target.petLevel === MAX_PET_LEVEL ? DODGE_CHANCE : 0;
    const dodged = !special && !poisonedMiss && dodge > 0 && random() < dodge;
    const landed = !poisonedMiss && !dodged;
    const meal = m.eatUntil >= g.round && skills.eat ? skills.eat.multiplier : 1;
    const dealt = landed ? stat(boosted(c.dmg, m.petLevel) * meal * (ranged ?? 1) * (special === 'slam' ? 1.5 : special ? 0.25 : 1)) : 0;
    const effects = [];
    if (special) effects.push({kind: special === 'slam' ? 'stun' : 'hold', holdKind: special});
    if (landed && cast('naughtyList')) effects.push({kind: 'coal', amount: skills.naughtyList.damage});
    if (landed && cast('meow')) {
      effects.push({kind: 'stun', rounds: skills.meow.rounds});
      g.log(tag(g, t, m) + ' uses MEOW!', 'ef');
    }
    // effects only land when the attack lands (not on a dodge or a poisoned miss)
    if (landed) for (const [ability, kind] of Object.entries(ON_HIT_EFFECTS)) {
      if (cast(ability)) effects.push({kind, rounds: skills[ability].rounds, amount: skills[ability].damage});
    }
    const reflected = (dealt > 0 || effects.length > 0) && mirrorAttack(g, target, defender.mirror, poisoned.has(target.id));
    const actual = resisted(g, reflected ? m : target, attackDamage(g, m, dealt));
    if (dodged) g.log(`${tag(g, et, target)} dodges ${tag(g, t, m)}'s basic attack!`, 'ef');
    else if (poisonedMiss) g.log(`${tag(g, t, m)} is poisoned and misses its basic attack.`, 'ef');
    g.events.push({type: 'attack', t, id: m.id, target: reflected ? m.id : target.id, dealt: actual, special: special || '', miss: !landed});
    if (reflected) {
      damage(g, m, actual);
      g.log(`${tag(g, et, target)} reflects ${tag(g, t, m)}'s ${dealt > 0 ? `attack for ${actual} damage` : 'ability'}!`, 'ef');
      if (m.hp <= 0 && !rebirth(g, t, m)) defeat(g, t, m, ' by Mirror');
    } else if (landed) {
      damage(g, target, actual);
      g.log(`${tag(g, t, m)} ${ATTACKS[special] ?? 'hits'} ${tag(g, et, target)} for ${actual} (${target.hp}/${target.max} HP)`, special ? 'sp' : undefined);
      if (target.hp <= 0 && !rebirth(g, et, target)) defeat(g, et, target);
    }
    for (const [index, effect] of effects.entries()) {
      const redirected = reflected && index === 0;
      const receiver = redirected ? m : target, receiverTeam = redirected ? t : et;
      if (effect.kind === 'coal') {
        if (receiver.hp <= 0) continue;
        const amount = resisted(g, receiver, effect.amount);
        damage(g, receiver, amount);
        g.log(tag(g, receiverTeam, receiver) + ' gets coal from Naughty List for ' + amount + ' damage.', 'ef');
        g.events.push({type: 'tick', kind: 'coal', id: receiver.id, dealt: amount});
        if (receiver.hp <= 0 && !rebirth(g, receiverTeam, receiver)) defeat(g, receiverTeam, receiver, ' by coal');
      } else if (effect.kind === 'fireBall') {
        if (receiver.hp <= 0) continue;
        const amount = fireDamage(receiver, FIRE_BALL_DAMAGE);
        // Resolve one immediate fire tick separately from the lasting burn.
        receiver.fireBall = 1;
        tickDamage(g, receiverTeam, receiver, 'fireBall', amount, 'Fire Ball');
        if (receiver.hp > 0 && !FIRE_CREATURES.has(receiver.name)) {
          applyNextRound('burn', receiverTeam, receiver, FIRE_BALL_ROUNDS);
        }
      } else if (effect.kind === 'blizzard') {
        const group = rival ? [receiver] : alive(g, receiverTeam);
        for (const creature of group) {
          if (!BLIZZARD_IMMUNE.has(creature.name)) applyNextRound('blizzard', receiverTeam, creature, effect.rounds);
        }
      } else if (receiver.hp > 0 && !(effect.kind === 'burn' && FIRE_CREATURES.has(receiver.name))) {
        applyNextRound(effect.kind, receiverTeam, receiver, effect.rounds, {
          source: effect.kind === 'hold' ? (redirected ? target : m) : null,
          holdKind: effect.holdKind, amount: effect.amount,
        });
      }
    }
    if (!target.flying && !reflected && abilitiesUnlocked(g, target) && defender.thorns && dealt > 0) {
      const returned = resisted(g, m, thornsDamage(target));
      damage(g, m, returned);
      g.log(`${tag(g, et, target)}'s thorns deal ${returned} damage to ${tag(g, t, m)} (${m.hp}/${m.max} HP).`, 'ef');
      if (m.hp <= 0 && !rebirth(g, t, m)) defeat(g, t, m, ' by Thorns');
      else applyNextRound('thorned', t, m, THORNS_ROUNDS);
    }
    if (checkWinner(g)) return;
  }

  // 3. New effects land after the attacks and start next round.
  // Burning and Freeze don't stack: landing again resets the rounds left.
  for (const {kind, t, member, rounds, holds, amount} of pending.values()) {
    if (member.hp <= 0 || member.flying || !g.teams[t].includes(member)) continue;
    if (kind === 'hold') {
      const hold = holds.find(({source}) => source.hp > 0);
      if (!hold) continue;
      member.pouncedBy = hold.source.id;
      member.holdKind = hold.holdKind;
      g.log(`${tag(g, t, member)} must break free from ${HOLDS[member.holdKind]} starting next round.`, 'ef');
    } else if (kind === 'darkMagic' || kind === 'infection') {
      possess(g, t, member, kind);
    } else {
      if (kind === 'venom') member.venomDamage = Math.max(member.venom > 0 ? member.venomDamage : 0, amount);
      member[kind] = Math.max(member[kind], rounds);
      const duration = `${member[kind]} round${member[kind] === 1 ? '' : 's'}`;
      g.log(`${tag(g, t, member)}: ${EFFECTS[kind].name} for ${duration}, starting next round.`, kind === 'freeze' ? 'fr' : 'ef');
      g.events.push({type: 'effect', id: member.id, kind});
    }
  }
  for (const t of ['blue', 'red']) {
    jollyRide(g, t, weakened, poisoned, stopped, held);
    raiseTheDead(g, t);
    backFromTheDead(g, t, weakened, poisoned, stopped, held);
  }
}
