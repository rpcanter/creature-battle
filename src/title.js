// ===== TITLE SCREEN =====
// The animated title screen (drawn in Pixelwright: 320×180, 8 frames of 110 ms).
// It shows once per browser tab, so coming back from Play a friend goes
// straight to the game.
import f1 from './assets/title/title-1.png';
import f2 from './assets/title/title-2.png';
import f3 from './assets/title/title-3.png';
import f4 from './assets/title/title-4.png';
import f5 from './assets/title/title-5.png';
import f6 from './assets/title/title-6.png';
import f7 from './assets/title/title-7.png';
import f8 from './assets/title/title-8.png';

const FRAMES = [f1, f2, f3, f4, f5, f6, f7, f8];
const FRAME_MS = 110;
const SEEN_KEY = 'creatureBattle.titleSeen';

function seen() {
  try { return sessionStorage.getItem(SEEN_KEY) === 'yes'; } catch { return false; }
}

// Shows the title screen if this tab hasn't seen it yet. onPlay runs when the
// player presses Play (or straight away when the title is skipped).
export function showTitle(onPlay) {
  const dialog = document.getElementById('titleScreen');
  if (seen() || !dialog?.showModal) { onPlay(); return; }
  const art = document.getElementById('titleArt');
  // Load every frame first, so the loop never flickers
  for (const src of FRAMES) new Image().src = src;
  art.src = FRAMES[0];
  let frame = 0, timer = null;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    timer = setInterval(() => { frame = (frame + 1) % FRAMES.length; art.src = FRAMES[frame]; }, FRAME_MS);
  }
  dialog.addEventListener('close', () => {
    clearInterval(timer);
    onPlay();
  }, {once: true});
  document.getElementById('titlePlay').onclick = () => dialog.close();
  // Remember it now, not on Play: Play a friend leaves the page without closing it
  try { sessionStorage.setItem(SEEN_KEY, 'yes'); } catch { /* shows again on reload */ }
  dialog.showModal(); // Escape closes it too, the same as Play
}
