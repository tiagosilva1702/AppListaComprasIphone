import { unitCents } from './logic.js';
import { pricesOf, priceSummary, byMonth, purchaseTotal } from './purchases.js';
import { formatPrice } from './price.js';
import { AISLES } from './catalog.js';
import { aisleOf } from './aisles.js';
import { el } from './dom.js';

const toDate = iso => {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
};
const capital = text => text[0].toUpperCase() + text.slice(1);

export const today = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};
export const fullDate = iso => iso.split('-').reverse().join('/');
// "12/12", ou "12/12/2025" quando é de outro ano.
export const shortDate = iso => (iso.slice(0, 4) === today().slice(0, 4) ? fullDate(iso).slice(0, 5) : fullDate(iso));

const monthName = month => {
  const name = capital(toDate(`${month}-01`).toLocaleDateString('pt-BR', { month: 'long' }));
  return month.slice(0, 4) === today().slice(0, 4) ? name : `${name} de ${month.slice(0, 4)}`;
};
const weekday = iso => capital(toDate(iso).toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', ''));

// Diferença para um preço de referência: vermelho se subiu, verde se caiu.
function difference(cents, reference, more, less, same) {
  const change = cents - reference;
  if (!change) return el('div', 'compare', same);
  return el('div', `compare ${change > 0 ? 'up' : 'down'}`,
    `${change > 0 ? '↑' : '↓'} ${formatPrice(Math.abs(change))} ${change > 0 ? more : less}`);
}

const versusLast = (cents, last) => {
  const when = shortDate(last.date);
  return difference(cents, last.cents, `mais caro que em ${when}`, `mais barato que em ${when}`, `Mesmo preço de ${when}`);
};

// Linha da lista: compara o preço de uma unidade com o da última compra.
export function comparison(state, item) {
  const [last] = pricesOf(state, item.name);
  const cents = unitCents(item);
  if (!last) {
    const none = el('div', 'compare');
    none.hidden = true;
    return none;
  }
  if (cents === null) return el('div', 'compare', `Última vez: ${formatPrice(last.cents)} em ${shortDate(last.date)}`);
  return versusLast(cents, last);
}

export function line(title, detail, value, onclick) {
  const li = el('li');
  const row = el(onclick ? 'button' : 'div', 'line');
  const text = el('span', 'line-text', title);
  if (detail) text.append(el('small', '', detail));
  row.append(text, el('strong', '', value));
  if (onclick) {
    row.append(el('span', 'arrow', '›'));
    row.onclick = onclick;
  }
  li.append(row);
  return li;
}

export function itemLines(items) {
  return items.map(i => line(i.name, i.cents === null ? `${i.qty} un.` : `${i.qty} × ${formatPrice(i.cents)}`,
    i.cents === null ? 'sem preço' : formatPrice(i.cents * i.qty)));
}

export function totalLine(items) {
  const li = line('Total da compra', '', formatPrice(purchaseTotal({ items })));
  li.className = 'sum';
  return li;
}

function list(lines) {
  const ul = el('ul');
  ul.append(...lines);
  return ul;
}

function card(label, value, ...details) {
  const node = el('div', 'card');
  node.append(el('small', '', label), el('strong', '', value), ...details);
  return node;
}

// Corredor do item; a escolha fica guardada para as próximas compras.
function aislePicker(state, item, onAisle) {
  const label = el('label', 'aisle', 'Corredor');
  const select = el('select');
  const current = aisleOf(state, item.name);
  select.append(...AISLES.map(aisle => {
    const option = el('option', '', aisle);
    option.selected = aisle === current;
    return option;
  }));
  select.onchange = () => onAisle(select.value);
  label.append(select);
  return label;
}

export function itemPage(state, item, onAisle) {
  const prices = pricesOf(state, item.name);
  const summary = priceSummary(prices);
  const cents = unitCents(item);
  const nodes = [aislePicker(state, item, onAisle)];
  if (cents !== null) {
    const now = card('Preço de hoje', formatPrice(cents));
    now.classList.add('now');
    if (summary) {
      now.append(versusLast(cents, prices[0]),
        difference(cents, summary.average, 'acima da média', 'abaixo da média', 'Igual à média'));
    }
    nodes.push(now);
  }
  if (!summary) {
    return [...nodes, el('p', 'empty', 'Ainda não há preços anteriores. Eles aparecem aqui depois que você finaliza uma compra com este item.')];
  }
  const pair = el('div', 'pair');
  pair.append(
    card('Menor preço', formatPrice(summary.lowest.cents), el('small', '', `em ${shortDate(summary.lowest.date)}`)),
    card('Preço médio', formatPrice(summary.average), el('small', '', `em ${prices.length} ${prices.length === 1 ? 'compra' : 'compras'}`)));
  nodes.push(pair);
  if (summary.cheapest) {
    nodes.push(card('Mercado mais barato', summary.cheapest.market,
      el('small', '', `média de ${formatPrice(summary.cheapest.cents)}`)));
  }
  nodes.push(el('h2', '', 'Preços anteriores'),
    list(prices.map(p => {
      const li = line(fullDate(p.date), p.market, formatPrice(p.cents));
      if (p === summary.lowest) li.querySelector('.line-text').firstChild.after(el('span', 'tag', 'menor preço'));
      return li;
    })));
  return nodes;
}

const countItems = count => `${count} ${count === 1 ? 'item' : 'itens'}`;

export function purchasesPage(state, open) {
  if (!state.purchases.length) {
    return [el('p', 'empty', 'Nenhuma compra guardada. Marque os itens comprados na lista e toque em "Finalizar compra".')];
  }
  return byMonth(state).flatMap(({ month, purchases, total }) => {
    const head = el('div', 'month');
    head.append(el('h2', '', monthName(month)), el('small', '', `${formatPrice(total)} no mês`));
    return [head, list(purchases.map(p => line(`${weekday(p.date)}, ${shortDate(p.date)}`,
      [p.market, countItems(p.items.length)].filter(Boolean).join(', '),
      formatPrice(purchaseTotal(p)), () => open(p))))];
  });
}

export function purchasePage(purchase, remove) {
  const button = el('button', 'danger', 'Apagar compra');
  button.onclick = remove;
  return [
    el('p', 'subtitle', [weekday(purchase.date), purchase.market].filter(Boolean).join(', ')),
    list([...itemLines(purchase.items), totalLine(purchase.items)]),
    button,
  ];
}
