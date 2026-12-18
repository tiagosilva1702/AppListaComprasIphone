import { CATALOG } from './catalog.js';

export function normalize(text) {
  return String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export const emptyState = () => ({ items: [], history: {} });

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function addItem(state, name) {
  const clean = String(name).trim();
  const key = normalize(clean);
  if (!clean) return state;
  const existing = state.items.find(i => normalize(i.name) === key);
  // Já está na lista: se estava em "Comprados", volta para a lista a comprar.
  if (existing) return existing.done ? toggleItem(state, existing.id) : state;
  return {
    items: [...state.items, { id: newId(), name: clean, done: false }],
    history: { ...state.history, [key]: { name: clean } },
  };
}

export const removeItem = (state, id) =>
  ({ ...state, items: state.items.filter(i => i.id !== id) });

export const toggleItem = (state, id) =>
  ({ ...state, items: state.items.map(i => (i.id === id ? { ...i, done: !i.done } : i)) });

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

export function loadState(json) {
  try {
    const data = JSON.parse(json);
    if (!isObject(data) || !Array.isArray(data.items)) return emptyState();
    const items = data.items
      .filter(i => isObject(i) && typeof i.id === 'string' && typeof i.name === 'string' && i.name.trim())
      .map(({ id, name, done }) => ({ id, name, done: done === true }));
    const history = Object.fromEntries(Object.entries(isObject(data.history) ? data.history : {})
      .filter(([, v]) => isObject(v) && typeof v.name === 'string')
      .map(([key, v]) => [key, { name: v.name }]));
    return { items, history };
  } catch {
    return emptyState();
  }
}
