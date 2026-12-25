// Acha na foto os números que formam um preço, pelo formato: algarismos grandes
// lado a lado, seguidos de vírgula ou de centavos menores, como nas etiquetas de mercado.
// Recebe tons de cinza (um byte por ponto) e não depende do navegador.

// Separa as manchas da foto que parecem letra ou algarismo, em fundo claro e escuro.
export function findShapes(gray, width, height) {
  const layers = [];
  for (const threshold of [globalThreshold(gray), localThreshold(gray, width, height)]) {
    for (const dark of [true, false]) {
      const shapes = components(gray, threshold, dark, width, height);
      const digits = shapes.filter(s => looksLikeDigit(s) && s.h > height * 0.012).sort((a, b) => a.x0 - b.x0);
      layers.push({ dark, shapes, digits, rows: rowsOf(digits) });
    }
  }
  return layers;
}

// Preços, do mais alto para o mais baixo:
// { height, box, digits: caixas em ordem, length: quantos algarismos, dark }
export function findPrices(layers, limit = 10) {
  const found = layers.flatMap(({ dark, shapes, digits, rows }) =>
    rows.map(row => withCents(row, shapes, digits)).filter(Boolean).map(price => ({ ...price, dark })));
  return distinct(found.sort((a, b) => b.height - a.height)).slice(0, limit);
}

// Número curto logo abaixo da palavra PARTIR, como em "A PARTIR DE / 06 / UNIDADES".
export function findMinimum(layers, word) {
  const h = word.y1 - word.y0;
  const near = layers.flatMap(({ dark, rows }) => rows
    .filter(row => row.reduce((sum, s) => sum + count(s), 0) <= 3)
    .map(row => ({ ...candidate(row, row.at(-1).h), dark }))
    .filter(({ box, height }) => height > h * 0.8 && height < h * 4
      && box.y0 > word.y1 - h * 0.3 && box.y0 < word.y1 + h * 2
      && box.x1 > word.x0 - h && box.x0 < word.x1 + h * 3));
  return distinct(near.sort((a, b) => a.box.y0 - b.box.y0));
}

function distinct(found) {
  const kept = [];
  for (const group of found) {
    if (!kept.some(d => d.length === group.length && d.dark === group.dark && overlap(d.box, group.box) > 0.8)) kept.push(group);
  }
  return kept;
}

// Limiar de Otsu: separa a foto em claro e escuro.
function globalThreshold(gray) {
  const histogram = new Uint32Array(256);
  for (const v of gray) histogram[v]++;
  let sum = 0;
  histogram.forEach((n, v) => { sum += n * v; });
  let best = 0, cut = 127, count = 0, partial = 0;
  for (let v = 0; v < 255; v++) {
    count += histogram[v];
    partial += v * histogram[v];
    if (!count || count === gray.length) continue;
    const difference = partial / count - (sum - partial) / (gray.length - count);
    const between = count * (gray.length - count) * difference * difference;
    if (between > best) { best = between; cut = v; }
  }
  return () => cut;
}

// Limiar pela média da vizinhança: aguenta sombra e luz desigual.
function localThreshold(gray, width, height) {
  const stride = width + 1;
  const sums = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x];
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
    }
  }
  const radius = Math.round(Math.max(width, height) / 8);
  return (x, y) => {
    const x0 = Math.max(0, x - radius), x1 = Math.min(width, x + radius);
    const y0 = Math.max(0, y - radius), y1 = Math.min(height, y + radius);
    const sum = sums[y1 * stride + x1] - sums[y0 * stride + x1] - sums[y1 * stride + x0] + sums[y0 * stride + x0];
    return sum / ((x1 - x0) * (y1 - y0));
  };
}

