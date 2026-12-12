import {defineConfig} from 'vite';

export default defineConfig({
  base: './', // works on GitHub Pages (/creature-battle/) and locally
  build: {
    rollupOptions: {
      input: {main: 'index.html', editor: 'roster-editor.html'},
    },
  },
  test: {environment: 'node'},
});
