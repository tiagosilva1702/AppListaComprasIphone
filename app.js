import {
  addItem, removeItem, toggleItem, setQty, setPrice, setBulk, usesBulk, unitCents, total, priced, pending, bought, suggestions, loadState,
} from './logic.js';
import { parsePrice, formatPrice } from './price.js';
import { downloadReader, readTag, toCanvas } from './reader.js';
import { finishPurchase, removePurchase, recentMarkets, exportCopy, importCopy } from './purchases.js';
import { comparison, itemPage, purchasesPage, purchasePage, itemLines, totalLine, today, fullDate } from './pages.js';
import { byAisle, setAisle } from './aisles.js';
import { el } from './dom.js';

const KEY = 'lista-mercado:v1';
const $ = id => document.getElementById(id);

function read() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

let state = loadState(read());

function save(next) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    $('warning').hidden = true;
  } catch {
    $('warning').hidden = false;
  }
  renderTotal();
}

function commit(next) {
  save(next);
  render();
}

function row(item) {
  const li = el('li', item.done ? 'done' : '');
  const label = el('label', 'check');
  const box = el('input');
  box.type = 'checkbox';
  box.checked = item.done;
  box.onchange = () => commit(toggleItem(state, item.id));
  box.setAttribute('aria-label', `Marcar ${item.name} como comprado`);
  label.append(box);
  const name = el('button', 'item');
  name.append(el('span', 'name', item.name), el('span', 'arrow', '›'));
  name.setAttribute('aria-label', `Ver os preços de ${item.name}`);
  name.onclick = () => showItem(item.id);
  const remove = el('button', 'remove', '✕');
  remove.setAttribute('aria-label', `Remover ${item.name}`);
  remove.onclick = () => commit(removeItem(state, item.id));
  const camera = el('button', 'camera');
  camera.innerHTML = CAMERA_ICON;
  camera.setAttribute('aria-label', `Fotografar o preço de ${item.name}`);
  camera.onclick = () => takePhoto(item.id);
  const details = el('div', 'details');
  details.append(stepper(item), price(item));
  if (item.bulk) {
    details.append(el('div', 'note', usesBulk(item)
      ? `Preço de atacado, a partir de ${item.bulk.min} un.`
      : `Atacado: ${formatPrice(item.bulk.cents)} a partir de ${item.bulk.min} un.`));
  }
  details.append(comparison(state, item));
  li.append(label, name, camera, remove, details);
  return li;
}

const CAMERA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h3.2L9 5h6l1.8 2.5H20A1.5 1.5 0 0 1 21.5 9v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5z"/><circle cx="12" cy="13" r="3.7"/></svg>';

function stepper(item) {
  const wrap = el('div', 'stepper');
  const step = (text, label, qty) => {
    const button = el('button', '', text);
    button.setAttribute('aria-label', `${label} ${item.name}`);
    button.disabled = qty < 1;
    button.onclick = () => commit(setQty(state, item.id, qty));
    return button;
  };
  const count = el('span', '', String(item.qty));
  count.setAttribute('aria-label', `Quantidade: ${item.qty}`);
  wrap.append(step('−', 'Diminuir', item.qty - 1), count, step('+', 'Aumentar', item.qty + 1));
  return wrap;
}

function price(item) {
  const wrap = el('div', 'price');
  const unit = unitCents(item);
  const known = unit !== null;
  if (known && item.qty > 1) wrap.append(el('small', '', `${item.qty} × ${formatPrice(unit)}`));
  const edit = el('button', known ? 'edit' : 'edit missing', known ? formatPrice(unit * item.qty) : 'digitar preço');
  edit.setAttribute('aria-label', known
    ? `Editar o preço de ${item.name}: ${formatPrice(unit)}` : `Digitar o preço de ${item.name}`);
  edit.onclick = () => editPrice(item.id, wrap);
  wrap.append(edit);
  return wrap;
}

const find = id => state.items.find(i => i.id === id);
const asTyped = cents => (cents === null ? '' : (cents / 100).toFixed(2).replace('.', ','));

// Campo aberto na própria linha. Cada tecla já é salva, sem redesenhar a lista:
// assim, tocar em outro botão com o campo aberto não perde nem o preço nem o toque.
let editor = null;

function editPrice(id, wrap) {
  const item = find(id);
  const bulk = usesBulk(item) ? item.bulk : null; // edita o preço que está valendo
  const input = el('input', 'editor');
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.placeholder = '0,00';
  input.value = asTyped(unitCents(item));
  input.setAttribute('aria-label', `Preço de uma unidade de ${item.name}`);
  input.oninput = () => {
    const cents = parsePrice(input.value);
    save(bulk ? setBulk(state, id, { cents, min: bulk.min }) : setPrice(state, id, cents));
  };
  input.onkeydown = event => { if (event.key === 'Enter') input.blur(); };
  input.onblur = () => {
    editor = null;
    const current = find(id);
    wrap.closest('.details').querySelector('.compare').replaceWith(comparison(state, current));
    wrap.replaceWith(price(current));
  };
  wrap.replaceChildren(...(item.qty > 1 ? [el('small', '', `${item.qty} ×`)] : []), input);
  editor = input;
  input.focus();
  input.select();
}

