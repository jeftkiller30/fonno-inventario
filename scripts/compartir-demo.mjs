import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const token = randomBytes(24).toString('hex');
const readOnly = process.argv.includes('--solo-lectura');
const server = http.createServer((req, res) => {
  if (req.url === '/invitar/' + token) {
    res.writeHead(302, { Location: '/login', 'Set-Cookie': 'fonno_demo=' + token + '; Secure; HttpOnly; SameSite=Lax; Path=/', 'Cache-Control': 'no-store' }).end();
    return;
  }
  if (!req.headers.cookie?.split('; ').includes('fonno_demo=' + token)) {
    res.writeHead(403).end('Se requiere el enlace de invitacion.');
    return;
  }
  if (readOnly && !['GET', 'HEAD'].includes(req.method) && !(req.method === 'POST' && ['/api/auth/login', '/api/auth/logout', '/api/auth/refresh'].includes(req.url))) {
    res.writeHead(403, { 'Content-Type': 'application/json' }).end(JSON.stringify({ message: 'Demostración de solo lectura.' }));
    return;
  }
  const upstream = http.request({ hostname: 'localhost', port: 4200, path: req.url, method: req.method, headers: { ...req.headers, host: 'localhost:4200' } }, incoming => {
    res.writeHead(incoming.statusCode, incoming.headers);
    incoming.pipe(res);
  });
  upstream.on('error', () => res.writeHead(502).end('El sistema local no responde.'));
  req.pipe(upstream);
});
server.listen(0, '127.0.0.1', () => {
  const exe = fileURLToPath(new URL('../../../work/fonno-cloudflared.exe', import.meta.url));
  const tunnel = spawn(exe, ['tunnel', '--protocol', 'http2', '--url', 'http://127.0.0.1:' + server.address().port], { windowsHide: true });
  tunnel.stderr.on('data', data => {
    const url = data.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i);
    if (url) console.log(url[0] + '/invitar/' + token);
    else process.stderr.write(data);
  });
  tunnel.on('exit', () => server.close());
  process.on('SIGINT', () => tunnel.kill());
});
