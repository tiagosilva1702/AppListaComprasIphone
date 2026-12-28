import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function load({ cached, fetch, url = 'https://app.test/app.js' }) {
  const handlers = {};
  const stored = [];
  const cache = { match: async () => cached, put: async (_, response) => { stored.push(response); } };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), {
    self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: {} },
    caches: { open: async () => cache, match: cache.match },
    location: { origin: 'https://app.test' },
    URL, Response, fetch,
  });
  const waits = [];
  let response;
  handlers.fetch({
    request: { method: 'GET', url },
    respondWith: p => { response = p; },
    waitUntil: p => waits.push(p),
  });
  return { response, waits, stored };
}

const reply = body => ({ ok: true, body, clone() { return this; } });
const within = (promise, ms) =>
  Promise.race([promise, new Promise(resolve => setTimeout(() => resolve('travou'), ms))]);

test('com sinal fraco responde na hora com a cópia guardada', async () => {
  const { response } = load({ cached: reply('guardada'), fetch: () => new Promise(() => {}) });
  assert.equal((await within(response, 200)).body, 'guardada');
});
test('atualiza a cópia em segundo plano', async () => {
  const { response, waits, stored } = load({ cached: reply('velha'), fetch: async () => reply('nova') });
  assert.equal((await response).body, 'velha');
  await Promise.all(waits);
  assert.equal(stored.at(-1).body, 'nova');
});
test('sem cópia guardada usa a rede', async () => {
  const { response } = load({ cached: undefined, fetch: async () => reply('rede') });
  assert.equal((await response).body, 'rede');
});

test('ao ativar, apaga a cópia da versão anterior', async () => {
  const handlers = {};
  const deleted = [];
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), {
    self: { addEventListener: (type, fn) => { handlers[type] = fn; }, clients: { claim: async () => {} } },
    caches: { keys: async () => ['mercado-v1', 'mercado-v2', 'mercado-v3', 'mercado-v4', 'mercado-v5', 'mercado-v6', 'mercado-v7', 'mercado-v8', 'mercado-v9', 'mercado-v10', 'mercado-v11', 'leitor-v1'], delete: async k => { deleted.push(k); } },
  });
  let done;
  handlers.activate({ waitUntil: p => { done = p; } });
  await done;
  assert.deepEqual(deleted, ['mercado-v1', 'mercado-v2', 'mercado-v3', 'mercado-v4', 'mercado-v5', 'mercado-v6', 'mercado-v7', 'mercado-v8', 'mercado-v9', 'mercado-v10']);
});

test('leitor de preços guardado não é baixado de novo', async () => {
  let downloads = 0;
  const { response } = load({
    cached: reply('leitor'), url: 'https://app.test/vendor/tesseract/worker.min.js',
    fetch: async () => { downloads++; return reply('rede'); },
  });
  assert.equal((await response).body, 'leitor');
  assert.equal(downloads, 0);
});
