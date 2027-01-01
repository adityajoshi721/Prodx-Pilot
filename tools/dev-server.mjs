#!/usr/bin/env node
/* Local copy of the whole event, kept in memory. Usage: node tools/dev-server.mjs path/to/pack.json [port]
   Prints fresh logins each time it starts. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import O from '../assets/engine.js'; import { createGame, makeAccount, randomCode } from '../server/core.js'; import { memoryStore } from '../server/memory-store.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [, , file, port = 8123] = process.argv;
const store = memoryStore(), skew = { ms: 0 }, game = createGame({ O, store, now: () => Date.now() + skew.ms });
const { created } = await game.loadPack(fs.readFileSync(file, 'utf8')), logins = created;
for (const role of ['test', 'admin']) { const password = randomCode(4); await store.putAccount(await makeAccount(role, role, null, password)); logins.push({ name: role, user: role, password }); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer(async (q, s) => {
  if (q.method === 'POST') {
    let t = ''; for await (const c of q) t += c;
    if (q.url === '/__skew') { skew.ms += Number(t); return s.end('ok'); }      // tests only: move the server clock
    let b = null; try { b = JSON.parse(t); } catch {}
    const r = await game.handle(b, q.socket.remoteAddress); s.writeHead(r.status, { 'content-type': 'application/json' }); return s.end(JSON.stringify(r.body));
  }
  const p = path.normalize(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')));
  if (q.url.startsWith('/assets/config.js')) { s.writeHead(200, { 'content-type': 'text/javascript' }); return s.end("window.ODYSSEY_API='/api';"); }
  if (!p.startsWith(root) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { s.writeHead(404); return s.end('Not found'); }
  s.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
}).listen(port, '127.0.0.1', () => console.log(JSON.stringify({ url: `http://127.0.0.1:${port}/`, logins })));
