// ===== ROSTER EDITOR =====
// Edits src/data/roster.json in a table. It talks to the dev server (tools/roster-plugin.js),
// so it only works while `npm run dev` runs, and it is not part of the published game.
import {ALL_RARITIES as RARITIES, CLASSES, POUNCE_CHANCE} from './config.js';
import {checkRoster} from './check-roster.js';
import {setupCodeEditor} from './code-editor.js';
import {spriteUrl} from './sprites.js';

const byId = id => document.getElementById(id);
const form = byId('form');
const fields = byId('fields');
const toPercent = fraction => Number((Number(fraction) * 100).toPrecision(12));
const toFraction = percent => Number((percent / 100).toPrecision(12));
const BASE_KEYS = ['name', 'rarity', 'hp', 'dmg', 'cls'];
const abilities = [
  ['', 'None'], ['jollyRide', 'Jolly Ride'], ['naughtyList', 'Naughty List'], ['play', 'Play'], ['flight', 'Flight'], ['eat', 'Eat'], ['meow', 'MEOW'], ['tooCute', 'Too Cute'],
  ['burn', 'Burning'], ['freeze', 'Freeze'], ['thorns', 'Thorns'], ['rebirth', 'Rebirth'], ['raiseDead', 'Raise the Dead'], ['backFromTheDead', 'Back from the Dead'], ['ranged', 'Ranged'],
  ['pounce', 'Pounce'], ['grab', 'Grab'], ['strangle', 'Strangle'], ['flashbang', 'Flashbang'],
  ['slam', 'Slam'], ['venom', 'Venom'], ['blizzard', 'Blizzard'], ['darkMagic', 'Dark Magic'], ['infection', 'Infection'], ['shadowSlash', 'Shadow Slash'], ['mirror', 'Mirror'], ['fireBall', 'Fire Ball'],
];
const defaultChance = {fireBall: 25, flashbang: 10, slam: 5, darkMagic: 10, infection: 10, pounce: POUNCE_CHANCE * 100, grab: POUNCE_CHANCE * 100, strangle: POUNCE_CHANCE * 100};
let session; // {text}: the roster as it was last loaded or saved
let controls = [];
let busy = false;

const NEW_CREATURE = {name: '', rarity: 'Common', cls: null, hp: 10, dmg: 1, abilities: []};

