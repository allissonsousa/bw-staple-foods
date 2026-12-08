# bw-staple-foods
Repositório dedicado a aplicação de controle de estoque, clientes e vendas do BW

## Protótipo (HTML + CSS + JS puro)

Sem framework, sem build. Basta abrir `index.html` no navegador (duplo clique) — qualquer usuário/senha entra.

```
index.html      → tela de login
app.html        → sistema (navegação por hash: #/inicio, #/vendas, #/caixa…)
css/styles.css  → todo o visual (tokens de cor, componentes, responsivo, impressão)
js/ui.js        → ícones SVG, logo, formatação (R$, datas, máscaras), toast e modal
js/data.js      → dados mockados (clientes, produtos, vendas, pedidos, cobranças, estoque…)
js/app.js       → telas e ações
js/login.js     → lógica do login
assets/logo-bw.png → logo da empresa (login, menu lateral e topo do celular)
assets/produtos → fotos dos produtos mockados (créditos e licenças em CREDITOS.md)
```

Os dados ficam em memória: recarregar a página volta ao estado inicial
(ou use **Configurações → Restaurar dados de demonstração**).

### Telas
- **Início** — indicadores do dia, gráfico dos últimos 7 dias, formas de pagamento, últimas vendas e pedidos em atendimento
- **Caixa** — saldo, entradas/saídas, abrir e fechar caixa com conferência
- **Vendas** — PDV com catálogo, carrinho, troco, entrega e venda fiado; lista de vendas do dia com exportação CSV e comprovante
- **Pedidos** — kanban com arrastar e soltar (Novos → Em Montagem → Prontos → Finalizados)
- **Clientes** — busca, filtros, paginação, cadastro/edição e ficha com histórico
- **Cobranças** — fiado em aberto/vencido/pago, receber e lembrete por WhatsApp (simulado)
- **Produtos** — cestas, kits e avulsos com foto, margem e composição; no cadastro dá para enviar uma imagem (arrastar ou escolher arquivo)
- **Estoque** — níveis por item, alertas de mínimo, entradas/saídas e lista de compras
- **Fichário** — fichas cadastrais em cartões, filtro por bairro
- **Relatórios** — faturamento por período, mais vendidos, exportar PDF (impressão) e Excel (CSV)
- **Equipe**, **Configurações** e **Histórico** (registro de todas as ações)

Responsivo: no celular o menu vira gaveta e aparece a barra de navegação inferior.
