import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addItem, toggleItem, setQty, setPrice, setBulk, loadState } from '../logic.js';
import {
  finishPurchase, removePurchase, purchaseTotal, byMonth, recentMarkets, pricesOf, priceSummary, exportCopy, importCopy,
} from '../purchases.js';

function buy(state, name, cents, date, market, qty = 1) {
  let s = addItem(state, name);
  const { id } = s.items.at(-1);
  s = toggleItem(setQty(setPrice(s, id, cents), id, qty), id);
  return finishPurchase(s, { date, market });
}

test('finalizar guarda só os marcados e tira eles da lista', () => {
  let s = addItem(addItem(emptyState(), 'Arroz'), 'Café');
  const { id } = s.items[0];
  s = toggleItem(setQty(setPrice(s, id, 2790), id, 2), id);
  s = finishPurchase(s, { date: '2026-12-25', market: ' Bairro ' });
  assert.deepEqual(s.items.map(i => i.name), ['Café']);
  const [{ id: _, ...purchase }] = s.purchases;
  assert.deepEqual(purchase, { date: '2026-12-25', market: 'Bairro', items: [{ name: 'Arroz', qty: 2, cents: 2790 }] });
  assert.equal(purchaseTotal(purchase), 5580);
});
test('guarda o preço de atacado quando é ele que vale', () => {
  let s = addItem(emptyState(), 'Arroz');
  const { id } = s.items[0];
  s = toggleItem(setQty(setBulk(setPrice(s, id, 2745), id, { cents: 2695, min: 6 }), id, 6), id);
  assert.equal(finishPurchase(s, { date: '2026-12-25' }).purchases[0].items[0].cents, 2695);
});
test('sem item marcado ou com data inválida, nada muda', () => {
  const s = addItem(emptyState(), 'Arroz');
  assert.equal(finishPurchase(s, { date: '2026-12-25' }), s);
  const marked = toggleItem(s, s.items[0].id);
  for (const date of ['', '2026-02-31', undefined]) assert.equal(finishPurchase(marked, { date }), marked);
});
test('adicionar item depois não apaga as compras, e elas sobrevivem ao salvar', () => {
  const s = addItem(buy(emptyState(), 'Café', 1810, '2026-12-12', 'Bairro'), 'Leite');
  assert.equal(s.purchases.length, 1);
  assert.deepEqual(loadState(JSON.stringify(s)), s);
});
test('preços vêm do mais recente, pela data da compra, sem diferenciar acento', () => {
  let s = buy(emptyState(), 'Café', 1810, '2026-12-12', 'Bairro');
  s = buy(s, 'CAFE', 1690, '2026-11-28', 'Atacado');
  s = buy(s, 'Café', null, '2026-12-20', 'Bairro');
  assert.deepEqual(pricesOf(s, 'café').map(p => p.cents), [1810, 1690]);
  s = buy(s, 'Café', 1900, '2026-12-12', 'Bairro');
  assert.equal(pricesOf(s, 'café')[0].cents, 1900);
});
test('resumo traz menor, média e mercado mais barato', () => {
  let s = emptyState();
  for (const [cents, date, market] of [[1810, '2026-12-12', 'Bairro'], [1690, '2026-11-28', 'Atacado'],
    [1760, '2026-11-14', 'bairro'], [1720, '2026-10-31', 'Atacado']]) s = buy(s, 'Café', cents, date, market);
  const summary = priceSummary(pricesOf(s, 'Café'));
  assert.equal(summary.lowest.date, '2026-11-28');
  assert.equal(summary.average, 1745);
  assert.deepEqual(summary.cheapest, { market: 'Atacado', cents: 1705 });
  assert.deepEqual(recentMarkets(s), ['Bairro', 'Atacado']);
  assert.deepEqual(byMonth(s).map(m => [m.month, m.total]), [['2026-12', 1810], ['2026-11', 3450], ['2026-10', 1720]]);
});
test('com um mercado só, não aponta o mais barato', () => {
  const s = buy(buy(emptyState(), 'Café', 1810, '2026-12-12', 'Bairro'), 'Café', 1700, '2026-12-13', '');
  assert.equal(priceSummary(pricesOf(s, 'Café')).cheapest, null);
  assert.equal(priceSummary([]), null);
});
test('restaurar a cópia recupera compras apagadas sem repetir as que ficaram', () => {
  const s = buy(buy(emptyState(), 'Café', 1810, '2026-12-12', 'Bairro'), 'Leite', 549, '2026-12-13', '');
  const copy = exportCopy(s);
  const result = importCopy(addItem(removePurchase(s, s.purchases[0].id), 'Pão'), copy);
  assert.equal(result.added, 1);
  assert.equal(result.state.purchases.length, 2);
  assert.equal(result.state.items.length, 1);
  assert.equal(importCopy(s, copy).added, 0);
});
test('arquivo que não é cópia é recusado', () => {
  for (const bad of ['', '{', 'null', '[]', '{"purchases":[]}', '{"app":"lista-mercado"}'])
    assert.equal(importCopy(emptyState(), bad), null);
});
test('compras inválidas são ignoradas ao abrir', () => {
  const s = loadState(JSON.stringify({ items: [], purchases: [null, { id: '1', date: 'ontem', items: [] },
    { id: '2', date: '2026-12-12', items: [{ name: 'Café', qty: 0, cents: -5 }] }] }));
  assert.deepEqual(s.purchases, [{ id: '2', date: '2026-12-12', market: '', items: [{ name: 'Café', qty: 1, cents: null }] }]);
});
