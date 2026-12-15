// ===== BATTLE LOG =====
// Shared by the game (main.js) and Play a friend (friend.js).
// Each round gets its own box, so "Key moments only" can hide rounds that
// were only plain hits ('hit'). Every other line counts as a key moment,
// including special attacks like Slam and Pounce ('sp').
const LOG_KEY = 'creatureBattle.logKeyOnly';

// Returns log(html, cls), which adds one line to the box.
export function createLog(box, filterButton) {
  let logRound = null;
  function log(html, cls) {
    const p = document.createElement('p');
    if (cls) p.className = cls;
    p.innerHTML = html;
    if (cls === 'rh') {
      logRound = document.createElement('div');
      logRound.className = 'log-round'; // not 'round': that is the header's round counter
      box.appendChild(logRound);
    }
    // The log is cleared on reset, so an old round box may be gone
    const into = logRound?.parentNode === box ? logRound : box;
    into.appendChild(p);
    if (cls !== 'rh' && cls !== 'hit' && into !== box) into.classList.add('has-key');
    box.scrollTop = box.scrollHeight;
  }

  function showFilter(keyOnly) {
    box.classList.toggle('key-only', keyOnly);
    filterButton.setAttribute('aria-pressed', String(keyOnly));
    box.scrollTop = box.scrollHeight;
  }
  filterButton.onclick = () => {
    const keyOnly = !box.classList.contains('key-only');
    try { localStorage.setItem(LOG_KEY, keyOnly ? 'yes' : 'no'); } catch { /* not saved */ }
    showFilter(keyOnly);
  };
  try { showFilter(localStorage.getItem(LOG_KEY) === 'yes'); } catch { /* storage blocked: show everything */ }
  return log;
}
