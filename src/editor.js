// ===== ROSTER EDITOR =====
// Edits src/data/roster.json in a table. Opens with the creatures built into this
// version of the game; open your own roster.json to save changes back to it.
import builtIn from './data/roster.json';
import {RARITIES, CLASSES, POUNCE_CHANCE} from './config.js';
import {checkRoster} from './roster.js';

const byId = id => document.getElementById(id);
const form = byId('form');
const fields = byId('fields');
const fileInput = byId('file');
const toPercent = fraction => Number((Number(fraction) * 100).toPrecision(12));
const toFraction = percent => Number((percent / 100).toPrecision(12));
const BASE_KEYS = ['name', 'rarity', 'hp', 'dmg', 'cls'];
const abilities = [
  ['', 'None'], ['burn', 'Burning'], ['freeze', 'Freeze'], ['thorns', 'Thorns'], ['rebirth', 'Rebirth'],
  ['pounce', 'Pounce'], ['grab', 'Grab'], ['strangle', 'Strangle'], ['flashbang', 'Flashbang'],
  ['slam', 'Slam'], ['venom', 'Venom'], ['blizzard', 'Blizzard'], ['darkMagic', 'Dark Magic'], ['mirror', 'Mirror'],
];
const defaultChance = {flashbang: 10, slam: 5, darkMagic: 10, pounce: POUNCE_CHANCE * 100, grab: POUNCE_CHANCE * 100, strangle: POUNCE_CHANCE * 100};
let session; // {creatures, filename, handle, text}
let controls = [];
let busy = false;
let useFileInput = typeof window.showOpenFilePicker !== 'function';

