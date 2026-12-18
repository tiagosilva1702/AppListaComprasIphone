# Lista de Mercado Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App web instalável no iPhone para a lista de mercado pessoal, funcionando sem internet.

**Architecture:** `logic.js` contém funções puras sobre o estado (testadas no Node); `app.js` desenha a tela e grava em localStorage; `sw.js` guarda os arquivos para uso offline.

**Tech Stack:** HTML, CSS, JavaScript (módulos ES), sem dependências; testes com `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-17-lista-mercado-design.md`

## Global Constraints

- Raiz do projeto: `lista-mercado/` (os caminhos abaixo são relativos a ela).
- Interface em português do Brasil; modo claro e escuro seguem o sistema.
- Sem dependências, sem contas, sem sincronização, uma lista só.
- Caminhos de arquivos sempre relativos (`./`), para hospedar em subpasta.
- Alvos de toque de no mínimo 44px; fonte base de no mínimo 17px.
- Não publicar sem autorização do usuário.

## Review Focus

- Preço digitado com vírgula ("5,49") vale 5.49; texto inválido ou negativo vira "sem preço" (Task 1).
- Dados salvos corrompidos ou ilegíveis: o app abre com lista vazia em vez de quebrar (Task 1).
- Nome vazio é ignorado; nome repetido (sem diferenciar maiúsculas e acentos) reativa o item em vez de duplicar (Task 1).
- Nome com `<` ou `&` aparece como texto, nunca como HTML (Task 2).
- Total com centavos não acumula erro de ponto flutuante (Task 1).

---

### Task 1: Lógica da lista

**Files:**
- Create: `logic.js`, `package.json` (`"type": "module"`)
- Test: `tests/logic.test.js`

**Interfaces (Produces):**
- `State = { items: Item[], history: {[key]: {name, category}} }`
- `Item = { id: string, name: string, qty: number, price: number|null, category: string, done: boolean }`
- `CATEGORIES: string[]` = Hortifrúti, Carnes, Frios e laticínios, Padaria, Mercearia, Bebidas, Limpeza, Higiene, Outros
- `emptyState(): State`
- `normalize(text): string` (minúsculas, sem acentos, sem espaços nas pontas)
- `guessCategory(name): string`
- `parsePrice(text): number|null`
- `addItem(state, name, qty = 1): State`
- `updateItem(state, id, patch): State` (mudar `category` atualiza o histórico)
- `toggleItem(state, id)`, `removeItem(state, id)`, `finishShopping(state): State`
- `groupItems(state): {category, items}[]` (ordem de CATEGORIES; comprados ficam em um grupo final "Comprados")
- `cartTotal(state): number`
- `suggestions(state, typed, limit = 5): string[]`
- `loadState(json: string|null): State`

Funções não alteram o estado recebido.

- [ ] **Step 1: Escrever os testes**

```js
test('adiciona e categoriza', () => {
  const s = addItem(emptyState(), '  Feijão ');
  assert.equal(s.items[0].name, 'Feijão');
  assert.equal(s.items[0].category, 'Mercearia');
  assert.equal(guessCategory('xyz'), 'Outros');
  assert.equal(guessCategory('MACA'), 'Hortifrúti');
});
test('ignora vazio e não duplica', () => {
  assert.equal(addItem(emptyState(), '  ').items.length, 0);
  let s = addItem(emptyState(), 'Café');
  s = toggleItem(s, s.items[0].id);
  s = addItem(s, 'cafe');
  assert.equal(s.items.length, 1);
  assert.equal(s.items[0].done, false);
});
test('preço', () => {
  assert.equal(parsePrice('5,49'), 5.49);
  assert.equal(parsePrice('abc'), null);
  assert.equal(parsePrice('-2'), null);
  assert.equal(parsePrice(''), null);
});
test('total só dos comprados, sem erro de centavos', () => {
  let s = addItem(addItem(addItem(emptyState(), 'a', 3), 'b'), 'c');
  const [a, b, c] = s.items.map(i => i.id);
  s = updateItem(updateItem(updateItem(s, a, {price: 0.1}), b, {price: 0.2}), c, {price: 9});
  s = toggleItem(toggleItem(s, a), b);
  assert.equal(cartTotal(s), 0.5);
});
test('grupos, finalizar e sugestões', () => {
  let s = addItem(addItem(emptyState(), 'Sabão'), 'Banana');
  assert.deepEqual(groupItems(s).map(g => g.category), ['Hortifrúti', 'Limpeza']);
  s = toggleItem(s, s.items[0].id);
  assert.equal(groupItems(s).at(-1).category, 'Comprados');
  s = finishShopping(s);
  assert.deepEqual(s.items.map(i => i.name), ['Banana']);
  assert.deepEqual(suggestions(s, 'sab'), ['Sabão']);
});
test('categoria corrigida é lembrada', () => {
  let s = addItem(emptyState(), 'Tofu');
  s = updateItem(s, s.items[0].id, {category: 'Frios e laticínios'});
  s = addItem(removeItem(s, s.items[0].id), 'tofu');
  assert.equal(s.items[0].category, 'Frios e laticínios');
});
test('dados corrompidos viram estado vazio', () => {
  for (const bad of [null, '{', '[]', '{"items":5}'])
    assert.deepEqual(loadState(bad), emptyState());
});
```

- [ ] **Step 2:** `node --test` — esperado: FALHA (`logic.js` não existe).
- [ ] **Step 3:** Implementar `logic.js` com as assinaturas acima (palavras-chave dos produtos comuns por categoria; total somado em centavos).
- [ ] **Step 4:** `node --test` — esperado: todos passam.
- [ ] **Step 5:** `git init` (se preciso) e commit "feat: lógica da lista".

### Task 2: Tela

**Files:**
- Create: `index.html`, `app.css`, `app.js`

**Interfaces:** Consumes todas as funções da Task 1. Chave de armazenamento: `lista-mercado:v1`.

- [ ] **Step 1:** `index.html`: campo "Adicionar item" + quantidade + botão; lista por grupos; rodapé fixo com "Total no carrinho" e "Finalizar compra"; respeitar `safe-area-inset`.
- [ ] **Step 2:** `app.js`: toque na linha marca/desmarca; botão "⋯" abre edição (nome, quantidade, preço, setor, excluir); sugestões via `<datalist>`; "Finalizar compra" pede confirmação; textos inseridos só com `textContent`; falha ao gravar mostra aviso "Não foi possível salvar".
- [ ] **Step 3:** Servir a pasta localmente e verificar no navegador em 375×812, claro e escuro: adicionar `<b>Pão & cia</b>` (aparece literal), marcar, pôr preço "5,49", recarregar (persiste), finalizar. Console sem erros.
- [ ] **Step 4:** Commit "feat: tela da lista".

### Task 3: Instalação e offline

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icon-180.png`, `icon-512.png`, `README.md`
- Modify: `index.html` (metas `apple-mobile-web-app-*`, `apple-touch-icon`, manifest), `app.js` (registrar service worker)

- [ ] **Step 1:** Manifest (`name` "Lista de Mercado", `short_name` "Mercado", `display` "standalone", `start_url` "./") e ícones.
- [ ] **Step 2:** `sw.js`: cache `mercado-v1` com todos os arquivos do app; rede primeiro, cache quando offline.
- [ ] **Step 3:** Abrir no navegador, derrubar o servidor, recarregar: o app abre e a lista continua.
- [ ] **Step 4:** `README.md` com como testar e como instalar no iPhone (Safari → Compartilhar → Adicionar à Tela de Início).
- [ ] **Step 5:** `node --test` passa; commit "feat: instalação e offline".