// ----- roster.json <-> table -----
// In roster.json an ability looks like  "burn": {"rounds": 3, "chance": 1}
// In the table it is  {type: 'burn', rounds: 3, percent: 100}
function readAbility(type, value) {
  if (typeof value === 'number') {
    return (type === 'ranged' || type === 'rebirth' || type === 'raiseDead') ? {type, percent: toPercent(value)} : {type, amount: value}; // thorns
  }
  const data = {type};
  if (value.rounds !== undefined) data.rounds = value.rounds;
  if (value.chance !== undefined) data.percent = toPercent(value.chance);
  if (value.heal !== undefined) data.heal = toPercent(value.heal);
  if (value.revive !== undefined) data.revive = toPercent(value.revive);
  if (value.dodge !== undefined) data.dodge = toPercent(value.dodge);
  if (value.multiplier !== undefined) data.multiplier = value.multiplier;
  if (value.damage !== undefined) data.amount = value.damage;
  if (value.cooldown !== undefined) data.cooldown = value.cooldown;
  return data;
}
function writeAbility(data) {
  switch (data.type) {
    case 'thorns': return data.amount;
    case 'ranged': case 'raiseDead': case 'rebirth': return toFraction(data.percent);
  }
  const out = {};
  if (data.rounds !== undefined) out.rounds = data.rounds;
  if (data.percent !== undefined) out.chance = toFraction(data.percent);
  if (data.heal !== undefined) out.heal = toFraction(data.heal);
  if (data.revive !== undefined) out.revive = toFraction(data.revive);
  if (data.dodge !== undefined) out.dodge = toFraction(data.dodge);
  if (data.multiplier !== undefined) out.multiplier = data.multiplier;
  if (data.amount !== undefined) out.damage = data.amount;
  // A cooldown of 0 is left out (that's the default), except for Mirror,
  // whose default is 2: there, 0 has to be written down to mean "every round".
  if (data.cooldown !== undefined && (data.cooldown > 0 || data.type === 'mirror')) out.cooldown = data.cooldown;
  return out;
}
function fromJson(list) {
  const {good, problems} = checkRoster(list);
  if (problems.length) throw new Error(problems[0]);
  return good.map(c => {
    const extra = Object.keys(c).filter(k => !BASE_KEYS.includes(k));
    if (extra.length > 2) throw new Error(`${c.name} has more than 2 abilities, which this editor can't show.`);
    const unknown = extra.find(k => !abilities.some(([type]) => type === k));
    if (unknown) throw new Error(`${c.name} has an ability this editor doesn't know: ${unknown}.`);
    return {name: c.name, rarity: c.rarity, cls: c.cls, hp: c.hp, dmg: c.dmg, abilities: extra.map(k => readAbility(k, c[k]))};
  });
}
// One creature per line, so changes are easy to see on GitHub
function toJsonText(values) {
  const lines = values.map(v => {
    const out = {name: v.name, rarity: v.rarity, hp: v.hp, dmg: v.dmg, cls: v.cls};
    for (const ability of v.abilities) out[ability.type] = writeAbility(ability);
    return '  ' + JSON.stringify(out).replace(/,"/g, ', "').replace(/":/g, '": ');
  });
  return '[\n' + lines.join(',\n') + '\n]\n';
}

// ----- table -----
function say(message, error = false) {
  const status = byId('status');
  status.textContent = message;
  status.dataset.error = error;
}
function selectField(label, options, current) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', label);
  for (const [value, text] of options) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    select.append(option);
  }
  select.value = current;
  return select;
}
function numberField(label, value, min, max, step = 'any') {
  const input = document.createElement('input');
  input.type = 'number';
  input.required = true;
  input.setAttribute('aria-label', label);
  input.min = min;
  if (max !== undefined) input.max = max;
  input.step = step;
  input.value = value;
  return input;
}
function showSettings(slot, data = {}) {
  slot.settings.replaceChildren();
  slot.parameters = {};
  function add(key, title, value, min, max, step) {
    const label = document.createElement('label');
    const input = numberField(`${slot.label} ${title}`, data[key] ?? value, min, max, step);
    slot.parameters[key] = input;
    label.append(title, input);
    slot.settings.append(label);
  }
  const type = slot.type.value;
  switch (type) {
    case 'burn': case 'freeze': case 'blizzard':
      add('rounds', 'Rounds', type === 'blizzard' ? 3 : 2, 1, undefined, '1');
      add('percent', 'Chance %', type === 'blizzard' ? 10 : 25, 0, 100);
      if (type === 'freeze') add('cooldown', 'Cooldown rounds', 0, 0, undefined, '1');
      break;
    case 'jollyRide':
      add('percent', 'Chance %', 100, 0, 100);
      add('heal', 'Team healing %', 10, Number.MIN_VALUE, 100);
      break;
    case 'naughtyList':
      add('percent', 'Chance %', 100, 0, 100);
      add('amount', 'Coal damage', 5, Number.MIN_VALUE);
      break;
    case 'thorns':
      add('amount', 'Base damage (+1 per level above 3)', 1, Number.MIN_VALUE);
      break;
    case 'ranged':
      add('percent', 'Second position damage %', 25, Number.MIN_VALUE, 100);
      break;
    case 'raiseDead':
      add('percent', 'Revive HP %', 20, Number.MIN_VALUE, 100);
      break;
    case 'rebirth':
      add('percent', 'Revive HP %', 25, Number.MIN_VALUE, 100);
      break;
    case 'pounce': case 'grab': case 'strangle': case 'slam':
      add('percent', 'Chance %', defaultChance[type], 0, 100);
      add('cooldown', 'Cooldown rounds', 0, 0, undefined, '1');
      break;
    case 'fireBall': case 'flashbang': case 'darkMagic': case 'infection':
      add('percent', 'Chance %', defaultChance[type], 0, 100);
      break;
    case 'venom':
      add('rounds', 'Rounds', 3, 1, undefined, '1');
      add('percent', 'Chance %', 20, 0, 100);
      add('amount', 'Damage per round', 3, 0);
      break;
    case 'play': case 'flight': case 'eat': case 'meow': case 'tooCute':
      add('percent', 'Chance %', {play: 10, flight: 25, eat: 20, meow: 15, tooCute: 10}[type], 0, 100);
      if (type === 'eat' || type === 'meow') add('rounds', type === 'eat' ? 'Boost rounds' : 'Stun rounds', 2, 1, undefined, '1');
      if (type === 'eat') add('multiplier', 'Damage multiplier', 3, 1);
      if (type !== 'tooCute') add('cooldown', 'Cooldown rounds', 3, 0, undefined, '1');
      break;
    case 'backFromTheDead':
      add('percent', 'Activation %', 20, 0, 100);
      add('revive', 'Revive HP %', 50, Number.MIN_VALUE, 100);
      add('cooldown', 'Cooldown rounds', 5, 0, undefined, '1');
      break;
    case 'shadowSlash':
      add('percent', 'Activation %', 20, 0, 100);
      add('dodge', 'Dodge %', 100, 0, 100);
      add('rounds', 'Hidden rounds', 2, 1, undefined, '1');
      add('cooldown', 'Cooldown rounds', 3, 0, undefined, '1');
      break;
    case 'mirror':
      add('cooldown', 'Cooldown rounds', 2, 0, undefined, '1');
      break;
    default:
      slot.settings.textContent = '—';
  }
}
function abilitySlot(name, index, original = {type: ''}) {
  const label = `${name} ability ${index + 1}`;
  const wrapper = document.createElement('div');
  wrapper.className = 'ability-slot';
  const settings = document.createElement('div');
  settings.className = 'settings';
  const type = selectField(label, abilities, original.type);
  const slot = {label, wrapper, settings, type};
  wrapper.append(type, settings);
  showSettings(slot, original);
  type.addEventListener('change', () => showSettings(slot, type.value === original.type ? original : {}));
  return slot;
}
function deleteButton(row) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'delete';
  button.textContent = '✕';
  button.title = 'Delete this creature';
  button.setAttribute('aria-label', 'Delete creature');
  button.addEventListener('click', () => {
    const name = row.name() || 'this new creature';
    if (!window.confirm(`Delete ${name}? It disappears from the game when you save.`)) return;
    row.tr.remove();
    controls = controls.filter(r => r !== row);
    syncButtons();
  });
  return button;
}
// Existing creatures keep their name (sprites and the rules use it); new ones get a name box.
function addRow(c, isNew = false) {
  const tr = document.createElement('tr');
  const picture = document.createElement('img');
  picture.className = 'sprite';
  picture.alt = '';
  const heading = document.createElement('th');
  heading.scope = 'row';
  let nameInput;
  if (isNew) {
    nameInput = document.createElement('input');
    nameInput.required = true;
    nameInput.placeholder = 'Name';
    nameInput.setAttribute('aria-label', 'New creature name');
    nameInput.addEventListener('input', () => { picture.src = spriteUrl(nameInput.value.trim()); });
    heading.append(nameInput);
  } else {
    heading.textContent = c.name;
  }
  const label = c.name || 'New creature';
  picture.src = spriteUrl(c.name);
  const abilityCell = document.createElement('div');
  abilityCell.className = 'ability-slots';
  const slots = [0, 1].map(index => abilitySlot(label, index, c.abilities[index]));
  abilityCell.append(...slots.map(slot => slot.wrapper));
  const row = {
    tr, slots, nameInput,
    name: () => (nameInput ? nameInput.value.trim() : c.name),
    rarity: selectField(`${label} rarity`, RARITIES.map(r => [r.n, r.n]), c.rarity),
    cls: selectField(`${label} class`, [...CLASSES.map(k => [String(k.v), k.n]), ['null', 'Unassigned']], String(c.cls)),
    hp: numberField(`${label} HP`, c.hp, Number.MIN_VALUE),
    dmg: numberField(`${label} damage`, c.dmg, 0),
  };
  tr.insertCell().append(picture);
  tr.append(heading);
  for (const control of [row.rarity, row.cls, row.hp, row.dmg, abilityCell]) tr.insertCell().append(control);
  tr.insertCell().append(deleteButton(row));
  byId('rows').append(tr);
  controls.push(row);
  return row;
}
function currentValues() {
  return controls.map(row => ({
    name: row.name(),
    rarity: row.rarity.value,
    cls: row.cls.value === 'null' ? null : Number(row.cls.value),
    hp: row.hp.valueAsNumber,
    dmg: row.dmg.valueAsNumber,
    abilities: row.slots.filter(slot => slot.type.value).map(slot => {
      const data = {type: slot.type.value};
      for (const [key, input] of Object.entries(slot.parameters)) data[key] = input.valueAsNumber;
      return data;
    }),
  }));
}
function validateForm() {
  const names = controls.map(row => row.name().toLowerCase());
  for (const row of controls) {
    if (!row.nameInput) continue;
    const name = row.name().toLowerCase();
    row.nameInput.setCustomValidity(name && names.indexOf(name) !== names.lastIndexOf(name) ? 'Another creature already has this name.' : '');
  }
  for (const {slots: [first, second]} of controls) {
    const duplicate = first.type.value && first.type.value === second.type.value;
    second.type.setCustomValidity(duplicate ? 'Choose a different second ability.' : '');
  }
  return form.reportValidity();
}
const changed = () => Boolean(session) && toJsonText(currentValues()) !== session.text;
function syncButtons() {
  const dirty = changed();
  byId('save').disabled = busy || !dirty;
  byId('add').disabled = busy || !session;
  byId('caption').textContent = `${controls.length} creatures · src/data/roster.json${dirty ? ' · unsaved changes' : ''}`;
  fields.disabled = busy;
  return dirty;
}
function load(list) {
  const creatures = fromJson(list);
  byId('rows').replaceChildren();
  controls = [];
  for (const c of creatures) addRow(c);
  session = {text: toJsonText(currentValues())};
  form.hidden = false;
  syncButtons();
}

