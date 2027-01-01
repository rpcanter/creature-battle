const form = document.getElementById('textForm');
const fields = form.querySelector('fieldset');
const rows = document.getElementById('textRows');
const save = document.getElementById('saveTexts');
const status = document.getElementById('textStatus');
if (location.hash === '#texts') document.getElementById('texts').open = true;

function changed() {
  save.disabled = false;
  status.textContent = 'Unsaved text changes';
}
form.oninput = changed;
window.addEventListener('beforeunload', event => {
  if (!save.disabled) {
    event.preventDefault();
    event.returnValue = true;
  }
});

function addRow({title = '', body = ''} = {}) {
  const row = document.getElementById('textRow').content.firstElementChild.cloneNode(true);
  const input = row.querySelector('input');
  const area = row.querySelector('textarea');
  input.value = title;
  area.value = body;
  area.oninput = () => area.setCustomValidity(area.value.trim() ? '' : 'Write a text first.');
  row.querySelector('button').onclick = () => {
    if ((input.value || area.value) && !confirm('Remove this text?')) return;
    row.remove();
    changed();
  };
  rows.append(row);
  return input;
}

document.getElementById('addText').onclick = () => {
  addRow().focus();
  changed();
};

async function loadTexts() {
  try {
    const response = await fetch('/__texts');
    if (!response.ok) throw new Error();
    const entries = await response.json();
    entries.forEach(addRow);
    fields.disabled = false;
    status.textContent = entries.length ? '' : 'Choose Add text to write your first message.';
  } catch {
    status.textContent = 'Could not load texts. Check the local server and src/data/texts.json.';
  }
}

form.onsubmit = async event => {
  event.preventDefault();
  const entries = Array.from(rows.children, row => ({
    title: row.querySelector('input').value.trim(),
    body: row.querySelector('textarea').value,
  }));
  fields.disabled = true;
  status.textContent = 'Saving...';
  try {
    const response = await fetch('/__texts', {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(entries),
    });
    if (!response.ok) throw new Error(await response.text());
    save.disabled = true;
    status.textContent = 'Saved locally. Open More → Texts in the game to read them.';
  } catch (error) {
    status.textContent = 'Could not save texts. ' + error.message;
  } finally {
    fields.disabled = false;
  }
};

loadTexts();
