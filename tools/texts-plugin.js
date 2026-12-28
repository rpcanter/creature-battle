import {readFile, writeFile} from 'node:fs/promises';

const file = new URL('../src/data/texts.json', import.meta.url);

export function validTexts(entries) {
  return Array.isArray(entries) && entries.every(entry =>
    typeof entry?.title === 'string' && typeof entry.body === 'string' &&
    entry.body.trim().length > 0 && Object.keys(entry).length === 2);
}

export default function textsPlugin() {
  return {
    name: 'texts-editor',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__texts', async (req, res) => {
        try {
          if (req.method === 'GET') {
            const data = await readFile(file, 'utf8');
            if (!validTexts(JSON.parse(data))) return res.writeHead(400).end('Invalid texts file.');
            return res.writeHead(200, {'Content-Type': 'application/json'}).end(data);
          }
          if (req.method !== 'PUT') return res.writeHead(405).end();
          req.setEncoding('utf8');
          let data = '';
          for await (const chunk of req) {
            data += chunk;
            if (data.length > 1000000) return res.writeHead(413).end('Too much text.');
          }
          const entries = JSON.parse(data);
          if (!validTexts(entries)) return res.writeHead(400).end('Each text needs a message.');
          await writeFile(file, JSON.stringify(entries, null, 2) + '\n');
          res.writeHead(204).end();
        } catch (error) {
          if (error instanceof SyntaxError) return res.writeHead(400).end('Invalid JSON.');
          res.writeHead(500).end('Check access to src/data/texts.json.');
        }
      });
    },
  };
}
