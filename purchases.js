import { normalize, newId, bought, unitCents, readPurchases } from './logic.js';

// Uma compra: { id, date: 'AAAA-MM-DD', market, items: [{ name, qty, cents }] }.
// cents é o preço de uma unidade que valeu na compra (varejo ou atacado), ou null.

// Guarda os itens marcados como uma compra e tira eles da lista.
export function finishPurchase(state, { date, market = '' }) {
  const items = bought(state).map(i => ({ name: i.name, qty: i.qty, cents: unitCents(i) }));
  const [purchase] = readPurchases([{ id: newId(), date, market, items }]);
  if (!purchase) return state;
  return { ...state, items: state.items.filter(i => !i.done), purchases: [...state.purchases, purchase] };
}

export const removePurchase = (state, id) =>
  ({ ...state, purchases: state.purchases.filter(p => p.id !== id) });

export const purchaseTotal = purchase =>
  purchase.items.reduce((sum, i) => sum + (i.cents ?? 0) * i.qty, 0);

// Mais recente primeiro; no mesmo dia, a última guardada vem antes.
export const newestFirst = state =>
  [...state.purchases].reverse().sort((a, b) => b.date.localeCompare(a.date));

export function byMonth(state) {
  const months = [];
  for (const purchase of newestFirst(state)) {
    const month = purchase.date.slice(0, 7);
    if (months.at(-1)?.month !== month) months.push({ month, purchases: [], total: 0 });
    const group = months.at(-1);
    group.purchases.push(purchase);
    group.total += purchaseTotal(purchase);
  }
  return months;
}

export function recentMarkets(state, limit = 4) {
  const names = new Map();
  for (const { market } of newestFirst(state)) {
    const key = normalize(market);
    if (key && !names.has(key)) names.set(key, market);
  }
  return [...names.values()].slice(0, limit);
}

// Preços já pagos por um item, do mais recente ao mais antigo.
export function pricesOf(state, name) {
  const key = normalize(name);
  return newestFirst(state).flatMap(({ date, market, items }) => items
    .filter(i => i.cents !== null && normalize(i.name) === key)
    .map(i => ({ date, market, cents: i.cents })));
}

const average = prices => Math.round(prices.reduce((sum, p) => sum + p.cents, 0) / prices.length);

// Menor preço, média e mercado mais barato (só com dois ou mais mercados para comparar).
export function priceSummary(prices) {
  if (!prices.length) return null;
  const markets = new Map();
  for (const price of prices) {
    const key = normalize(price.market);
    if (key) markets.set(key, [...(markets.get(key) ?? []), price]);
  }
  const averages = [...markets.values()].map(list => ({ market: list[0].market, cents: average(list) }));
  return {
    lowest: prices.reduce((min, p) => (p.cents < min.cents ? p : min)),
    average: average(prices),
    cheapest: averages.length > 1 ? averages.reduce((min, m) => (m.cents < min.cents ? m : min)) : null,
  };
}

// Cópia em arquivo, para não perder o histórico ao apagar o app ou trocar de aparelho.
export const exportCopy = state =>
  JSON.stringify({ app: 'lista-mercado', purchases: state.purchases }, null, 2);

// Junta as compras da cópia às atuais, sem repetir. Devolve null se não for uma cópia.
export function importCopy(state, json) {
  let data;
  try { data = JSON.parse(json); } catch { return null; }
  if (data?.app !== 'lista-mercado' || !Array.isArray(data.purchases)) return null;
  const known = new Set(state.purchases.map(p => p.id));
  const added = readPurchases(data.purchases).filter(p => !known.has(p.id) && known.add(p.id));
  return { state: { ...state, purchases: [...state.purchases, ...added] }, added: added.length };
}