// ----- roster.json <-> table -----
// In roster.json an ability looks like  "burn": {"rounds": 3, "chance": 1}
// In the table it is  {type: 'burn', rounds: 3, percent: 100}
function readAbility(type, value) {
  if (typeof value === 'number') {
    return type === 'rebirth' ? {type, percent: toPercent(value)} : {type, amount: value}; // thorns
  }
  const data = {type};
  if (value.rounds !== undefined) data.rounds = value.rounds;
  if (value.chance !== undefined) data.percent = toPercent(value.chance);
  if (value.damage !== undefined) data.amount = value.damage;
  if (value.cooldown !== undefined) data.cooldown = value.cooldown;
  return data;
}
function writeAbility(data) {
  switch (data.type) {
    case 'thorns': return data.amount;
    case 'rebirth': return toFraction(data.percent);
  }
  const out = {};
  if (data.rounds !== undefined) out.rounds = data.rounds;
  if (data.percent !== undefined) out.chance = toFraction(data.percent);
  if (data.amount !== undefined) out.damage = data.amount;
  // A cooldown of 0 is left out (that's the default), except for Mirror,
  // whose default is 2: there, 0 has to be written down to mean "every round".
  if (data.cooldown !== undefined && (data.cooldown > 0 || data.type === 'mirror')) out.cooldown = data.cooldown;
  return out;
}
function fromJson(list) {
  const {problems} = checkRoster(list);
  if (problems.length) throw new Error(problems[0]);
  return list.map(c => {
    const extra = Object.keys(c).filter(k => !BASE_KEYS.includes(k));
    if (extra.length > 2) throw new Error(`${c.name} has more than 2 abilities, which this editor can't show.`);
    const unknown = extra.find(k => !abilities.some(([type]) => type === k));
    if (unknown) throw new Error(`${c.name} has an ability this editor doesn't know: ${unknown}.`);
    return {name: c.name, rarity: c.rarity, cls: c.cls, hp: c.hp, dmg: c.dmg, abilities: extra.map(k => readAbility(k, c[k]))};
  });
}
// One creature per line, so changes are easy to see on GitHub
function toJsonText(creatures, values) {
  const lines = creatures.map((c, i) => {
    const v = values[i];
    const out = {name: c.name, rarity: v.rarity, hp: v.hp, dmg: v.dmg, cls: v.cls};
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
    case 'thorns':
      add('amount', 'Return damage', 1, Number.MIN_VALUE);
      break;
    case 'rebirth':
      add('percent', 'Revive HP %', 25, Number.MIN_VALUE, 100);
      break;
    case 'pounce': case 'grab': case 'strangle': case 'slam':
      add('percent', 'Chance %', defaultChance[type], 0, 100);
      add('cooldown', 'Cooldown rounds', 0, 0, undefined, '1');
      break;
    case 'flashbang': case 'darkMagic':
      add('percent', 'Chance %', defaultChance[type], 0, 100);
      break;
    case 'venom':
      add('rounds', 'Rounds', 3, 1, undefined, '1');
      add('percent', 'Chance %', 20, 0, 100);
      add('amount', 'Damage per round', 3, 0);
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
function renderRows(creatures) {
  const tableBody = byId('rows');
  tableBody.replaceChildren();
  controls = creatures.map(c => {
    const tr = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = c.name;
    tr.append(heading);
    const abilityCell = document.createElement('div');
    abilityCell.className = 'ability-slots';
    const slots = [0, 1].map(index => abilitySlot(c.name, index, c.abilities[index]));
    abilityCell.append(...slots.map(slot => slot.wrapper));
    const row = {
      slots,
      rarity: selectField(`${c.name} rarity`, RARITIES.map(r => [r.n, r.n]), c.rarity),
      cls: selectField(`${c.name} class`, [...CLASSES.map(k => [String(k.v), k.n]), ['null', 'Unassigned']], String(c.cls)),
      hp: numberField(`${c.name} HP`, c.hp, Number.MIN_VALUE),
      dmg: numberField(`${c.name} damage`, c.dmg, 0),
    };
    for (const control of [row.rarity, row.cls, row.hp, row.dmg, abilityCell]) tr.insertCell().append(control);
    tableBody.append(tr);
    return row;
  });
}
function currentValues() {
  return controls.map(row => ({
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
  for (const {slots: [first, second]} of controls) {
    const duplicate = first.type.value && first.type.value === second.type.value;
    second.type.setCustomValidity(duplicate ? 'Choose a different second ability.' : '');
  }
  return form.reportValidity();
}
const changed = () => session && toJsonText(session.creatures, currentValues()) !== session.text;
function syncButtons() {
  const dirty = changed();
  byId('open').disabled = busy;
  byId('save').disabled = busy || !dirty || !session?.handle;
  byId('save').classList.toggle('primary', Boolean(session?.handle));
  byId('download').disabled = busy || !dirty;
  byId('open').classList.toggle('primary', !session?.handle);
  fields.disabled = busy;
  return dirty;
}
function load(list, filename, handle) {
  const creatures = fromJson(list);
  session = {creatures, filename, handle, text: ''};
  renderRows(creatures);
  session.text = toJsonText(creatures, currentValues());
  byId('caption').textContent = `${creatures.length} creatures · ${filename}`;
  form.hidden = false;
  syncButtons();
}
async function readJson(file) {
  const text = new TextDecoder('utf-8', {ignoreBOM: true}).decode(await file.arrayBuffer());
  try { return JSON.parse(text); }
  catch (error) { throw new Error(`${file.name} is not valid JSON: ${error.message}`); }
}
const allowOpen = () => !syncButtons() || window.confirm('Discard unsaved roster edits and open another file?');

// ----- buttons -----
byId('open').addEventListener('click', async () => {
  if (!allowOpen()) return;
  if (useFileInput) { fileInput.click(); return; }
  busy = true; syncButtons();
  let handle;
  try {
    [handle] = await window.showOpenFilePicker({id: 'creature-battle-roster', types: [{description: 'Creature roster', accept: {'application/json': ['.json']}}]});
    const file = await handle.getFile();
    load(await readJson(file), file.name, handle);
    say('Edit the roster, then select Save roster.json. The game reloads by itself if npm run dev is running.');
  } catch (error) {
    if (error.name === 'AbortError') return;
    if (!handle) { useFileInput = true; say('Direct file access is unavailable here. Choose Open roster.json again to use download mode.', true); }
    else say(error.message, true);
  } finally {
    busy = false; syncButtons();
  }
});
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  busy = true; syncButtons();
  try {
    load(await readJson(file), file.name, null);
    say('Edit the roster, then download the updated file and put it in place of src/data/roster.json.');
  } catch (error) {
    say(error.message, true);
  } finally {
    fileInput.value = ''; busy = false; syncButtons();
  }
});
form.addEventListener('input', syncButtons);
form.addEventListener('change', syncButtons);
form.addEventListener('submit', event => event.preventDefault());

byId('save').addEventListener('click', async () => {
  if (!validateForm()) return;
  const {handle, creatures} = session;
  const updated = toJsonText(creatures, currentValues());
  busy = true; syncButtons();
  try {
    if (await handle.requestPermission({mode: 'readwrite'}) !== 'granted') {
      say('Save permission was declined. Download updated file is still available.', true);
      return;
    }
    const stream = await handle.createWritable();
    await stream.write(updated);
    await stream.close();
    session.text = updated;
    say('Saved roster.json. Refresh the game to see your changes.');
  } catch (error) {
    say(`Could not save roster.json. ${error.message}`, true);
  } finally {
    busy = false; syncButtons();
  }
});
byId('download').addEventListener('click', () => {
  if (!validateForm()) return;
  const updated = toJsonText(session.creatures, currentValues());
  const url = URL.createObjectURL(new Blob([updated], {type: 'application/json;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'roster.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  say('Downloaded roster.json. Put it in place of src/data/roster.json in your copy of the game.');
});
window.addEventListener('beforeunload', event => {
  if (!syncButtons()) return;
  event.preventDefault();
  event.returnValue = true;
});

load(builtIn, 'built into this version of the game', null);
say('These are the creatures in this version of the game. Open roster.json to save changes.');
