// Preços em centavos (inteiros), para a soma não acumular erro de arredondamento.

export function parsePrice(text) {
  const clean = String(text).replace(/R\$|\s/gi, '');
  // Aceita "5,49", "5.49", "5", "1234,50" e "1.234,50".
  const match = /^(\d{1,3}(?:\.\d{3})+|\d{1,6})(?:[,.](\d{0,2}))?$/.exec(clean);
  if (!match) return null;
  const cents = Number(match[1].replaceAll('.', '')) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents > 0 ? cents : null;
}

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatPrice = cents => currency.format(cents / 100);

// Texto de uma linha só com os algarismos do preço, sem vírgula: "R$1890" é 18,90.
export function parseDigits(text) {
  const match = /^(?:.*\$)?R?(\d{1,4})(\d{2})$/.exec(text.replace(/\s/g, ''));
  const cents = match && Number(match[1]) * 100 + Number(match[2]);
  return cents || null;
}

const PER_UNIT = /\b(kg|quilo|litro|100 ?(g|ml)|unid)\b/i;

const heightOf = box => box.y1 - box.y0;

// Preços escritos no texto da foto. Cada linha é uma lista de palavras
// { text, box: { x0, y0, x1, y1 } }. O preço por quilo ou litro vem marcado.
export function pricesInText(lines) {
  return lines.flatMap(words => {
    const perUnit = PER_UNIT.test(words.map(w => w.text).join(' '));
    return pricesIn(words).map(found => ({ ...found, perUnit }));
  });
}

// Aceita uma letra lida errada nas palavras longas: "ATAGADO", "VARELO".
function labelOf(text) {
  const word = text.toUpperCase().replace(/[^A-ZÃ]/g, '');
  const near = target => word.length === target.length && [...word].filter((c, i) => c !== target[i]).length <= 1;
  if (near('VAREJO')) return 'Varejo';
  if (near('ATACADO')) return 'Atacado';
  return /^(CART[AÃ]O|CRED|CLUBE)$/.test(word) ? 'Cartão' : null;
}

// Organiza os preços { cents, box } achados na foto: o primeiro é o sugerido e os
// outros ficam como opção. O nome vem da palavra logo acima do preço.
// Varejo vem primeiro; depois, o maior número sem condição especial (atacado, cartão).
export function rankPrices(found, words) {
  const main = found.some(f => !f.perUnit) ? found.filter(f => !f.perUnit) : found;
  const tallest = Math.max(...main.map(f => heightOf(f.box)));
  const order = f => (f.label === 'Varejo' ? 0 : f.label ? 2 : 1);
  const ranked = main
    // Letra miúda na etiqueta é fardo, caixa ou preço de referência.
    .filter(f => heightOf(f.box) >= tallest * 0.5)
    .map(({ cents, box }) => ({ cents, box, label: labelFor(box, words) }))
    .sort((a, b) => order(a) - order(b) || heightOf(b.box) - heightOf(a.box));
  return ranked.filter((f, i) => ranked.findIndex(other => other.cents === f.cents) === i);
}

// Quantidade mínima escrita na mesma linha: "a partir de 3 unidades".
export function minimumInText(lines) {
  for (const words of lines) {
    const match = /partir\s+de\s+0*(\d{1,3})\b(?![,.]\d)/i.exec(words.map(w => w.text).join(' '));
    if (match && Number(match[1]) > 1) return Number(match[1]);
  }
  return null;
}

function labelFor(box, words) {
  const height = heightOf(box);
  let best = null;
  for (const word of words) {
    const label = labelOf(word.text);
    const distance = box.y0 - word.box.y1;
    const sameColumn = word.box.x0 < box.x1 && word.box.x1 > box.x0;
    if (!label || !sameColumn || distance < -height * 0.4 || distance > height * 1.5) continue;
    if (!best || distance < best.distance) best = { label, distance };
  }
  return best?.label ?? null;
}

function pricesIn(words) {
  const found = [];
  const push = (reais, cents, used) => {
    const value = Number(reais) * 100 + Number(cents);
    if (value > 0) found.push({ cents: value, box: union(used.map(w => w.box)) });
  };
  words.forEach((word, i) => {
    const next = words[i + 1];
    const afterSign = /[R5]?[$S]$/i.test(words[i - 1]?.text ?? '');
    const whole = /^\D*(\d{1,4})[,.](\d{2})\D*$/.exec(word.text);
    if (whole) return push(whole[1], whole[2], [word]);
    // Centavos lidos como outra palavra: "18," + "90", "18" + ",90" ou "18" + "90".
    const reais = /^(?:R?\$)?(\d{1,4})([,.]?)$/i.exec(word.text);
    const cents = next && /^([,.]?)(\d{2})$/.exec(next.text);
    const signed = afterSign || word.text.includes('$');
    if (reais && cents && (reais[2] || cents[1] || signed)) return push(reais[1], cents[2], [word, next]);
    // Vírgula perdida, comum quando os centavos são pequenos: "R$ 1890" é 18,90.
    const glued = /^(?:R?\$)?(\d{1,3})(\d{2})$/i.exec(word.text);
    if (glued && signed) push(glued[1], glued[2], [word]);
  });
  return found;
}

const union = boxes => ({
  x0: Math.min(...boxes.map(b => b.x0)), y0: Math.min(...boxes.map(b => b.y0)),
  x1: Math.max(...boxes.map(b => b.x1)), y1: Math.max(...boxes.map(b => b.y1)),
});
