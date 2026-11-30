// Tiny static server for local play-testing: serves game/ at http://localhost:8080
// Usage: node serve.ts [port]

import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv[2] ?? 8080);
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
};

createServer((req, res) => {
  let pathname = '/';
  try { pathname = new URL(req.url ?? '/', 'http://localhost').pathname; } catch { /* keep '/' */ }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = join(here, 'game', pathname);
  let isFile = false;
  try { isFile = existsSync(file) && statSync(file).isFile(); } catch { isFile = false; }
  if (!isFile) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(port, () => console.log(`Emberwild at http://localhost:${port}`));