// Manchas ligadas de pontos escuros (ou claros), cada uma com sua caixa.
function components(gray, threshold, dark, width, height) {
  const ink = new Uint8Array(gray.length);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const cut = threshold(x, y);
      ink[i] = (dark ? gray[i] < cut - 8 : gray[i] > cut + 8) ? 1 : 0;
    }
  }
  const stack = new Int32Array(gray.length);
  const shapes = [];
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start]) continue;
    let top = 0, area = 0, x0 = width, y0 = height, x1 = 0, y1 = 0;
    stack[top++] = start;
    ink[start] = 0;
    while (top) {
      const at = stack[--top], x = at % width, y = (at - x) / width;
      area++;
      if (x < x0) x0 = x;
      if (x >= x1) x1 = x + 1;
      if (y < y0) y0 = y;
      if (y >= y1) y1 = y + 1;
      if (x > 0 && ink[at - 1]) { ink[at - 1] = 0; stack[top++] = at - 1; }
      if (x < width - 1 && ink[at + 1]) { ink[at + 1] = 0; stack[top++] = at + 1; }
      if (y > 0 && ink[at - width]) { ink[at - width] = 0; stack[top++] = at - width; }
      if (y < height - 1 && ink[at + width]) { ink[at + width] = 0; stack[top++] = at + width; }
    }
    const touchesEdge = !x0 || !y0 || x1 === width || y1 === height;
    if (area >= 12 && !touchesEdge) shapes.push({ x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, area });
  }
  return shapes;
}

// Dois algarismos encostados viram uma mancha só, mais larga.
const count = s => (s.w / s.h > 1.05 ? 2 : 1);
const looksLikeDigit = s => s.w / s.h > 0.12 && s.w / s.h < 2.1 && s.area / (s.w * s.h) > 0.2;
const middle = s => (s.y0 + s.y1) / 2;

// Junta vizinhos da mesma altura e na mesma linha.
function rowsOf(digits) {
  const used = new Set();
  const result = [];
  for (const first of digits) {
    if (used.has(first)) continue;
    const row = [first];
    for (const next of digits) {
      const last = row.at(-1);
      if (next.x0 < last.x0 + last.w * 0.6 || next.x0 - last.x1 > last.h * 0.75) continue;
      if (Math.abs(next.h - last.h) > last.h * 0.14 || Math.abs(middle(next) - middle(last)) > last.h * 0.2) continue;
      row.push(next);
    }
    row.forEach(s => used.add(s));
    result.push(row);
  }
  return result;
}

function withCents(row, shapes, digits) {
  const last = row.at(-1);
  const tall = last.h;
  // Centavos menores, logo à direita: "18" grande e "90" pequeno.
  const small = [];
  for (const s of digits) {
    const before = small.at(-1) ?? last;
    if (s.x0 < before.x0 + before.w * 0.6 || s.x0 - before.x1 > tall * 0.6) continue;
    if (s.h < tall * 0.28 || s.h > tall * 0.84 || s.y0 < last.y0 - tall * 0.35 || s.y1 > last.y1 + tall * 0.2) continue;
    if (small.length && Math.abs(s.h - small[0].h) > small[0].h * 0.18) continue;
    if (small.length && Math.abs(middle(s) - middle(before)) > small[0].h * 0.3) continue;
    small.push(s);
  }
  if (small.reduce((sum, s) => sum + count(s), 0) === 2) return candidate([...row, ...small], tall);

  // Tudo do mesmo tamanho: precisa da vírgula (ou ponto) antes dos dois últimos.
  const split = count(last) === 2 ? -1 : -2;
  const [reais, cents] = [row.at(split - 1), row.at(split)];
  if (!reais || !cents) return null;
  const comma = shapes.some(s => s.h < tall * 0.52 && s.h > tall * 0.06 && s.w < tall * 0.35
    && middle(s) > reais.y1 - tall * 0.3 && s.y1 < reais.y1 + tall * 0.4
    && s.x0 > reais.x0 + reais.w * 0.5 && s.x1 < cents.x0 + cents.w * 0.5);
  // Vírgula grudada no texto de baixo: sobra só o vão maior entre reais e centavos.
  const gaps = row.slice(1).map((s, i) => ({ size: s.x0 - row[i].x1, before: s === cents }));
  const wide = gaps.find(g => g.before).size;
  const gap = row.length === 3 && gaps.every(g => g.before || g.size * 1.8 < wide) && wide > tall * 0.15;
  return comma || gap ? candidate(row, tall) : null;
}

const candidate = (digits, height) => ({
  digits, height,
  length: digits.reduce((sum, d) => sum + count(d), 0),
  box: {
    x0: Math.min(...digits.map(d => d.x0)), y0: Math.min(...digits.map(d => d.y0)),
    x1: Math.max(...digits.map(d => d.x1)), y1: Math.max(...digits.map(d => d.y1)),
  },
});

function overlap(a, b) {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (w <= 0 || h <= 0) return 0;
  const area = box => (box.x1 - box.x0) * (box.y1 - box.y0);
  return (w * h) / Math.max(area(a), area(b));
}
