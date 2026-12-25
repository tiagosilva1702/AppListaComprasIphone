import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addItem, removeItem, toggleItem, pending, bought, suggestions, loadState, setQty, setPrice, setBulk, unitCents, total, priced } from '../logic.js';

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
  assert.deepEqual(loadState(old), { items: [{ id: '1', name: 'Leite', done: true, qty: 3, cents: null, bulk: null }], history: { leite: { name: 'Leite' } }, purchases: [] });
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
test('item novo começa com quantidade 1 e sem preço', () => {
  const [item] = addItem(emptyState(), 'Café').items;
  assert.equal(item.qty, 1);
  assert.equal(item.cents, null);
});
test('total soma preço vezes quantidade, comprado ou não, e ignora sem preço', () => {
  let s = addItem(addItem(addItem(emptyState(), 'Arroz'), 'Leite'), 'Banana');
  const [arroz, leite] = s.items;
  s = setQty(setPrice(s, arroz.id, 2790), arroz.id, 2);
  s = toggleItem(setPrice(s, leite.id, 749), leite.id);
  assert.equal(total(s), 2790 * 2 + 749);
  assert.equal(priced(s).length, 2);
  s = setPrice(s, arroz.id, null);
  assert.equal(total(s), 749);
});
test('quantidade nunca fica abaixo de 1', () => {
  const s = addItem(emptyState(), 'Café');
  assert.equal(setQty(s, s.items[0].id, 0).items[0].qty, 1);
});
test('quantidade e preço sobrevivem ao salvar; valores inválidos voltam ao padrão', () => {
  let s = addItem(emptyState(), 'Café');
  s = setQty(setPrice(s, s.items[0].id, 1890), s.items[0].id, 3);
  assert.deepEqual(loadState(JSON.stringify(s)), s);
  const bad = loadState(JSON.stringify({ items: [{ id: '1', name: 'Pão', qty: -2, cents: 'x' }] }));
  assert.deepEqual(bad.items, [{ id: '1', name: 'Pão', done: false, qty: 1, cents: null, bulk: null }]);
});
test('atacado vale a partir da quantidade mínima, e o varejo volta abaixo dela', () => {
  let s = addItem(emptyState(), 'Arroz');
  const id = s.items[0].id;
  s = setBulk(setPrice(s, id, 2745), id, { cents: 2695, min: 6 });
  s = setQty(s, id, 5);
  assert.equal(total(s), 2745 * 5);
  s = setQty(s, id, 6);
  assert.equal(unitCents(s.items[0]), 2695);
  assert.equal(total(s), 2695 * 6);
  assert.deepEqual(loadState(JSON.stringify(s)), s);
  assert.equal(total(setQty(s, id, 5)), 2745 * 5);
});
test('atacado sem preço ou sem mínimo não vale', () => {
  const s = addItem(emptyState(), 'Arroz');
  for (const bulk of [null, { cents: 2695, min: null }, { cents: null, min: 6 }, { cents: 2695, min: 1 }])
    assert.equal(setBulk(s, s.items[0].id, bulk).items[0].bulk, null);
});
