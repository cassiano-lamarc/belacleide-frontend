import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.mjs';

const origin = 'https://belacleide-frontend.example';
const env = {
  ASSETS: {
    fetch: async (request) => new Response(
      request.method === 'HEAD' ? null : new URL(request.url).pathname,
      { headers: { 'Content-Type': 'text/html' } },
    ),
  },
};

function send(path, init) {
  return worker.fetch(new Request(origin + path, init), env);
}

test('redirects entry points, preserving query', async () => {
  for (const path of ['/', '/agenda-beleza', '/agenda-beleza/']) {
    const response = await send(path + '?a=1');
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), origin + '/agenda-beleza/cliente/?a=1');
  }
  for (const app of ['cliente', 'estabelecimento']) {
    const response = await send('/agenda-beleza/' + app);
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), origin + '/agenda-beleza/' + app + '/');
  }
});

test('serves the matching SPA for its deep links', async () => {
  for (const [app, paths] of Object.entries({
    cliente: ['/', '/login/cliente', '/agendar/token.with.dots', '/meus-agendamentos'],
    estabelecimento: ['/', '/login/estabelecimento', '/painel', '/estabelecimento/42/editar', '/convite'],
  })) {
    for (const path of paths) {
      const response = await send('/agenda-beleza/' + app + path);
      assert.equal(await response.text(), '/agenda-beleza/' + app + '/index.html');
    }
  }
  const response = await send('/agenda-beleza/cliente/', { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '');
});

test('allows SPA navigation for future extensionless routes but not missing assets', async () => {
  const headers = { Accept: 'text/html' };
  assert.equal((await send('/agenda-beleza/cliente/nova-rota', { headers })).status, 200);
  for (const path of ['/agenda-beleza/cliente/missing.js', '/agenda-beleza/estabelecimento/foo.css', '/agenda-beleza-other', '/me/']) {
    assert.equal((await send(path, { headers })).status, 404);
  }
});

test('returns JSON and 503 for not-yet-published API', async () => {
  for (const method of ['GET', 'POST', 'OPTIONS']) {
    const response = await send('/agenda-beleza/api/auth/google', { method });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('content-type'), 'application/json');
    assert.match((await response.json()).title, /não está publicada/);
  }
});
