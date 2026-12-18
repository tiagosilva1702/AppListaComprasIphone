import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addItem, removeItem, toggleItem, pending, bought, suggestions, loadState } from '../logic.js';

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
  assert.deepEqual(suggestions(s, 'sa', 5, []), ['Sabão']);
});
test('adivinha itens comuns mesmo sem histórico', () => {
  assert.equal(suggestions(emptyState(), 'arr')[0], 'Arroz');
  assert.deepEqual(suggestions(emptyState(), 'feij'), ['Feijão', 'Feijão preto']);
  assert.deepEqual(suggestions(emptyState(), 'acucar'), ['Açúcar', 'Açúcar mascavo']);
});
test('quem começa com o texto vem antes de quem só contém', () => {
  const catalog = ['Leite condensado', 'Doce de leite', 'Leite'];
  assert.deepEqual(suggestions(emptyState(), 'lei', 5, catalog), ['Leite', 'Leite condensado', 'Doce de leite']);
});
test('o que já foi usado vem antes do catálogo e não repete', () => {
  let s = addItem(emptyState(), 'Leite Ninho');
  s = removeItem(s, s.items[0].id);
  s = addItem(s, 'Leite');
  assert.deepEqual(suggestions(s, 'lei', 5, ['Leite', 'Leite ninho', 'Leite em pó']), ['Leite Ninho', 'Leite em pó']);
});
test('lê a lista salva pela versão anterior', () => {
  const old = JSON.stringify({
    items: [{ id: '1', name: 'Leite', qty: 3, price: 5.49, category: 'Outros', done: true }],
    history: { leite: { name: 'Leite', category: 'Outros' } },
  });
  assert.deepEqual(loadState(old), { items: [{ id: '1', name: 'Leite', done: true }], history: { leite: { name: 'Leite' } } });
});
test('dados corrompidos viram lista vazia', () => {
  for (const bad of [null, '{', '[]', '{"items":5}'])
    assert.deepEqual(loadState(bad), emptyState());
});
test('marcar move o item para comprados e desmarcar traz de volta', () => {
  let s = addItem(addItem(addItem(emptyState(), 'Arroz'), 'Feijão'), 'Ovos');
  s = toggleItem(s, s.items[1].id);
  assert.deepEqual(names({ items: pending(s) }), ['Arroz', 'Ovos']);
  assert.deepEqual(names({ items: bought(s) }), ['Feijão']);
  s = toggleItem(s, s.items[1].id);
  assert.deepEqual(names({ items: bought(s) }), []);
});
test('adicionar um item já comprado volta ele para a lista a comprar', () => {
  let s = addItem(emptyState(), 'Café');
  s = toggleItem(s, s.items[0].id);
  s = addItem(s, 'cafe');
  assert.deepEqual(names({ items: pending(s) }), ['Café']);
  assert.equal(s.items.length, 1);
});
test('lista sem a marcação de comprado abre com tudo a comprar', () => {
  const s = loadState(JSON.stringify({ items: [{ id: '1', name: 'Pão' }], history: {} }));
  assert.deepEqual(bought(s), []);
});
