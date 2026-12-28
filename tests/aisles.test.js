import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addItem, removeItem, loadState } from '../logic.js';
import { CATALOG_AISLES } from '../catalog.js';
import { guessAisle, aisleOf, setAisle, byAisle } from '../aisles.js';

test('todo item do catálogo cai no próprio corredor', () => {
  for (const [name, aisle] of CATALOG_AISLES) assert.equal(guessAisle(name), aisle, name);
});
test('o produto vale mais que o sabor, e o nome mais completo vale mais', () => {
  const expected = {
    'Suco de laranja': 'Bebidas', 'Iogurte de morango': 'Frios e laticínios', 'Bolo de cenoura': 'Padaria',
    'Leite de coco': 'Mercearia', 'Batata palha': 'Mercearia', 'Tempero de frango': 'Mercearia',
    'Pão de alho': 'Padaria', 'Frango congelado': 'Congelados', 'Pasta de dente': 'Higiene', 'Coca-Cola': 'Bebidas',
    'Pacote de arroz': 'Mercearia', '2 kg de carne': 'Carnes',
  };
  for (const [name, aisle] of Object.entries(expected)) assert.equal(guessAisle(name), aisle, name);
});
test('reconhece plural, sem acento e maiúsculas', () => {
  for (const name of ['limões', 'LIMAO', 'maçãs', 'Tomates']) assert.equal(guessAisle(name), 'Hortifrúti', name);
  assert.equal(guessAisle('pães'), 'Padaria');
  assert.equal(guessAisle('ovo'), 'Frios e laticínios');
});
test('palavra parecida não conta, e o desconhecido vai para Outros', () => {
  for (const name of ['Salto', 'Pilha', 'constructor']) assert.equal(aisleOf(emptyState(), name), 'Outros', name);
});
test('separa na ordem dos corredores, sem corredor vazio, e mantém a ordem dos itens', () => {
  const s = ['Detergente', 'Arroz', 'Banana', 'Café', 'Pilha'].reduce(addItem, emptyState());
  assert.deepEqual(byAisle(s, s.items).map(g => [g.aisle, g.items.map(i => i.name)]), [
    ['Hortifrúti', ['Banana']], ['Mercearia', ['Arroz', 'Café']], ['Limpeza', ['Detergente']], ['Outros', ['Pilha']],
  ]);
});
test('o corredor escolhido fica guardado ao salvar, remover e adicionar de novo', () => {
  let s = setAisle(addItem(emptyState(), 'Pilha'), 'Pilha', 'Limpeza');
  s = loadState(JSON.stringify(s));
  s = addItem(removeItem(s, s.items[0].id), 'pilha');
  assert.equal(aisleOf(s, 'Pilha'), 'Limpeza');
  assert.equal(setAisle(s, 'Pilha', 'Lua'), s);
});
