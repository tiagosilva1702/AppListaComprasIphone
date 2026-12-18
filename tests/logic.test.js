import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addItem, guessCategory, toggleItem, parsePrice, updateItem, cartTotal,
  groupItems, finishShopping, suggestions, removeItem, loadState } from '../logic.js';

test('adiciona e categoriza', () => {
  const s = addItem(emptyState(), '  Feijão ');
  assert.equal(s.items[0].name, 'Feijão');
  assert.equal(s.items[0].category, 'Mercearia');
  assert.equal(guessCategory('xyz'), 'Outros');
  assert.equal(guessCategory('MACA'), 'Hortifrúti');
});
test('ignora vazio e não duplica', () => {
  assert.equal(addItem(emptyState(), '  ').items.length, 0);
  let s = addItem(emptyState(), 'Café');
  s = toggleItem(s, s.items[0].id);
  s = addItem(s, 'cafe');
  assert.equal(s.items.length, 1);
  assert.equal(s.items[0].done, false);
});
test('preço', () => {
  assert.equal(parsePrice('5,49'), 5.49);
  assert.equal(parsePrice('abc'), null);
  assert.equal(parsePrice('-2'), null);
  assert.equal(parsePrice(''), null);
});
test('total só dos comprados, sem erro de centavos', () => {
  let s = addItem(addItem(addItem(emptyState(), 'a', 3), 'b'), 'c');
  const [a, b, c] = s.items.map(i => i.id);
  s = updateItem(updateItem(updateItem(s, a, {price: 0.1}), b, {price: 0.2}), c, {price: 9});
  s = toggleItem(toggleItem(s, a), b);
  assert.equal(cartTotal(s), 0.5);
});
test('grupos, finalizar e sugestões', () => {
  let s = addItem(addItem(emptyState(), 'Sabão'), 'Banana');
  assert.deepEqual(groupItems(s).map(g => g.category), ['Hortifrúti', 'Limpeza']);
  s = toggleItem(s, s.items[0].id);
  assert.equal(groupItems(s).at(-1).category, 'Comprados');
  s = finishShopping(s);
  assert.deepEqual(s.items.map(i => i.name), ['Banana']);
  assert.deepEqual(suggestions(s, 'sab'), ['Sabão']);
});
test('categoria corrigida é lembrada', () => {
  let s = addItem(emptyState(), 'Tofu');
  s = updateItem(s, s.items[0].id, {category: 'Frios e laticínios'});
  s = addItem(removeItem(s, s.items[0].id), 'tofu');
  assert.equal(s.items[0].category, 'Frios e laticínios');
});
test('dados corrompidos viram estado vazio', () => {
  for (const bad of [null, '{', '[]', '{"items":5}'])
    assert.deepEqual(loadState(bad), emptyState());
});

test('o produto vale mais que o sabor ou ingrediente', () => {
  const expected = {
    'Suco de laranja': 'Bebidas', 'Molho de tomate': 'Mercearia', 'Iogurte de morango': 'Frios e laticínios',
    'Bolo de cenoura': 'Padaria', 'Pão de queijo': 'Padaria', 'Sorvete de morango': 'Frios e laticínios',
    'Creme de leite': 'Mercearia', 'Leite condensado': 'Mercearia', 'Água sanitária': 'Limpeza',
  };
  for (const [name, category] of Object.entries(expected))
    assert.equal(guessCategory(name), category, name);
});
