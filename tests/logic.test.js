import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addItem, removeItem, suggestions, loadState } from '../logic.js';

const names = s => s.items.map(i => i.name);

test('adiciona e remove', () => {
  let s = addItem(addItem(emptyState(), '  Arroz '), 'Feijão');
  assert.deepEqual(names(s), ['Arroz', 'Feijão']);
  s = removeItem(s, s.items[0].id);
  assert.deepEqual(names(s), ['Feijão']);
});
test('ignora vazio e não duplica', () => {
  assert.deepEqual(names(addItem(emptyState(), '  ')), []);
  assert.deepEqual(names(addItem(addItem(emptyState(), 'Café'), 'CAFE')), ['Café']);
});
test('sugere o que foi removido, não o que está na lista', () => {
  let s = addItem(addItem(emptyState(), 'Sabão'), 'Sal');
  s = removeItem(s, s.items[0].id);
  assert.deepEqual(suggestions(s, 'sa'), ['Sabão']);
});
test('lê a lista salva pela versão anterior', () => {
  const old = JSON.stringify({
    items: [{ id: '1', name: 'Leite', qty: 3, price: 5.49, category: 'Outros', done: true }],
    history: { leite: { name: 'Leite', category: 'Outros' } },
  });
  assert.deepEqual(loadState(old), { items: [{ id: '1', name: 'Leite' }], history: { leite: { name: 'Leite' } } });
});
test('dados corrompidos viram lista vazia', () => {
  for (const bad of [null, '{', '[]', '{"items":5}'])
    assert.deepEqual(loadState(bad), emptyState());
});
