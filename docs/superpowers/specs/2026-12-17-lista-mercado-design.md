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
