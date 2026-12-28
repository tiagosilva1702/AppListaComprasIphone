# Lista de compras do mercado — desenho (aprovado em 2026-12-17)

## Intenção
Lista de mercado pessoal para usar no iPhone, com uma mão, dentro da loja.

## Objetivos
App web instalável (Tela de Início), em português, que funciona sem internet.

## Fora do escopo
Compartilhamento/sincronização, contas, várias listas, App Store.

## Abordagens
1. **Web instalável (escolhida):** sem Mac nem taxa da Apple; dados ficam só no aparelho.
2. App nativo (Swift): exige Mac ou compilação na nuvem e conta paga para instalar de forma duradoura.

## Comportamento
- Campo no topo adiciona item; quantidade opcional.
- Um toque marca como comprado; o item vai para o final, riscado.
- Itens agrupados por setor, sugerido automaticamente para produtos comuns e editável.
- Itens já usados aparecem como sugestão ao digitar.
- Preço opcional (valor unitário); total do carrinho = comprados × quantidade.
- "Finalizar compra" remove os comprados e mantém o restante.
- Letras grandes, modo claro e escuro (segue o sistema).

## Decisões técnicas (a critério do construtor)
HTML, CSS e JavaScript puros, sem dependências; dados em localStorage; service worker para uso offline.
Hospedagem exige autorização antes de publicar.

## Mudança pedida depois (2026-12-17)
O app é apenas uma lista para adicionar e remover itens. Saíram: total, finalizar compra, quantidade, preço,
setores, marcação de comprado e edição. Continuam as sugestões, o uso sem internet e os modos claro e escuro.
Esta seção prevalece sobre o que está acima.

## Preço por foto, quantidade e total (aprovado em 2026-12-25)
Esta seção prevalece sobre o que está acima.
- Cada item tem um botão de câmera. O app lê o preço da etiqueta no próprio aparelho e mostra uma tela para conferir.
- Com vários preços na etiqueta, o varejo é o sugerido e os outros ficam como opção.
- Quantidade por item, com 1 como padrão. Com preço de atacado e quantidade mínima, o app troca para o atacado
  ao atingir o mínimo e volta ao varejo abaixo dele.
- O preço pode ser editado na lista a qualquer momento; a edição muda o preço que está valendo na quantidade atual.
- O rodapé soma preço vezes quantidade de todos os itens com preço, comprados ou não.
- Preços são guardados em centavos. A foto não é guardada.
- Fora desta etapa: histórico e comparação de preços.

## Lista por corredor (pedido em 2026-12-28)
Esta seção prevalece sobre o que está acima.
- "A comprar" é separada por corredor, sempre na mesma ordem: Hortifrúti, Carnes, Frios e laticínios, Congelados,
  Padaria, Mercearia, Bebidas, Limpeza, Higiene, Pets e Outros. "Comprados" continua em uma lista só, embaixo.
- O corredor é descoberto pelo nome do item; o que o app não reconhece vai para Outros.
- Na tela do item dá para trocar o corredor, e a escolha fica guardada para as próximas compras.
