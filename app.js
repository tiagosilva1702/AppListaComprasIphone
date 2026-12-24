import { addItem, removeItem, toggleItem, pending, bought, suggestions, loadState } from './logic.js';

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
  const li = el('li', item.done ? 'done' : '');
  const label = el('label', 'check');
  const box = el('input');
  box.type = 'checkbox';
  box.checked = item.done;
  box.onchange = () => commit(toggleItem(state, item.id));
  label.append(box, el('span', 'item', item.name));
  const remove = el('button', 'remove', '✕');
  remove.setAttribute('aria-label', `Remover ${item.name}`);
  remove.onclick = () => commit(removeItem(state, item.id));
  li.append(label, remove);
  return li;
}

function section(title, items, emptyText) {
  const wrap = el('section');
  wrap.append(el('h2', '', `${title} (${items.length})`));
  if (items.length) {
    const ul = el('ul');
    ul.append(...items.map(row));
    wrap.append(ul);
  } else {
    wrap.append(el('p', 'empty', emptyText));
  }
  return wrap;
}

function render() {
  if (!state.items.length) {
    $('list').replaceChildren(el('p', 'empty', 'Sua lista está vazia.'));
    return;
  }
  $('list').replaceChildren(
    section('A comprar', pending(state), 'Tudo comprado.'),
    section('Comprados', bought(state), 'Marque um item para movê-lo para cá.'),
  );
}

$('add').addEventListener('submit', event => {
  event.preventDefault();
  commit(addItem(state, $('name').value));
  $('add').reset();
  showHints();
  $('name').focus();
});

// No teclado do iPhone, a tecla Enter/Concluído pode só fechar o teclado ou
// escolher uma sugestão; aqui ela sempre adiciona o item e mantém o teclado aberto.
$('name').addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  $('add').requestSubmit();
});

// Sugestões que aparecem enquanto se digita; um toque adiciona o item na hora.
function showHints() {
  const chips = suggestions(state, $('name').value).map(name => {
    const chip = el('button', 'hint', name);
    chip.type = 'button';
    // Impede que o campo perca o foco, para o teclado do iPhone não fechar.
    chip.addEventListener('pointerdown', event => event.preventDefault());
    chip.onclick = () => {
      commit(addItem(state, name));
      $('add').reset();
      showHints();
      $('name').focus();
    };
    return chip;
  });
  $('hints').replaceChildren(...chips);
}

$('name').addEventListener('input', showHints);

render();

// Ao abrir o app, ou voltar para ele, o campo já fica pronto para adicionar.
$('name').focus();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') $('name').focus();
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
