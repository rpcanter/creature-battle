import {codeHash, codeProblem} from './codes.js';

const $ = id => document.getElementById(id);
let roster, loaded = false, dirty = false;

function rewards(row, selected) {
  const box = row.querySelector('.rewards');
  box.replaceChildren();
  for (const pet of roster.filter(c => c.rarity === 'Code')) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = pet.name;
    input.checked = selected.includes(pet.name);
    label.append(input, ' ' + pet.name);
    box.append(label);
  }
}
function selectedPets(row) {
  return [...row.querySelectorAll('.rewards input:checked')].map(input => input.value);
}
function addRow(code) {
  const row = document.createElement('div');
  row.className = 'code-row';
  row.innerHTML = `<label>Label<input type="text" name="label" maxlength="40" required></label>
    <label>Code<input type="text" name="code" maxlength="80" autocomplete="off"></label>
    <label><input type="checkbox" name="enabled"> Enabled</label>
    <label><input type="checkbox" name="admin"> Admin</label>
    <div class="rewards"></div><button type="button" class="delete">Remove</button>`;
  row.dataset.hash = code?.hash || '';
  row.querySelector('[name=label]').value = code?.label || '';
  const input = row.querySelector('[name=code]');
  input.placeholder = code ? 'Blank keeps saved code' : 'Enter a new code';
  input.required = !code;
  row.querySelector('[name=enabled]').checked = code?.enabled ?? true;
  row.querySelector('[name=admin]').checked = code?.admin ?? false;
  rewards(row, code?.pets ?? []);
  row.querySelector('button').onclick = () => { row.remove(); changed(); };
  $('codeRows').append(row);
  if (!code) row.querySelector('input').focus();
}
function changed() {
  dirty = true;
  $('codeStatus').textContent = 'Unsaved code changes';
}
export async function setupCodeEditor(list) {
  roster = list;
  if (loaded) {
    for (const row of $('codeRows').children) rewards(row, selectedPets(row));
    return;
  }
  try {
    const response = await fetch('/__codes');
    const entries = JSON.parse((await response.json()).text);
    entries.forEach(addRow);
    $('codeFields').disabled = false;
    loaded = true;
  } catch {
    $('codeStatus').textContent = 'Could not load codes. Check the dev server.';
  }
}
$('addCode').onclick = () => { addRow(); changed(); };
$('codeEditor').oninput = changed;
$('codeEditor').onsubmit = async event => {
  event.preventDefault();
  $('codeFields').disabled = true;
  try {
    const entries = [];
    for (const row of $('codeRows').children) {
      const field = name => row.querySelector('[name=' + name + ']');
      const code = field('code').value.trim();
      entries.push({
        label: field('label').value.trim(),
        hash: code ? await codeHash(code) : row.dataset.hash,
        enabled: field('enabled').checked, admin: field('admin').checked, pets: selectedPets(row),
      });
    }
    const error = codeProblem(entries, roster);
    if (error) throw Error(error);
    const response = await fetch('/__codes', {
      method: 'PUT', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(entries, null, 2) + '\n',
    });
    if (!response.ok) throw Error((await response.json()).problems.join(' '));
    dirty = false;
    $('codeRows').replaceChildren();
    entries.forEach(addRow);
    $('codeStatus').textContent = 'Codes saved. Saved codes are hidden. Enter a replacement to change one.';
  } catch (error) {
    $('codeStatus').textContent = 'Could not save codes. ' + error.message;
  } finally {
    $('codeFields').disabled = false;
  }
};
window.addEventListener('beforeunload', event => {
  if (dirty) { event.preventDefault(); event.returnValue = true; }
});
