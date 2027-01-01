// ===== GAME SETTINGS =====
// The creatures themselves are in src/data/roster.json.

// Rarity wheel odds (percent). Must add up to 100.
export const RARITIES = [
  {n: 'Common',    p: 29,   c: '#b8c0c8'},
  {n: 'Uncommon',  p: 25,   c: '#5fd068'},
  {n: 'Rare',      p: 15,   c: '#3d9bff'},
  {n: 'Epic',      p: 13.5, c: '#b06cff'},
  {n: 'Legendary', p: 10,   c: '#ffa53a'},
  {n: 'Exotic',    p: 5,    c: '#ff66b3'},
  {n: 'Mythic',    p: 1,    c: '#ff4040'},
  {n: 'Eternal',   p: 0.5,  c: '#5ff2f2'},
];

// Unlockable rarities stay off all wheels.
export const ALL_RARITIES = [...RARITIES, {n: 'Code', c: '#5de5c6'}, {n: 'Admin', c: '#ff72cf'}];

// Class wheel odds (percent). Must add up to 100.
export const CLASSES = [
  {n: 'Class 1', v: 1, p: 50, c: '#7dd3fc'},
  {n: 'Class 2', v: 2, p: 30, c: '#fbbf24'},
  {n: 'Class 3', v: 3, p: 10, c: '#f472b6'},
  {v: 4, n: 'Class 4', p: 10, c: '#b88aff'},
];

export const ROUND_MS = 1500; // one battle round every 1.5 seconds

// Abilities
export const RANGED_MISS_CHANCE = 0.5;
export const POUNCE_CHANCE = 0.05;           // used when Pounce, Grab or Strangle has no chance set
export const POUNCE_ESCAPE_CHANCE = 0.4;     // chance to break free from a hold each turn
export const BLIND_MISS_CHANCE = 0.5;
export const VENOM_ATTACK_MISS_CHANCE = 0.5;
export const VENOM_ABILITY_MISS_CHANCE = 0.25;
export const BLIZZARD_MISS_CHANCE = 0.4;
export const GHOST_HP = 2;
export const GHOST_DODGE = 0.1;
export const DODGE_CHANCE = 0.05;            // pet level 5 only
export const FLIGHT_COUNTERS = new Set(['Hawk', 'Eagle', 'Sniper', 'Archer']);
export const FLIGHT_HEAL = [5, 5, 5, 5, 7, 10];
export const THORNS_ROUNDS = 3;
export const DRAGON_EVOLUTIONS = ['Ice Dragon', 'Fire Dragon'];
export const FIRE_BALL_DAMAGE = 5;
export const FIRE_BALL_ROUNDS = 3;
export const ICE_CREATURES = new Set(['Yeti', 'Ice Dragon']);
export const FIRE_CREATURES = new Set(['Phoenix', 'Fire Dragon']);
export const BLIZZARD_IMMUNE = new Set(['Yeti', 'Ice Dragon']);
export const HOLDS = {pounce: 'Pounce', grab: 'Grab', strangle: 'Strangle'};
export const ATTACKS = {slam: 'slams', pounce: 'pounces on', grab: 'grabs', strangle: 'strangles'};
export const EFFECTS = {
  burn: {name: 'Burning', style: 'burn'},
  freeze: {name: 'Frozen', style: 'freeze'},
  stun: {name: 'Stunned', style: 'ab'},
  blind: {name: 'Blinded', style: 'ab'},
  venom: {name: 'Poisoned', style: 'ab'},
  blizzard: {name: 'Frostbite', style: 'freeze'},
  thorned: {name: 'Ability chance halved', style: 'ab'},
};

// You vs Computer mode
export const PERK_SLOTS = [0, 50, 100];
// Keep the first tier's original keys so older saves can still finish a perk.
export const PERKS = {
  offence:    {name: 'Offence I',   cost: 20, waves: 3, attack: 0.05},
  defence:    {name: 'Defence I',   cost: 20, waves: 3, defence: 0.05},
  healing:    {name: 'Healing I',   cost: 20, waves: 3, healing: 1},
  offenceII:  {name: 'Offence II',  cost: 50, waves: 5, attack: 0.10},
  defenceII:  {name: 'Defence II',  cost: 50, waves: 5, defence: 0.10},
  healingII:  {name: 'Healing II',  cost: 50, waves: 5, healing: 5},
  offenceIII: {name: 'Offence III', cost: 75, waves: 10, attack: 0.20},
  defenceIII: {name: 'Defence III', cost: 75, waves: 10, defence: 0.20},
  healingIII: {name: 'Healing III', cost: 75, waves: 10, healing: 10},
};

export const WAVE_SPINS = 3;
export const TEAM_LIMIT = 6;
export const ROBOT_FULL_LEVEL_WAVE = 50;
export const ROBOT_LEVEL_WAVE = 30;
export const ROBOT_LEVEL_CHANCE = 0.35;
export const ROBOT_WAVE_BANDS = [
  {through: 5, from: 'Common', to: 'Rare', slots: 3},
  {through: 10, from: 'Common', to: 'Legendary', slots: 4},
  {through: 20, from: 'Rare', to: 'Exotic', slots: 5},
  {through: Infinity, from: 'Epic', to: 'Eternal', slots: TEAM_LIMIT},
];
export const PET_BOOST = [1, 1.01, 1.05, 1.10, 1.25, 1.50];
export const UPGRADE_COST = [0, 25, 50, 100, 250, 500];
export const MAX_PET_LEVEL = PET_BOOST.length - 1;
export const ABILITY_PET_LEVEL = 2;             // Ranged is available from level 0
export const EVOLVE_PET_LEVEL = 3;              // Dragon evolves
export const THORNS_BASE_LEVEL = 3;             // every pet level above this adds 1 Thorns damage
export const ELIMINATION_COINS = 10;
export const LOSS_COINS = 5;
export const SAVE_KEY = 'creatureBattle.campaign.v1';

// Play a friend (live match, see server/README.md)
export const MATCH_SPINS = 5;        // spins each player gets before every battle
export const MATCH_WINS = 2;         // first to 2 battle wins takes the match (best of 3)
export const MATCH_MAX_BATTLES = 5;  // draws don't count, so stop after 5 battles at most
export const ORDER_SECONDS = 60;     // time to set your order before the battle starts anyway
export const SPIN_SECONDS = 6;       // the wheels turn on screen first, so the order timer starts this much later
export const RECONNECT_SECONDS = 60; // a dropped player keeps their place this long
// The room server's address. Empty means Play a friend isn't switched on yet.
export const FRIEND_SERVER = 'wss://creature-battle-rooms.cbgames.workers.dev';
