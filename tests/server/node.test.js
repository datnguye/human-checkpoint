import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import net from 'node:net';
import { after, before, test } from 'node:test';
import { nodeListener } from '../../src/server/node.js';

const echo = async (request) =>
  new Response(`${request.method} ${new URL(request.url).pathname} ${await request.text()}`, {
    status: 201,
    headers: { 'x-auth': request.headers.get('authorization') ?? 'none' },
  });

let server;
let origin;

before(async () => {
  server = http.createServer(nodeListener(echo)).listen(0);
  await once(server, 'listening');
  origin = `http://localhost:${server.address().port}`;
});
after(() => server.close());

test('passes method, path, body and headers through', async () => {
  const answer = await fetch(`${origin}/a/shot`, { method: 'POST', body: 'hi', headers: { authorization: 'me' } });
  assert.equal(answer.status, 201);
  assert.equal(answer.headers.get('x-auth'), 'me');
  assert.equal(await answer.text(), 'POST /a/shot hi');
});

test('passes a request without a body', async () => {
  assert.equal(await (await fetch(`${origin}/b`)).text(), 'GET /b ');
});

test('a path with a doubled slash is still a path', async () => {
  const socket = net.connect(server.address().port, 'localhost');
  socket.write('GET //challenge HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
  assert.match(Buffer.concat(await socket.toArray()).toString(), /GET \/challenge /);
});

test('413 over 256 KB', async () => {
  const answer = await fetch(origin, { method: 'POST', body: 'x'.repeat(256 * 1024 + 1) });
  assert.equal(answer.status, 413);
});

test('survives a request the web API refuses', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const socket = net.connect(server.address().port, 'localhost');
  socket.write('TRACE / HTTP/1.1\r\nHost: x\r\n\r\n');
  await once(socket, 'close');
  assert.equal(logged.mock.callCount(), 1);
  assert.equal((await fetch(origin)).status, 201);
});
