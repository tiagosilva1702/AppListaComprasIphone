export const CATEGORIES = [
  'Hortifrúti', 'Carnes', 'Frios e laticínios', 'Padaria', 'Mercearia',
  'Bebidas', 'Limpeza', 'Higiene', 'Outros',
];

const KEYWORDS = {
  'Hortifrúti': 'alface,tomate,cebola,alho,batata,cenoura,banana,maca,laranja,limao,mamao,melancia,melao,uva,abacate,abacaxi,manga,morango,pera,couve,brocolis,pimentao,pepino,abobora,abobrinha,beterraba,mandioca,cheiro verde,salsinha,cebolinha,coentro,repolho,chuchu',
  'Carnes': 'carne,frango,peixe,linguica,bife,costela,picanha,alcatra,patinho,acem,salsicha,bacon,tilapia,sardinha fresca',
  'Frios e laticínios': 'leite,queijo,iogurte,manteiga,margarina,presunto,mortadela,requeijao,ovo,creme de leite fresco,mussarela,peito de peru,sorvete',
  'Padaria': 'pao,paes,bolo,torrada,biscoito de polvilho',
  'Mercearia': 'arroz,feijao,macarrao,oleo,azeite,acucar,sal,cafe,farinha,fuba,molho,extrato de tomate,biscoito,bolacha,leite condensado,creme de leite,leite em po,milho,ervilha,atum,sardinha,vinagre,maionese,ketchup,mostarda,achocolatado,aveia,granola,chocolate',
  'Bebidas': 'agua,suco,refrigerante,cerveja,vinho,cha,energetico,agua de coco',
  'Limpeza': 'sabao,detergente,amaciante,agua sanitaria,desinfetante,esponja,palha de aco,saco de lixo,papel toalha,limpador,multiuso,alvejante,vassoura',
  'Higiene': 'sabonete,shampoo,xampu,condicionador,pasta de dente,creme dental,escova de dente,desodorante,papel higienico,absorvente,fralda,fio dental,cotonete',
};

export function normalize(text) {
  return String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

const RULES = Object.entries(KEYWORDS)
  .flatMap(([category, list]) => list.split(',').map(word => ({ word, category })));

// Em português o produto vem antes do sabor ("suco de laranja"): vence a palavra
// que aparece primeiro e, no empate, a mais longa ("leite condensado" x "leite").
export function guessCategory(name) {
  const text = ` ${normalize(name)} `;
  let best = null;
  for (const { word, category } of RULES) {
    const found = [` ${word} `, ` ${word}s `].map(w => text.indexOf(w)).filter(at => at >= 0);
    if (!found.length) continue;
    const at = Math.min(...found);
    if (!best || at < best.at || (at === best.at && word.length > best.length)) {
      best = { at, length: word.length, category };
    }
  }
  return best ? best.category : 'Outros';
}

export function parsePrice(text) {
  const clean = String(text).replace(/R\$|\s/g, '');
  const plain = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  return /^\d+(\.\d+)?$/.test(plain) ? Math.round(Number(plain) * 100) / 100 : null;
}

export const emptyState = () => ({ items: [], history: {} });

const remember = (history, item) =>
  ({ ...history, [normalize(item.name)]: { name: item.name, category: item.category } });

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function addItem(state, name, qty = 1) {
  const clean = String(name).trim();
  if (!clean) return state;
  const key = normalize(clean);
  const amount = qty > 0 ? qty : 1;
  const existing = state.items.find(i => normalize(i.name) === key);
  if (existing) {
    return updateItem(state, existing.id, { done: false, qty: amount > 1 ? amount : existing.qty });
  }
  const category = Object.hasOwn(state.history, key) ? state.history[key].category : guessCategory(clean);
  const item = { id: newId(), name: clean, qty: amount, price: null, category, done: false };
  return { items: [...state.items, item], history: remember(state.history, item) };
}

export function updateItem(state, id, patch) {
  let history = state.history;
  const items = state.items.map(item => {
    if (item.id !== id) return item;
    const next = { ...item, ...patch };
    next.name = String(next.name).trim() || item.name;
    if (!(next.qty > 0)) next.qty = item.qty;
    if ('category' in patch || 'name' in patch) history = remember(history, next);
    return next;
  });
  return { items, history };
}

export const toggleItem = (state, id) =>
  ({ ...state, items: state.items.map(i => (i.id === id ? { ...i, done: !i.done } : i)) });

export const removeItem = (state, id) =>
  ({ ...state, items: state.items.filter(i => i.id !== id) });

export const finishShopping = state =>
  ({ ...state, items: state.items.filter(i => !i.done) });

export function groupItems(state) {
  const groups = CATEGORIES.map(category =>
    ({ category, items: state.items.filter(i => !i.done && i.category === category) }));
  groups.push({ category: 'Comprados', items: state.items.filter(i => i.done) });
  return groups.filter(g => g.items.length);
}

export function cartTotal(state) {
  const cents = state.items
    .filter(i => i.done && i.price !== null)
    .reduce((sum, i) => sum + Math.round(i.price * 100 * i.qty), 0);
  return cents / 100;
}

export function suggestions(state, typed, limit = 5) {
  const query = normalize(typed);
  if (!query) return [];
  const listed = new Set(state.items.filter(i => !i.done).map(i => normalize(i.name)));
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
      .map(i => ({
        id: i.id,
        name: i.name,
        qty: i.qty > 0 ? Number(i.qty) : 1,
        price: typeof i.price === 'number' && i.price >= 0 ? i.price : null,
        category: CATEGORIES.includes(i.category) ? i.category : 'Outros',
        done: i.done === true,
      }));
    const history = Object.fromEntries(Object.entries(isObject(data.history) ? data.history : {})
      .filter(([, v]) => isObject(v) && typeof v.name === 'string' && CATEGORIES.includes(v.category)));
    return { items, history };
  } catch {
    return emptyState();
  }
}
