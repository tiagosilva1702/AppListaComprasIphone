import { CATEGORIES, addItem, updateItem, toggleItem, removeItem, finishShopping,
  groupItems, cartTotal, suggestions, parsePrice, loadState } from './logic.js';

const KEY = 'lista-mercado:v1';
const $ = id => document.getElementById(id);
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const number = new Intl.NumberFormat('pt-BR');

function read() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

let state = loadState(read());
let editing = null;

function commit(next) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    $('warning').hidden = true;
  } catch {
    $('warning').hidden = false;
  }
  render();
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function row(item) {
  const li = el('li', item.done ? 'done' : '');
  const main = el('button', 'item');
  main.setAttribute('aria-pressed', String(item.done));
  const text = el('span');
  text.append(el('span', 'label', item.name));
  const detail = [
    item.qty !== 1 && `Qtd: ${number.format(item.qty)}`,
    item.price !== null && money.format(item.price),
  ].filter(Boolean).join(' · ');
  if (detail) text.append(el('span', 'detail', detail));
  main.append(el('span', 'check', item.done ? '✓' : ''), text);
  main.onclick = () => commit(toggleItem(state, item.id));
  const more = el('button', 'more', '⋯');
  more.setAttribute('aria-label', `Editar ${item.name}`);
  more.onclick = () => openEditor(item);
  li.append(main, more);
  return li;
}

function render() {
  const sections = groupItems(state).map(group => {
    const section = el('section');
    const ul = el('ul');
    ul.append(...group.items.map(row));
    section.append(el('h2', '', group.category), ul);
    return section;
  });
  $('list').replaceChildren(...(sections.length ? sections : [el('p', 'empty', 'Sua lista está vazia.')]));
  $('total').textContent = money.format(cartTotal(state));
  $('finish').disabled = !state.items.some(i => i.done);
}

function openEditor(item) {
  editing = item.id;
  $('edit-name').value = item.name;
  $('edit-qty').value = item.qty;
  $('edit-price').value = item.price === null ? '' : item.price.toFixed(2).replace('.', ',');
  $('edit-category').value = item.category;
  $('editor').returnValue = '';
  $('editor').showModal();
}

$('edit-category').append(...CATEGORIES.map(c => new Option(c)));

// Enter no formulário deve salvar, não acionar o primeiro botão (Excluir).
$('editor').querySelector('form').addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.tagName === 'INPUT') {
    event.preventDefault();
    $('editor').close('save');
  }
});

$('editor').addEventListener('close', () => {
  const action = $('editor').returnValue;
  const item = state.items.find(i => i.id === editing);
  if (!item) return;
  if (action === 'delete') commit(removeItem(state, editing));
  if (action !== 'save') return;
  const patch = {
    name: $('edit-name').value,
    qty: Number($('edit-qty').value),
    price: parsePrice($('edit-price').value),
  };
  // Só grava o setor se ele foi trocado, para não sobrescrever o histórico à toa.
  if ($('edit-category').value !== item.category) patch.category = $('edit-category').value;
  commit(updateItem(state, editing, patch));
});

$('add').addEventListener('submit', event => {
  event.preventDefault();
  commit(addItem(state, $('name').value, Number($('qty').value) || 1));
  $('add').reset();
  $('suggestions').replaceChildren();
  $('name').focus();
});

$('name').addEventListener('input', () => {
  $('suggestions').replaceChildren(...suggestions(state, $('name').value).map(name => new Option(name)));
});

$('finish').addEventListener('click', () => {
  if (confirm('Remover os itens comprados da lista?')) commit(finishShopping(state));
});

render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
