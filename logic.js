export function normalize(text) {
  return String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export const emptyState = () => ({ items: [], history: {} });

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function addItem(state, name) {
  const clean = String(name).trim();
  const key = normalize(clean);
  if (!clean || state.items.some(i => normalize(i.name) === key)) return state;
  return {
    items: [...state.items, { id: newId(), name: clean }],
    history: { ...state.history, [key]: { name: clean } },
  };
}

export const removeItem = (state, id) =>
  ({ ...state, items: state.items.filter(i => i.id !== id) });

export function suggestions(state, typed, limit = 5) {
  const query = normalize(typed);
  if (!query) return [];
  const listed = new Set(state.items.map(i => normalize(i.name)));
  return Object.entries(state.history)
    .filter(([key]) => key.includes(query) && !listed.has(key))
    .slice(0, limit)
    .map(([, value]) => value.name);
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export function loadState(json) {
  try {
    const data = JSON.parse(json);
    if (!isObject(data) || !Array.isArray(data.items)) return emptyState();
    const items = data.items
      .filter(i => isObject(i) && typeof i.id === 'string' && typeof i.name === 'string' && i.name.trim())
      .map(({ id, name }) => ({ id, name }));
    const history = Object.fromEntries(Object.entries(isObject(data.history) ? data.history : {})
      .filter(([, v]) => isObject(v) && typeof v.name === 'string')
      .map(([key, v]) => [key, { name: v.name }]));
    return { items, history };
  } catch {
    return emptyState();
  }
}
