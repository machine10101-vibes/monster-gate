// Static server for the built site. MODE=fresh | stale-once (plain / is an old copy; /?fresh= is current) | stale-always
// | refuse-base (the bundler's helper file is refused, as on the iPad) | refuse-scripts (every script file is refused).
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
const [root, port] = process.argv.slice(2);
const MODE = process.env.MODE || 'fresh';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const current = readFileSync(join(root, 'index.html'), 'utf8');
// A copy of the page from one publish ago: an older build stamp, and scripts that are no longer on the server.
const stale = current.replace('content="abc1234"', 'content="0ld0000"').replace(/assets\/(index|cloud|visit)-[\w-]+\.js/g, 'assets/$1-GONE0000.js');
const log = [];
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__log') { res.end(JSON.stringify(log)); return; }
  if (u.pathname === '/client-error') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { log.push(`REPORT ${b}`); res.writeHead(204, { 'access-control-allow-origin': '*' }); res.end(); }); return; }
  if (u.pathname === '/') {
    const old = MODE === 'stale-always' || (MODE === 'stale-once' && !u.searchParams.has('fresh'));
    log.push(`${old ? 'STALE' : 'CURRENT'} ${req.url}`);
    res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'max-age=600' });
    res.end(old ? stale : current); return;
  }
  if ((MODE === 'refuse-base' && /^\/assets\/base-/.test(u.pathname)) || (MODE === 'refuse-scripts' && /\.js$/.test(u.pathname))) { log.push(`REFUSED ${u.pathname}`); req.socket.destroy(); return; }
  if (u.pathname === '/landing-classic.js') log.push(`CLASSIC ${req.url}`);
  let file = join(root, decodeURIComponent(u.pathname));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { log.push(`404 ${u.pathname}`); res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(Number(port), '127.0.0.1');
