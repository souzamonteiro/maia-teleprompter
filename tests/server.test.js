import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { once } from 'node:events';

test('static server: root, prefix, manifest, wasm MIME, headers, and methods', async t => {
  const socket = net.createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));

  const proc = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: String(port), BASE_PATH: '/teleprompter/' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => proc.kill());

  await Promise.race([
    once(proc.stdout, 'data'),
    new Promise((_, reject) => setTimeout(() => reject(Error('Server failed to start')), 3000)),
  ]);

  const base = 'http://127.0.0.1:' + port;
  const res = await fetch(base + '/teleprompter/');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Maia Teleprompter/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(res.headers.get('permissions-policy'), /camera=\(self\)/);
  assert.equal((await fetch(base + '/teleprompter/manifest.webmanifest')).headers.get('content-type'), 'application/manifest+json');
  assert.equal((await fetch(base + '/teleprompter/libs/rnnoise.wasm')).headers.get('content-type'), 'application/wasm');
  assert.equal((await fetch(base + '/teleprompter/server.js')).status, 404);
  assert.equal((await fetch(base + '/teleprompter/%2e%2e%2fserver.js')).status, 403);
  assert.equal((await fetch(base + '/teleprompter/', { method: 'POST' })).status, 405);
  assert.equal((await fetch(base + '/')).status, 404);
  assert.equal((await fetch(base + '/teleprompter/', { method: 'HEAD' })).status, 200);
});
