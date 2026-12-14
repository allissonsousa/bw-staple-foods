# bw-staple-foods
Repositório dedicado a aplicação de controle de estoque, clientes e vendas do BW

## Protótipo (HTML + CSS + JS puro)

Sem framework, sem build. Basta abrir `index.html` no navegador (duplo clique) e entrar como **bruno** ou **stefany**, com qualquer senha.

```
index.html      → tela de login (duas contas com acesso total: Bruno e Stefany)
app.html        → sistema (navegação por hash: #/inicio, #/fichario, #/vendas…)
css/styles.css  → todo o visual (tokens de cor, componentes, responsivo, impressão)
js/ui.js        → ícones SVG, logo, formatação (R$, datas, máscaras), toast e modal
js/campos.js    → listas, calendário e sugestões com o visual do sistema (no lugar das listas e do calendário do navegador)
js/data.js      → dados mockados (equipe, clientes em 7 cidades, fichas com parcelas e pagamentos, caixa, estoque, histórico)
js/app.js       → regras das fichas, telas e ações
js/login.js     → lógica do login
assets/logo-bw.png       → logo da empresa (login, menu lateral e topo do celular)
assets/cesta-basica.jpg  → foto da cesta (nova venda e configurações); créditos em assets/CREDITOS.md
```

Os dados ficam em memória: recarregar a página volta ao estado inicial
(ou use **Configurações → Restaurar dados de demonstração**).

### Como o negócio funciona no protótipo
- O vendedor entrega a cesta na hora (**venda imediata**). A venda abre uma **ficha** com código próprio (gerado automaticamente, mas editável).
- **1 ficha = 1 venda.** O cliente é cadastrado uma vez só (com cidade e vendedor vinculado) e pode ter várias fichas.
- **Cidades sem cadastro à parte.** A cidade é digitada no cadastro do cliente, sem lista fixa. O campo sugere as cidades que já têm clientes, avisa quando a cidade é nova (para pegar erro de digitação) e, se for outra grafia de uma cidade que já existe (ex.: "careacu"), salva com a grafia já usada. Os filtros mostram as cidades que aparecem nos clientes, em ordem alfabética.
- **CEP no cadastro do cliente.** Com os 8 números, o endereço, o bairro e a cidade são preenchidos sozinhos pelas APIs gratuitas **ViaCEP** (e **BrasilAPI**, se a ViaCEP não responder). Precisa de internet; sem ela, o endereço é digitado à mão.
- A cesta custa **R$ 760**, em **2 parcelas de R$ 380**, com vencimento em 30 e 60 dias. Valor, número de parcelas e prazos ficam em Configurações e podem ser mudados em cada venda.
- Cada pagamento é marcado automaticamente na parcela certa, com valor editável. Quando a parcela fecha, **a diferença passa para a próxima**:
  - pagou 300 na 1ª: faltam 80 (em vermelho) e a 2ª passa a valer 460;
  - pagou 450 na 1ª: sobram 70 e a 2ª passa a valer 310.
- O que faltar na última parcela fica em aberto nela, em vermelho, até quitar. Há um botão para quitar tudo de uma vez.
- Pagamentos com a data de hoje entram no caixa aberto. Com o caixa fechado, ou com data anterior, o pagamento fica só na ficha.

### Telas (na ordem do menu)
- **Início**: valor vendido, valor recebido, a receber e em atraso. O período é escolhido nos campos **De** e **Até** (data digitada ou pelo calendário; abre no mês atual) e as cidades numa lista de seleção múltipla (nenhuma marcada = todas). Traz também o gráfico vendido × recebido (com tabela equivalente), as **5 cidades que mais venderam** no período (com o total de todas), as últimas vendas e os próximos vencimentos.
- **Clientes**: cadastro único com CEP (preenche o endereço), cidade e vendedor, agrupado por cidade, com as fichas de cada cliente.
- **Fichário**: as fichas por cidade, ordenadas por bairro e endereço (rota de cobrança). O cartão mostra vendedor, data, valor, o que foi pago e o que falta, com os botões para ver a ficha e receber (ou emitir o comprovante, se quitada). As parcelas ficam no detalhe da ficha.
- **Vendas**: todas as vendas com a situação de cada uma (valor, pago, falta, próxima parcela e status), filtro de período, nova venda, receber, comprovante e exportação CSV. Abre mostrando as vendas **em aberto**; o filtro de status mostra as quitadas, as atrasadas etc. Esta tela substituiu a antiga **Pedidos** (o endereço `#/pedidos` abre Vendas).
- **Cobranças**: parcelas a vencer, vencidas e pagas, com receber e lembrete por WhatsApp (simulado).
- **Caixa**: saldo, entradas e saídas, abrir e fechar o caixa com conferência.
- **Estoque**: insumos das cestas, com botões para **adicionar** e **editar** itens, alertas de mínimo, entradas e saídas, lista de compras.
- **Relatórios**: período, cidades e vendedores (com várias escolhas); vendido × recebido, recebido por forma de pagamento, ranking por vendedor e por cidade, maiores saldos; exporta PDF (impressão) e Excel (CSV).
- **Equipe**: as **Administradoras** (Bruno e Stefany, as duas contas com acesso total) e os vendedores, que são só cadastro e não entram no sistema.
- **Histórico**: registro de todas as ações.
- **Configurações**: empresa, cesta e parcelas, notificações e acesso.

Clientes, Fichário, Vendas e Cobranças usam os mesmos filtros: **cidades** e **vendedores** (os dois com várias escolhas; nenhuma marcada = todos), **nº da ficha** e **nome**. Fichário e Vendas têm também o **status do pagamento** (em aberto, aguardando 1ª ou 2ª, parcial, atrasada, quitada ou todos). O filtro escolhido continua valendo ao trocar de tela.

Listas e datas têm o visual do sistema em todas as telas e janelas (no lugar das listas e do calendário do navegador). As listas abrem para cima quando não há espaço embaixo e funcionam pelo teclado (setas, Enter, Esc e letras para procurar). As datas podem ser digitadas (dd/mm/aaaa, as barras entram sozinhas) ou escolhidas no calendário.

Responsivo: no celular o menu vira gaveta e aparece a barra de navegação inferior (Início, Fichário, **Clientes**, Vendas e Cobranças).
