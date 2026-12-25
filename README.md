# Lista de Mercado

App web para iPhone. Os dados ficam só no aparelho.

## Testar no computador

    python -m http.server 8137

Abra http://localhost:8137. Testes da lógica: `node --test`.

## Instalar no iPhone

1. Hospede os arquivos em um endereço com HTTPS.
2. Abra o endereço no **Safari**.
3. Toque em Compartilhar → **Adicionar à Tela de Início**.
4. Abra uma vez com internet; depois funciona sem ela.

Ao mudar os arquivos, o app baixa a versão nova em uma abertura com internet e passa a mostrá-la na seguinte.

## Preço por foto

A câmera de cada item lê o preço da etiqueta. A leitura usa o [Tesseract.js](https://github.com/naptha/tesseract.js)
(licença Apache 2.0, em `vendor/tesseract`), roda no próprio aparelho e não envia nem guarda a foto. São cerca de
5 MB, baixados na primeira abertura. Ao trocar esses arquivos, mude também o nome `leitor-v1` em `reader.js`.

## Histórico de preços

"Finalizar compra" guarda a data, o mercado e o preço unitário que valeu (varejo ou atacado) dos itens marcados, e tira
esses itens da lista. A comparação é feita pelo nome do item. O histórico fica só no aparelho; em Histórico, "Exportar
cópia" gera um arquivo e "Restaurar cópia" junta as compras dele às que já existem, sem repetir.
