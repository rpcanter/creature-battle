import {defineConfig} from 'vite';
import rosterPlugin from './tools/roster-plugin.js';

export default defineConfig({
  base: './', // works on GitHub Pages (/creature-battle/) and locally
  // The roster editor (roster-editor.html) is a tool for the dev server only,
  // so the build publishes just the game.
  plugins: [rosterPlugin()],
  // Two pages: the game, and Play a friend (friend.html)
  build: {rollupOptions: {input: {main: 'index.html', friend: 'friend.html'}}},
  test: {environment: 'node'},
});
