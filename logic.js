import { CATALOG, AISLES } from './catalog.js';

export function normalize(text) {
  return String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export const emptyState = () => ({ items: [], history: {}, purchases: [] });

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function addItem(state, name) {
  const clean = String(name).trim();
  const key = normalize(clean);
  if (!clean) return state;
  const existing = state.items.find(i => normalize(i.name) === key);
  // Já está na lista: se estava em "Comprados", volta para a lista a comprar.
  if (existing) return existing.done ? toggleItem(state, existing.id) : state;
  return {
    ...state,
    items: [...state.items, { id: newId(), name: clean, done: false, qty: 1, cents: null, bulk: null }],
    history: { ...state.history, [key]: { ...state.history[key], name: clean } },
  };
}

export const removeItem = (state, id) =>
  ({ ...state, items: state.items.filter(i => i.id !== id) });

export const toggleItem = (state, id) =>
  ({ ...state, items: state.items.map(i => (i.id === id ? { ...i, done: !i.done } : i)) });

const update = (state, id, change) =>
  ({ ...state, items: state.items.map(i => (i.id === id ? { ...i, ...change } : i)) });

const validQty = qty => Number.isSafeInteger(qty) && qty >= 1;
const validCents = cents => Number.isSafeInteger(cents) && cents > 0;

export const setQty = (state, id, qty) => (validQty(qty) ? update(state, id, { qty }) : state);
// cents é o preço de uma unidade; null deixa o item sem preço.
export const setPrice = (state, id, cents) => update(state, id, { cents: validCents(cents) ? cents : null });

// Atacado: { cents, min } vale quando a quantidade chega a min.
const validBulk = bulk => isObject(bulk) && validCents(bulk.cents) && Number.isSafeInteger(bulk.min) && bulk.min > 1;
export const setBulk = (state, id, bulk) =>
  update(state, id, { bulk: validBulk(bulk) ? { cents: bulk.cents, min: bulk.min } : null });

export const usesBulk = item => item.bulk !== null && item.qty >= item.bulk.min;
// Preço de uma unidade na quantidade atual; null se não houver.
export const unitCents = item => (usesBulk(item) ? item.bulk.cents : item.cents);

export const total = state => state.items.reduce((sum, i) => sum + (unitCents(i) ?? 0) * i.qty, 0);
export const priced = state => state.items.filter(i => unitCents(i) !== null);

export const pending = state => state.items.filter(i => !i.done);
export const bought = state => state.items.filter(i => i.done);

// Adivinha o item enquanto se digita: primeiro o que já foi usado nesta lista,
// depois itens comuns de mercado. Quem começa com o texto digitado vem antes,
// depois quem tem uma palavra começando com ele, e por último quem só o contém;
// empatados, o nome mais curto (o mais provável) vem primeiro.
export function suggestions(state, typed, limit = 5, catalog = CATALOG) {
  const query = normalize(typed);
  if (!query) return [];
  const seen = new Set(state.items.map(i => normalize(i.name)));
  const candidates = [];
  const add = (name, source) => {
    const key = normalize(name);
    if (seen.has(key)) return;
    seen.add(key);
    const rank = key.startsWith(query) ? 0 : key.includes(' ' + query) ? 1 : key.includes(query) ? 2 : -1;
    if (rank >= 0) candidates.push({ name, rank, source, order: candidates.length });
  };
  Object.values(state.history).forEach(v => add(v.name, 0));
  catalog.forEach(name => add(name, 1));
  return candidates
    .sort((a, b) => a.rank - b.rank || a.source - b.source || a.name.length - b.name.length || a.order - b.order)
    .slice(0, limit)
    .map(c => c.name);
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

const validDate = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
  && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date);

// Compras guardadas (o formato está em purchases.js); o que estiver inválido fica de fora.
export const readPurchases = list => (Array.isArray(list) ? list : [])
  .filter(p => isObject(p) && typeof p.id === 'string' && validDate(p.date) && Array.isArray(p.items))
  .map(({ id, date, market, items }) => ({
    id, date,
    market: typeof market === 'string' ? market.trim() : '',
    items: items.filter(i => isObject(i) && typeof i.name === 'string' && i.name.trim())
      .map(({ name, qty, cents }) => ({ name, qty: validQty(qty) ? qty : 1, cents: validCents(cents) ? cents : null })),
  }))
  .filter(p => p.items.length);

export function loadState(json) {
  try {
    const data = JSON.parse(json);
    if (!isObject(data) || !Array.isArray(data.items)) return emptyState();
    const items = data.items
      .filter(i => isObject(i) && typeof i.id === 'string' && typeof i.name === 'string' && i.name.trim())
      .map(({ id, name, done, qty, cents, bulk }) => ({
        id, name, done: done === true,
        qty: validQty(qty) ? qty : 1,
        cents: validCents(cents) ? cents : null,
        bulk: validBulk(bulk) ? { cents: bulk.cents, min: bulk.min } : null,
      }));
    const history = Object.fromEntries(Object.entries(isObject(data.history) ? data.history : {})
      .filter(([, v]) => isObject(v) && typeof v.name === 'string')
      .map(([key, v]) => [key, AISLES.includes(v.aisle) ? { name: v.name, aisle: v.aisle } : { name: v.name }]));
    return { items, history, purchases: readPurchases(data.purchases) };
  } catch {
    return emptyState();
  }
}
