import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findShapes, findPrices, findMinimum } from '../digits.js';

// Foto falsa: fundo liso com retângulos no lugar dos algarismos.
function photo(boxes, { paper = 230, ink = 20, width = 600, height = 400 } = {}) {
  const gray = new Uint8Array(width * height).fill(paper);
  for (const [x, y, w, h] of boxes)
    for (let j = y; j < y + h; j++) gray.fill(ink, j * width + x, j * width + x + w);
  return findShapes(gray, width, height);
}
const SAME_SIZE = [[100, 100, 50, 100], [160, 100, 50, 100], [215, 185, 12, 25], [235, 100, 50, 100], [295, 100, 50, 100]];
const SMALL_CENTS = [[100, 100, 50, 100], [160, 100, 50, 100], [230, 100, 25, 50], [262, 100, 25, 50]];

test('acha o preço com vírgula e com centavos pequenos', () => {
  for (const boxes of [SAME_SIZE, SMALL_CENTS]) {
    const [price] = findPrices(photo(boxes));
    assert.equal(price.length, 4);
    assert.equal(price.box.x0, 100);
  }
});
test('acha também em letra clara sobre fundo escuro', () => {
  const [price] = findPrices(photo(SAME_SIZE, { paper: 20, ink: 230 }));
  assert.equal(price.length, 4);
  assert.equal(price.dark, false);
});
test('número sem vírgula nem centavos não é preço', () => {
  const plain = SAME_SIZE.filter(([, , , h]) => h === 100).map(([x, ...rest], i) => [100 + i * 60, ...rest]);
  assert.deepEqual(findPrices(photo(plain)), []);
});
test('acha a quantidade mínima abaixo de PARTIR, e não um número distante', () => {
  const layers = photo([[110, 140, 25, 50], [142, 140, 25, 50], [450, 300, 25, 50]]);
  const [minimum, ...others] = findMinimum(layers, { x0: 100, y0: 100, x1: 180, y1: 125 });
  assert.equal(minimum.length, 2);
  assert.equal(minimum.box.y0, 140);
  assert.deepEqual(others, []);
});
