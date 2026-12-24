import { test } from 'node:test';
import assert from 'node:assert/strict';

// Página mínima: só o que app.js usa ao abrir.
function fakePage() {
  const nodes = {};
  const node = id => ({
    id, value: '', handlers: {},
    addEventListener(type, fn) { this.handlers[type] = fn; },
    append() {}, replaceChildren() {}, setAttribute() {},
    focus() { page.activeElement = this; },
  });
  const page = {
    activeElement: null, visibilityState: 'visible', handlers: {},
    getElementById: id => nodes[id] ??= node(id),
    createElement: () => node(),
    addEventListener(type, fn) { this.handlers[type] = fn; },
  };
  return page;
}

async function open(name) {
  globalThis.document = fakePage();
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  await import(`../app.js?${name}`);
  return globalThis.document;
}

test('ao abrir, o foco vai para o campo de adicionar item', async () => {
  const page = await open('abrir');
  assert.equal(page.activeElement?.id, 'name');
});

test('ao voltar para o app, o foco vai para o campo de adicionar item', async () => {
  const page = await open('voltar');
  page.activeElement = null;
  page.visibilityState = 'visible';
  page.handlers.visibilitychange?.();
  assert.equal(page.activeElement?.id, 'name');
});

test('ao sair do app, o foco não muda', async () => {
  const page = await open('sair');
  page.activeElement = null;
  page.visibilityState = 'hidden';
  page.handlers.visibilitychange?.();
  assert.equal(page.activeElement, null);
});