// ----- talking to the dev server -----
async function loadFromServer() {
  try {
    let text;
    try {
      // Without the dev server (or with an old one) there is no /__roster: show how to start it.
      const response = await fetch('/__roster');
      text = (await response.json()).text;
      if (typeof text !== 'string') throw new Error();
    } catch {
      throw new Error();
    }
    load(JSON.parse(text));
    setupCodeEditor(JSON.parse(text));
    say('Change anything in the table, then click Save. The game reloads by itself.');
  } catch (error) {
    say(error.message
      ? `roster.json has a problem: ${error.message}`
      : 'The roster editor only works while the game runs on your computer. In the project folder, run npm run dev, then open http://localhost:5173/roster-editor.html', true);
  }
}
byId('save').addEventListener('click', async () => {
  if (!validateForm()) return;
  const updated = toJsonText(currentValues());
  const {problems} = checkRoster(JSON.parse(updated));
  if (problems.length) { say(problems[0].replace(/ It has been left out.*/, ''), true); return; }
  busy = true; syncButtons();
  try {
    const response = await fetch('/__roster', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: updated});
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.problems?.join(' ') || `the dev server answered ${response.status}`);
    session.text = updated;
    setupCodeEditor(JSON.parse(updated));
    for (const row of controls) if (row.nameInput) row.nameInput.readOnly = true;
    say(`Saved roster.json at ${new Date().toLocaleTimeString()}. The game has reloaded with your changes.`);
  } catch (error) {
    say(`Not saved: ${error.message === 'Failed to fetch' ? 'the dev server is not running (run npm run dev).' : error.message}`, true);
  } finally {
    busy = false; syncButtons();
  }
});
byId('add').addEventListener('click', () => {
  const row = addRow(NEW_CREATURE, true);
  row.tr.scrollIntoView({block: 'center'});
  row.nameInput.focus();
  syncButtons();
  say('New creature added at the bottom. Its class starts as Unassigned, and it shows a question mark until someone draws its sprite in src/sprites.js.');
});
form.addEventListener('input', syncButtons);
form.addEventListener('change', syncButtons);
form.addEventListener('submit', event => event.preventDefault());
window.addEventListener('beforeunload', event => {
  if (busy || !syncButtons()) return;
  event.preventDefault();
  event.returnValue = true;
});

loadFromServer();
