import {defineConfig} from 'vite';
import textsPlugin from './tools/texts-plugin.js';
import rosterPlugin from './tools/roster-plugin.js';
import {rulesId} from './tools/rules-id.js';

export default defineConfig({
  base: './', // works on GitHub Pages (/creature-battle/) and locally
  // The roster editor (roster-editor.html) is a tool for the dev server only,
  // so the build publishes just the game.
  plugins: [rosterPlugin(), textsPlugin()],
  // Two pages: the game, and Play a friend (friend.html)
  build: {rollupOptions: {input: {main: 'index.html', friend: 'friend.html'}}},
  // Play a friend checks that the game and the room server run the same rules
  define: {__RULES_ID__: JSON.stringify(rulesId())},
  test: {environment: 'node'},
});
