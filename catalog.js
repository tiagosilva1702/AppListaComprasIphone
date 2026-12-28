// Itens comuns de mercado por corredor, na ordem em que os corredores aparecem na lista.
// Servem para adivinhar o nome enquanto se digita e para descobrir o corredor do item.
const BY_AISLE = {
  'Hortifrúti': [
    'Alface', 'Tomate', 'Cebola', 'Alho', 'Batata', 'Batata doce', 'Cenoura', 'Beterraba',
    'Abóbora', 'Abobrinha', 'Chuchu', 'Pepino', 'Pimentão', 'Repolho', 'Couve', 'Brócolis',
    'Coentro', 'Cebolinha', 'Salsinha', 'Aipim', 'Inhame', 'Quiabo', 'Maxixe', 'Limão',
    'Laranja', 'Banana', 'Maçã', 'Pera', 'Uva', 'Mamão', 'Melancia', 'Melão', 'Abacaxi',
    'Manga', 'Morango', 'Abacate', 'Goiaba', 'Maracujá', 'Acerola', 'Coco',
  ],
  'Carnes': [
    'Carne moída', 'Alcatra', 'Patinho', 'Acém', 'Picanha', 'Costela', 'Fígado', 'Charque',
    'Carne de sol', 'Frango', 'Peito de frango', 'Coxa de frango', 'Asa de frango', 'Linguiça',
    'Linguiça calabresa', 'Bacon', 'Carne de porco', 'Bisteca',
    'Peixe', 'Camarão', 'Filé de tilápia',
  ],
  'Frios e laticínios': [
    'Queijo mussarela', 'Queijo prato', 'Queijo coalho', 'Requeijão', 'Presunto', 'Peito de peru',
    'Mortadela', 'Salame', 'Salsicha', 'Manteiga', 'Margarina', 'Iogurte', 'Leite', 'Ovos',
  ],
  'Congelados': [
    'Pizza congelada', 'Lasanha congelada', 'Sorvete', 'Polpa de fruta', 'Batata frita congelada', 'Hambúrguer',
  ],
  'Padaria': ['Pão francês', 'Pão de forma', 'Pão integral', 'Pão de queijo', 'Bolo'],
  'Mercearia': [
    'Arroz', 'Feijão', 'Feijão preto', 'Macarrão', 'Macarrão instantâneo', 'Farinha de trigo',
    'Farinha de mandioca', 'Farofa pronta', 'Fubá', 'Flocão de milho', 'Tapioca', 'Aveia',
    'Granola', 'Açúcar', 'Açúcar mascavo', 'Adoçante', 'Sal', 'Sal grosso', 'Óleo', 'Azeite',
    'Vinagre', 'Café', 'Café solúvel', 'Achocolatado', 'Chá', 'Leite em pó', 'Leite condensado',
    'Creme de leite', 'Milho verde', 'Ervilha', 'Extrato de tomate', 'Molho de tomate',
    'Maionese', 'Ketchup', 'Mostarda', 'Shoyu', 'Tempero pronto', 'Caldo de galinha',
    'Colorau', 'Pimenta do reino', 'Orégano', 'Cominho', 'Canela', 'Fermento', 'Gelatina',
    'Biscoito', 'Biscoito recheado', 'Bolacha cream cracker', 'Torrada', 'Cereal', 'Pipoca',
    'Amendoim', 'Chocolate', 'Sardinha', 'Atum', 'Azeitona', 'Palmito', 'Lentilha', 'Grão de bico',
    'Mel', 'Geleia', 'Doce de leite', 'Goiabada',
  ],
  'Bebidas': [
    'Água mineral', 'Água com gás', 'Refrigerante', 'Suco', 'Suco de caixinha', 'Cerveja',
    'Vinho', 'Energético', 'Água de coco',
  ],
  'Limpeza': [
    'Detergente', 'Sabão em pó', 'Sabão líquido', 'Sabão em barra', 'Amaciante', 'Água sanitária',
    'Desinfetante', 'Limpador multiuso', 'Álcool', 'Esponja', 'Palha de aço', 'Saco de lixo',
    'Pano de chão', 'Vassoura', 'Rodo', 'Lustra móveis', 'Inseticida', 'Papel alumínio',
    'Filme plástico', 'Guardanapo', 'Papel toalha', 'Fósforo', 'Filtro de café',
  ],
  'Higiene': [
    'Papel higiênico', 'Sabonete', 'Sabonete líquido', 'Shampoo', 'Condicionador', 'Creme dental',
    'Escova de dente', 'Fio dental', 'Enxaguante bucal', 'Desodorante', 'Absorvente',
    'Fralda', 'Lenço umedecido', 'Algodão', 'Cotonete', 'Aparelho de barbear', 'Protetor solar',
    'Hidratante',
  ],
  'Pets': ['Ração de cachorro', 'Ração de gato', 'Areia de gato'],
};

export const OTHER = 'Outros';
export const AISLES = [...Object.keys(BY_AISLE), OTHER];
export const CATALOG = Object.values(BY_AISLE).flat();
export const CATALOG_AISLES = Object.entries(BY_AISLE).flatMap(([aisle, names]) => names.map(name => [name, aisle]));
