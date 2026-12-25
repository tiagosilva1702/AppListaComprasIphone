import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice, formatPrice, parseDigits, pricesInText, minimumInText, rankPrices } from '../price.js';

test('entende o preço como se digita no Brasil', () => {
  const cases = { '5,49': 549, '5.49': 549, 'R$ 18,90': 1890, '7': 700, '7,': 700, '7,5': 750, '1.234,50': 123450, '1.234': 123400 };
  for (const [text, cents] of Object.entries(cases)) assert.equal(parsePrice(text), cents, text);
});
test('texto inválido, zero ou negativo vira sem preço', () => {
  for (const text of ['', 'abc', '0', '0,00', '-5', '5,499', '1,2,3']) assert.equal(parsePrice(text), null, text);
});
test('mostra em reais', () => {
  assert.equal(formatPrice(123450).replace(/\s/g, ' '), 'R$ 1.234,50');
});

// Linha de palavras com a altura dada, lado a lado.
const line = (height, ...texts) => texts.map((text, i) =>
  ({ text, box: { x0: i * 100, y0: 0, x1: i * 100 + 90, y1: height } }));
const read = (...lines) => rankPrices(pricesInText(lines), lines.flat())[0]?.cents ?? null;

test('pega o preço maior da etiqueta, não o do quilo', () => {
  assert.equal(read(line(20, 'CAFÉ', '500', 'G'), line(80, 'R$', '18,90'), line(18, 'Preço', 'por', 'kg:', 'R$', '37,80')), 1890);
});
test('entre preços grandes, o do quilo perde', () => {
  assert.equal(read(line(80, 'kg', '37,80'), line(60, '18,90')), 1890);
});
test('só com preço por quilo, usa ele', () => {
  assert.equal(read(line(60, 'Banana', 'kg'), line(60, 'R$', '6,99', 'kg')), 699);
});
test('junta centavos lidos separados e recupera a vírgula perdida', () => {
  assert.equal(read(line(80, '18,', '90')), 1890);
  assert.equal(read(line(80, 'R$', '18', '90')), 1890);
  assert.equal(read(line(80, 'R$', '1890')), 1890);
  assert.equal(read(line(80, 'R$18,90')), 1890);
});
test('peso, código e data não viram preço', () => {
  assert.equal(read(line(80, 'ARROZ', '500', 'G'), line(40, '7891234567890'), line(40, '25/12/2026')), null);
  assert.equal(read(), null);
});
test('devolve a área do preço na foto', () => {
  assert.deepEqual(pricesInText([line(80, 'R$', '18,', '90')])[0].box, { x0: 100, y0: 0, x1: 290, y1: 80 });
});
test('lê a linha só de algarismos', () => {
  assert.equal(parseDigits('1890\n'), 1890);
  assert.equal(parseDigits('R$749'), 749);
  assert.equal(parseDigits('49'), null);
  assert.equal(parseDigits('0000'), null);
});

// Etiqueta de atacarejo: três preços lado a lado e o fardo em letra miúda.
const at = (x, y, w, h) => ({ x0: x, y0: y, x1: x + w, y1: y + h });
const found = [
  { cents: 2695, box: at(425, 195, 105, 40) }, { cents: 2690, box: at(594, 200, 105, 40) },
  { cents: 2745, box: at(762, 206, 105, 40) }, { cents: 16170, box: at(458, 333, 42, 14) },
];
const words = [
  { text: 'ATACADO', box: at(414, 173, 76, 16) }, { text: 'CRED', box: at(648, 180, 40, 16) },
  { text: 'VAREJO', box: at(763, 184, 66, 16) }, { text: 'Varejo', box: at(393, 399, 42, 14) },
];
test('com vários preços, sugere o varejo e deixa os outros como opção, sem o fardo', () => {
  assert.deepEqual(rankPrices(found, words).map(f => [f.label, f.cents]),
    [['Varejo', 2745], ['Atacado', 2695], ['Cartão', 2690]]);
});
test('preço repetido aparece uma vez só', () => {
  const same = found.map(f => (f.cents === 2690 ? { ...f, cents: 2695 } : f));
  assert.deepEqual(rankPrices(same, words).map(f => f.cents), [2745, 2695]);
});
test('foto sem preço devolve lista vazia', () => {
  assert.deepEqual(rankPrices([], words), []);
});
test('reconhece varejo e atacado mesmo com uma letra trocada', () => {
  const typo = [{ ...words[0], text: 'ATAGADO' }, { ...words[2], text: 'VARELO' }];
  assert.deepEqual(rankPrices(found, typo).map(f => f.label), ['Varejo', null, 'Atacado']);
});
test('lê a quantidade mínima do atacado na mesma linha', () => {
  assert.equal(minimumInText([line(20, 'A', 'PARTIR', 'DE', '06', 'UNIDADES')]), 6);
  assert.equal(minimumInText([line(20, 'A', 'partir', 'de', '3,99')]), null);
  assert.equal(minimumInText([line(20, 'ARROZ', '5', 'KG')]), null);
});
