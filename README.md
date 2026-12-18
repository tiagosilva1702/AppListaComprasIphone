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
