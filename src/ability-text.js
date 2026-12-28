// ===== ABILITY DESCRIPTIONS =====
// The short texts ("chips") that explain a creature's abilities. Shared by the
// game (team lists, info card, creature guide) and Play a friend (order screen).
import {POUNCE_CHANCE, BLIND_MISS_CHANCE, THORNS_ROUNDS, FIRE_CREATURES, BLIZZARD_IMMUNE, HOLDS} from './config.js';
import {percent} from './util.js';

const cooldownLabel = ability => ability.cooldown ? `, ${ability.cooldown} round cooldown` : '';

export function creatureAbilities(c) {
  const chips = [];
  if (c.jollyRide) chips.push(['ab', `Jolly Ride: ${percent(c.jollyRide.chance)} each round from any position to heal other living teammates by ${percent(c.jollyRide.heal)} of their max HP`]);
  if (c.naughtyList) chips.push(['ab', `Naughty List: ${percent(c.naughtyList.chance)} on hit to deal ${c.naughtyList.damage} extra coal damage`]);
  if (c.play) chips.push(['ab', `Play: ${percent(c.play.chance)} to recruit the opponent for this fight${cooldownLabel(c.play)}`]);
  if (c.flight) chips.push(['ab', `Flight: ${percent(c.flight.chance)} to rest for one round and heal 5/7/10 HP${cooldownLabel(c.flight)}`]);
  if (c.eat) chips.push(['ab', `Eat: ${percent(c.eat.chance)} for ×${c.eat.multiplier} damage for ${c.eat.rounds} rounds${cooldownLabel(c.eat)}`]);
  if (c.backFromTheDead) {
    const skill = c.backFromTheDead;
    chips.push(['ab', `Back from the Dead: ${percent(skill.chance)} each round to revive all fallen allies at ${percent(skill.revive)} HP${cooldownLabel(skill)}. Returns once as a ghost with double HP, normal damage and 10% dodge.`]);
  }
  if (c.shadowSlash) chips.push(['ab', `Shadow Slash: ${percent(c.shadowSlash.chance)} to hide, ${percent(c.shadowSlash.dodge)} dodge for ${c.shadowSlash.rounds} rounds${cooldownLabel(c.shadowSlash)}`]);
  if (c.meow) chips.push(['ab', `MEOW: ${percent(c.meow.chance)} to stun for ${c.meow.rounds} rounds${cooldownLabel(c.meow)}`]);
  if (c.tooCute) chips.push(['ab', `Too Cute: ${percent(c.tooCute.chance)} to make an attacker surrender once per wave`]);
  if (c.burn) chips.push(['burn', `Burning: ${c.burn.rounds} rounds, ${percent(c.burn.chance)}`]);
  if (c.freeze) chips.push(['freeze', `Freeze: ${c.freeze.rounds} rounds, ${percent(c.freeze.chance)}${cooldownLabel(c.freeze)}`]);
  if (c.ranged) chips.push(['ab', `Ranged: ${percent(c.ranged)} damage from second place, 50% miss chance`]);
  if (c.thorns) chips.push(['ab', `Thorns: returns ${c.thorns} damage + 1 per level above 3 and halves ability chances for ${THORNS_ROUNDS} rounds`]);
  if (c.raiseDead) chips.push(['ab', `Raise the Dead: revive fallen allies ahead at ${percent(c.raiseDead)} HP once per wave`]);
  if (c.rebirth) chips.push(['ab', `Rebirth: revives once with ${percent(c.rebirth)} HP`]);
  for (const [kind, name] of Object.entries(HOLDS)) {
    if (c[kind]) chips.push(['ab', `${name}: ${percent(c[kind].chance ?? POUNCE_CHANCE)}, 25% damage and stun until escape or elimination${cooldownLabel(c[kind])}`]);
  }
  if (c.fireBall) chips.push(['burn', `Fire Ball: ${percent(c.fireBall.chance)} chance, 5 damage and 3 rounds of Burning. Double fire damage against Yeti and Ice Dragon.`]);
  if (c.flashbang) chips.push(['ab', `Flashbang: ${percent(c.flashbang.chance)}, ${percent(BLIND_MISS_CHANCE)} miss chance for one round`]);
  if (c.slam) chips.push(['ab', `Slam: ${percent(c.slam.chance)}, 150% damage and one round of stun${cooldownLabel(c.slam)}`]);
  if (c.venom) chips.push(['ab', `Venom: ${c.venom.damage} damage per round, 50% attack miss and 25% ability miss for ${c.venom.rounds} rounds`]);
  if (c.blizzard) chips.push(['freeze', `Blizzard: Frostbite and 40% attack miss for ${c.blizzard.rounds} rounds`]);
  if (c.darkMagic) chips.push(['ab', 'Dark Magic: your team waits while an enemy duels its next ally']);
  if (c.infection) chips.push(['ab', 'Infection: your team waits while an infected enemy duels its next ally']);
  if (c.mirror) chips.push(['ab', `Mirror: reflects one incoming attack or ability per round${cooldownLabel(c.mirror)}`]);
  return chips;
}

export function abilityChips(c) {
  const chips = creatureAbilities(c);
  if (FIRE_CREATURES.has(c.name)) chips.push(['burn', 'Immune to Burning']);
  if (BLIZZARD_IMMUNE.has(c.name)) chips.push(['freeze', 'Immune to Blizzard']);
  return chips.map(([style, text]) => `<span class="chip ${style}">${text}</span>`).join('');
}
