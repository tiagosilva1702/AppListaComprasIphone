import { addItem, removeItem, suggestions, loadState } from './logic.js';

const KEY = 'lista-mercado:v1';
const $ = id => document.getElementById(id);

function read() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

let state = loadState(read());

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
  const li = el('li');
  const remove = el('button', 'remove', '✕');
  remove.setAttribute('aria-label', `Remover ${item.name}`);
  remove.onclick = () => commit(removeItem(state, item.id));
  li.append(el('span', 'item', item.name), remove);
  return li;
}

function render() {
  const ul = el('ul');
  ul.append(...state.items.map(row));
  $('list').replaceChildren(state.items.length ? ul : el('p', 'empty', 'Sua lista está vazia.'));
}

$('add').addEventListener('submit', event => {
  event.preventDefault();
  commit(addItem(state, $('name').value));
  $('add').reset();
  $('suggestions').replaceChildren();
  $('name').focus();
});

$('name').addEventListener('input', () => {
  $('suggestions').replaceChildren(...suggestions(state, $('name').value).map(name => new Option(name)));
});

render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