function renderTotal() {
  const count = state.items.length;
  $('total').hidden = !count;
  $('sum').textContent = formatPrice(total(state));
  $('priced').textContent = `${priced(state).length} de ${count} ${count === 1 ? 'item' : 'itens'} com preço`;
}

const rows = items => {
  const ul = el('ul');
  ul.append(...items.map(row));
  return ul;
};

// A comprar: um bloco por corredor, na ordem do mercado.
const aisles = items => byAisle(state, items).flatMap(group => [el('h3', '', group.aisle), rows(group.items)]);

function section(title, items, emptyText, blocks = list => [rows(list)]) {
  const wrap = el('section');
  wrap.append(el('h2', '', `${title} (${items.length})`));
  if (items.length) {
    wrap.append(...blocks(items));
  } else {
    wrap.append(el('p', 'empty', emptyText));
  }
  return wrap;
}

function render() {
  if (editor) editor.onblur = null;
  editor = null;
  if (!state.items.length) {
    $('list').replaceChildren(el('p', 'empty', 'Sua lista está vazia.'));
    return;
  }
  $('list').replaceChildren(
    section('A comprar', pending(state), 'Tudo comprado.', aisles),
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

// Foto do preço: a câmera abre, o app lê o valor e a pessoa confere antes de usar.
let target = null; // item que está sendo fotografado
let shooting = false;
let photoCount = 0;

function takePhoto(id) {
  target = id;
  shooting = true;
  $('camera').value = '';
  $('camera').click();
}

$('camera').addEventListener('cancel', () => { shooting = false; });

$('camera').addEventListener('change', async () => {
  shooting = false;
  const [file] = $('camera').files;
  const item = find(target);
  if (!file || !item) return;
  const current = ++photoCount;
  const isCurrent = () => current === photoCount && $('sheet').open;

  $('sheet-title').textContent = `Preço de ${item.name}`;
  $('photo').replaceChildren();
  $('read').value = '';
  $('others').replaceChildren();
  $('bulk').hidden = true;
  $('bulk-price').value = $('bulk-min').value = '';
  $('status').textContent = 'Lendo o preço na foto…';
  $('use').disabled = true;
  if (!$('sheet').open) $('sheet').showModal();

  let message;
  try {
    const canvas = await toCanvas(file);
    if (!isCurrent()) return;
    $('photo').replaceChildren(canvas);
    const { prices, minimum } = await readTag(canvas);
    if (!isCurrent()) return;
    if (prices.length) {
      const [first] = prices;
      $('photo').append(mark(first.box, canvas));
      // Se a pessoa já começou a digitar, o que ela digitou vale mais.
      if (!$('read').value) $('read').value = asTyped(first.cents);
      $('others').replaceChildren(...(prices.length > 1 ? prices.map(p => choice(p, canvas)) : []));
      const bulk = prices.slice(1).find(p => p.label === 'Atacado');
      if (bulk) {
        $('bulk').hidden = false;
        $('bulk-price').value = asTyped(bulk.cents);
        $('bulk-min').value = minimum ?? '';
      }
      message = `Preço${first.label ? ` de ${first.label.toLowerCase()}` : ''} lido na foto. Corrija se precisar.`;
    } else {
      message = 'Não encontrei o preço. Digite o valor ou tire outra foto.';
    }
  } catch {
    if (!isCurrent()) return;
    message = 'Não foi possível ler a foto. Digite o valor.';
  }
  $('status').textContent = message;
  $('use').disabled = parsePrice($('read').value) === null;
});

// Um botão por preço lido; o toque troca o preço que vai para o item.
function choice({ cents, label, box }, canvas) {
  const button = el('button', 'hint', `${label ? `${label} ` : ''}${formatPrice(cents)}`);
  button.type = 'button';
  button.onclick = () => {
    $('read').value = asTyped(cents);
    $('use').disabled = false;
    $('photo').querySelector('.mark')?.remove();
    $('photo').append(mark(box, canvas));
  };
  return button;
}

function mark(box, canvas) {
  const node = el('div', 'mark');
  const percent = (value, size) => `${(value / size) * 100}%`;
  node.style.left = percent(box.x0, canvas.width);
  node.style.top = percent(box.y0, canvas.height);
  node.style.width = percent(box.x1 - box.x0, canvas.width);
  node.style.height = percent(box.y1 - box.y0, canvas.height);
  return node;
}

$('read').addEventListener('input', () => { $('use').disabled = parsePrice($('read').value) === null; });
$('retake').addEventListener('click', () => takePhoto(target));
$('cancel').addEventListener('click', () => $('sheet').close());
$('sheet').addEventListener('close', () => $('photo').replaceChildren());
$('confirm').addEventListener('submit', event => {
  event.preventDefault();
  const cents = parsePrice($('read').value);
  if (cents === null) return;
  // Sem preço de atacado ou sem quantidade mínima, vale só o preço normal.
  const bulk = $('bulk').hidden ? null
    : { cents: parsePrice($('bulk-price').value), min: Number($('bulk-min').value) };
  $('sheet').close();
  commit(setBulk(setPrice(state, target, cents), target, bulk));
});

// Finalizar compra: confere data, mercado e itens marcados antes de guardar.
$('finish').addEventListener('click', () => {
  const items = bought(state).map(i => ({ name: i.name, qty: i.qty, cents: unitCents(i) }));
  const left = pending(state).length;
  $('date').value = $('date').max = today();
  $('market').value = '';
  $('markets').replaceChildren(...recentMarkets(state).map(market => {
    const chip = el('button', 'hint', market);
    chip.type = 'button';
    chip.onclick = () => { $('market').value = market; };
    return chip;
  }));
  $('finish-items').replaceChildren(...(items.length ? [...itemLines(items), totalLine(items)] : []));
  $('finish-note').textContent = !items.length ? 'Marque na lista os itens que você comprou antes de finalizar.'
    : left === 1 ? 'O item não marcado continua na lista.'
    : left ? `Os ${left} itens não marcados continuam na lista.` : '';
  $('save').disabled = !items.length;
  $('finish-sheet').showModal();
});
$('finish-cancel').addEventListener('click', () => $('finish-sheet').close());
$('finish-form').addEventListener('submit', event => {
  event.preventDefault();
  commit(finishPurchase(state, { date: $('date').value, market: $('market').value }));
  $('finish-sheet').close();
  if ($('warning').hidden) showPurchases(); // se não salvou, o aviso da lista precisa aparecer
});

// Telas do histórico, abertas por cima da lista.
let goBack = () => {};

function showPage(title, nodes, backText, back) {
  $('page-title').textContent = title;
  $('page-body').replaceChildren(...nodes);
  $('back').textContent = `‹ ${backText}`;
  goBack = back;
  $('copy').hidden = true;
  $('copy-status').textContent = '';
  if (!$('page').open) $('page').showModal();
  $('page').scrollTop = 0;
}

const closePage = () => $('page').close();

function showItem(id) {
  const item = find(id);
  showPage(item.name, itemPage(state, item, aisle => commit(setAisle(state, item.name, aisle))), 'Lista', closePage);
}

function showPurchases() {
  showPage('Compras passadas', purchasesPage(state, showPurchase), 'Lista', closePage);
  $('copy').hidden = false;
  $('export').hidden = !state.purchases.length;
}

function showPurchase(purchase) {
  showPage(`Compra de ${fullDate(purchase.date)}`, purchasePage(purchase, () => {
    if (!confirm('Apagar esta compra do histórico? Não dá para desfazer.')) return;
    commit(removePurchase(state, purchase.id));
    showPurchases();
  }), 'Compras passadas', showPurchases);
}

$('history').addEventListener('click', showPurchases);
$('back').addEventListener('click', () => goBack());
$('page').addEventListener('cancel', event => {
  if (event.target !== $('page')) return; // cancelar a escolha do arquivo não fecha a tela
  event.preventDefault();
  goBack();
});

$('export').addEventListener('click', async () => {
  const file = new File([exportCopy(state)], `lista-mercado-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return; // a pessoa fechou o menu de compartilhar
    }
  }
  const link = el('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
});

$('restore').addEventListener('click', () => {
  $('copy-file').value = '';
  $('copy-file').click();
});
$('copy-file').addEventListener('change', async () => {
  const [file] = $('copy-file').files;
  if (!file) return;
  const result = importCopy(state, await file.text().catch(() => ''));
  if (result) commit(result.state);
  showPurchases();
  $('copy-status').textContent = !result ? 'Esse arquivo não é uma cópia do histórico.'
    : !$('warning').hidden ? 'Não foi possível salvar as compras da cópia neste aparelho.'
    : !result.added ? 'As compras dessa cópia já estavam aqui.'
    : result.added === 1 ? '1 compra restaurada.' : `${result.added} compras restauradas.`;
});

render();
renderTotal();

// Ao abrir o app, ou voltar para ele, o campo já fica pronto para adicionar.
// Voltar da câmera não conta: o foco fica na conferência do preço.
$('name').focus();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !shooting && !['sheet', 'finish-sheet', 'page'].some(id => $(id).open)) $('name').focus();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  downloadReader().catch(() => {}); // sem sinal, tenta de novo na próxima abertura
}
