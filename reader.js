import { parseDigits, pricesInText, minimumInText, rankPrices } from './price.js';
import { findShapes, findPrices, findMinimum } from './digits.js';

// Leitor de texto (Tesseract), guardado junto com o app: a foto não sai do aparelho.
const BASE = new URL('./vendor/tesseract/', import.meta.url).href;
const FILES = ['tesseract.esm.min.js', 'worker.min.js', 'tesseract-core-simd-lstm.wasm.js', 'por.traineddata.gz'];
const CACHE = 'leitor-v1';
const MAX_SIDE = 1200;

// Baixa o leitor na primeira abertura, para funcionar depois sem internet.
export async function downloadReader() {
  const cache = await caches.open(CACHE);
  for (const file of FILES) {
    if (!await cache.match(BASE + file)) await cache.add(BASE + file);
  }
}

let worker;

function getWorker() {
  worker ??= start().catch(error => { worker = undefined; throw error; });
  return worker;
}

async function start() {
  const { default: Tesseract } = await import('./vendor/tesseract/tesseract.esm.min.js');
  // O leitor pode falhar sem encerrar a promessa; errorHandler garante o erro.
  let fail;
  const failed = new Promise((_, reject) => { fail = reject; });
  const created = Tesseract.createWorker('por', Tesseract.OEM.LSTM_ONLY, {
    workerPath: BASE + 'worker.min.js',
    corePath: BASE + 'tesseract-core-simd-lstm.wasm.js',
    langPath: BASE.slice(0, -1),
    workerBlobURL: false,
    errorHandler: fail,
  });
  return Promise.race([created, failed]);
}

// Foto reduzida: menos memória e leitura mais rápida.
export async function toCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Devolve { prices, minimum }: os preços da foto, { cents, box, label }, com o sugerido
// em primeiro, e a quantidade mínima do atacado (null se não achar).
export async function readTag(canvas) {
  const reader = await getWorker();
  const layers = findShapes(toGray(canvas), canvas.width, canvas.height);
  const lines = await readText(reader, canvas);
  await reader.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789R$' });

  const found = [];
  for (const group of findPrices(layers)) {
    const cents = await readDigits(reader, canvas, group, parseDigits);
    if (cents) found.push({ cents, box: group.box });
  }
  const prices = rankPrices(found.length ? found : pricesInText(lines), lines.flat());

  let minimum = minimumInText(lines);
  const partir = lines.flat().find(w => /PARTIR/i.test(w.text));
  if (!minimum && partir) {
    const toCount = text => (/^\d{1,3}$/.test(text) && Number(text) > 1 ? Number(text) : null);
    for (const group of findMinimum(layers, partir.box)) {
      minimum ??= await readDigits(reader, canvas, group, toCount);
    }
  }
  return { prices, minimum };
}

function toGray(canvas) {
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const gray = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8;
  }
  return gray;
}

// Cada algarismo é redesenhado do mesmo tamanho, porque o leitor se perde com centavos
// pequenos ao lado de reais grandes. Lê em tamanhos diferentes e fica com o valor em
// que as leituras mais concordam: uma só às vezes troca um algarismo.
async function readDigits(reader, canvas, group, parse) {
  const votes = new Map();
  for (const [size, gap] of [[48, 8], [36, 5], [28, 6]]) {
    const { data } = await reader.recognize(drawLine(canvas, group, size, gap));
    const text = data.text.replace(/\s/g, '');
    const value = text.length === group.length ? parse(text) : null;
    if (value) votes.set(value, (votes.get(value) ?? 0) + data.confidence);
  }
  const [best] = [...votes].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= 60 ? best[0] : null;
}

function drawLine(source, { digits, dark }, size, gap) {
  const margin = Math.round(size / 2);
  const widths = digits.map(d => Math.max(1, Math.round((d.w / d.h) * size)));
  const line = document.createElement('canvas');
  line.width = widths.reduce((sum, w) => sum + w + gap, margin * 2);
  line.height = size + margin * 2;
  const context = line.getContext('2d', { willReadFrequently: true });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, line.width, line.height);
  let x = margin;
  digits.forEach((d, i) => {
    context.drawImage(source, d.x0, d.y0, d.w, d.h, x, margin, widths[i], size);
    const glyph = context.getImageData(x, margin, widths[i], size);
    darkOnWhite(glyph.data, dark);
    context.putImageData(glyph, x, margin);
    x += widths[i] + gap;
  });
  return line;
}

// Estica o contraste e deixa sempre o algarismo escuro em fundo branco.
function darkOnWhite(data, dark) {
  let low = 255, high = 0;
  for (let i = 0; i < data.length; i += 4) {
    const v = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    data[i] = v;
    if (v < low) low = v;
    if (v > high) high = v;
  }
  for (let i = 0; i < data.length; i += 4) {
    const v = ((data[i] - low) * 255) / Math.max(1, high - low);
    data[i] = data[i + 1] = data[i + 2] = dark ? v : 255 - v;
  }
}

// O texto da foto inteira diz o nome de cada preço (varejo, atacado) e serve de
// reserva quando nenhum número tem formato de preço.
async function readText(reader, canvas) {
  await reader.setParameters({ tessedit_pageseg_mode: '11', tessedit_char_whitelist: '' });
  const { data } = await reader.recognize(canvas, {}, { blocks: true });
  const lines = (data.blocks ?? []).flatMap(b => b.paragraphs).flatMap(p => p.lines);
  return lines.map(l => l.words.map(w => ({ text: w.text, box: w.bbox })));
}
