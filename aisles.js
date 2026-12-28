import { AISLES, OTHER, CATALOG_AISLES } from './catalog.js';
import { normalize } from './logic.js';

// Palavras que indicam o corredor, além dos nomes do catálogo.
const KEYWORDS = {
  'Hortifrúti': 'fruta,verdura,legume,salada,rucula,agriao,espinafre,couve flor,berinjela,mandioca,macaxeira,batata,gengibre,hortela,manjericao,cheiro verde,milho na espiga,vagem,jilo,kiwi,ameixa,pessego,tangerina,mexerica,caju,pimenta,rabanete,cogumelo',
  'Carnes': 'carne,bife,file,peito,coxa,sobrecoxa,asa,coxinha da asa,contra file,maminha,cupim,fraldinha,musculo,coxao mole,coxao duro,lombo,pernil,peru,galinha,tilapia,salmao,merluza,bacalhau,calabresa,toscana,coracao',
  'Frios e laticínios': 'queijo,mussarela,mucarela,coalhada,ricota,cream cheese,nata,ovo,apresuntado,blanquet,danone,leite fermentado,yakult,parmesao,catupiry,creme de leite fresco',
  'Congelados': 'pizza,lasanha,nuggets,acai,picole,gelo,polpa',
  'Padaria': 'pao,bolo,bisnaguinha,sonho,croissant,broa,panetone',
  'Mercearia': 'farinha,farofa,flocao,cuscuz,macarrao,miojo,espaguete,massa,mistura,molho,extrato,tempero,caldo,sazon,pimenta calabresa,milho,milho de pipoca,seleta,bolacha,wafer,cream cracker,bombom,bala,chiclete,salgadinho,batata palha,castanha,uva passa,leite de coco,coco ralado,leite ninho,ninho,nescau,toddy,maizena,amido,creme de cebola,sopa,alho em po,doce,pasta de amendoim,capuccino,cappuccino,pacoca,rapadura,catchup,barra de cereal,ovo de pascoa,creme de avela,nutella,soja',
  'Bebidas': 'agua,refresco,guarana,coca,coca cola,pepsi,fanta,sprite,whisky,vodka,cachaca,gin,espumante,isotonico,gatorade,tonica,cha gelado,cha mate',
  'Limpeza': 'sabao,limpador,multiuso,alvejante,cloro,qboa,omo,ype,veja,bombril,bucha,pano de prato,papel filme,flanela,balde,luva,vela,tira manchas,desengordurante,limpa vidro,aromatizador,purificador,pedra sanitaria,escova sanitaria,papel manteiga,copo descartavel,prato descartavel',
  'Higiene': 'xampu,pasta de dente,pasta dental,escova,barbeador,gilete,lamina de barbear,creme de barbear,creme de pentear,creme de cabelo,creme hidratante,lenco,curativo,band aid,talco,perfume,colonia,repelente,oleo corporal,acetona,esmalte,antisseptico bucal,tintura',
  'Pets': 'racao,petisco,comida de gato,comida de cachorro,areia sanitaria,tapete higienico,whiskas,pedigree',
};

// Reduz cada palavra a uma forma única para singular e plural ("limões" e "limão").
const singular = word => word
  .replace(/(oes|aes)$/, 'ao').replace(/([ae])is$/, '$1l').replace(/([rz])es$/, '$1').replace(/ns$/, 'm').replace(/s$/, '');
const words = text => ` ${normalize(text).split(/[^a-z0-9]+/).filter(Boolean).map(singular).join(' ')} `;

const RULES = [
  ...CATALOG_AISLES,
  ...Object.entries(KEYWORDS).flatMap(([aisle, list]) => list.split(',').map(word => [word, aisle])),
].map(([name, aisle]) => ({ text: words(name), aisle }));

// O produto vem antes do sabor ("suco de laranja"): vale o que aparece primeiro no
// nome e, no empate, o mais longo ("leite condensado" em vez de "leite").
export function guessAisle(name) {
  const text = words(name);
  if (/ congelad[oa] /.test(text)) return 'Congelados';
  let best = null;
  for (const rule of RULES) {
    const at = text.indexOf(rule.text);
    if (at < 0) continue;
    if (!best || at < best.at || (at === best.at && rule.text.length > best.length)) {
      best = { at, length: rule.text.length, aisle: rule.aisle };
    }
  }
  return best ? best.aisle : OTHER;
}

// O corredor escolhido pela pessoa vale mais que o adivinhado.
export const aisleOf = (state, name) => {
  const key = normalize(name);
  return (Object.hasOwn(state.history, key) && state.history[key].aisle) || guessAisle(name);
};

export function setAisle(state, name, aisle) {
  if (!AISLES.includes(aisle)) return state;
  return { ...state, history: { ...state.history, [normalize(name)]: { name, aisle } } };
}

// Itens separados por corredor, só os corredores que têm itens.
export function byAisle(state, items) {
  const groups = new Map(AISLES.map(aisle => [aisle, []]));
  for (const item of items) groups.get(aisleOf(state, item.name)).push(item);
  return [...groups].filter(([, list]) => list.length).map(([aisle, list]) => ({ aisle, items: list }));
}
