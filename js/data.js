/* =========================================================
   Dados mockados — tudo fica em memória (recarregar = resetar)
   ========================================================= */

const DB = {
  user: { nome: sessionStorage.getItem('bw_user') || 'Andre', cargo: 'Administrador', email: 'andre@bwcestabasica.com.br' },

  empresa: {
    nome: 'BW Cesta Básica', cnpj: '12.345.678/0001-90', telefone: '(35) 3421-0000',
    whatsapp: '(35) 99999-0000', endereco: 'Rua das Flores, 210 — Centro, Pouso Alegre/MG',
    taxaEntrega: 8, prazoFiado: 30,
  },

  /* Faturamento acumulado do mês antes de hoje e série dos últimos 6 dias */
  mesBase: 27412.30,
  serie6: [1082.40, 1215.90, 1302.50, 1189.00, 1290.70, 1365.20],

  produtos: [
    { id: 'p1', nome: 'Cesta Básica P', cat: 'Cestas', preco: 89.90, custo: 68.40, emoji: '🧺', img: 'assets/produtos/cesta-p.jpg', desc: '12 itens · 1 a 2 pessoas', ativo: true, vendidos: 312,
      itens: ['Arroz 5kg', 'Feijão 1kg', 'Óleo 900ml', 'Açúcar 2kg', 'Café 250g', 'Macarrão 500g', 'Sal 1kg', 'Farinha de trigo 1kg', 'Sardinha', 'Molho de tomate', 'Biscoito', 'Leite em pó 200g'] },
    { id: 'p2', nome: 'Cesta Básica M', cat: 'Cestas', preco: 129.90, custo: 97.10, emoji: '🧺', img: 'assets/produtos/cesta-m.jpg', desc: '18 itens · 3 a 4 pessoas', ativo: true, vendidos: 486,
      itens: ['Arroz 5kg', 'Feijão 2kg', 'Óleo 900ml (2x)', 'Açúcar 5kg', 'Café 500g', 'Macarrão 500g (2x)', 'Sal 1kg', 'Farinha de trigo 1kg', 'Fubá 1kg', 'Sardinha (2x)', 'Molho de tomate (2x)', 'Biscoito (2x)', 'Leite em pó 400g', 'Achocolatado', 'Tempero', 'Vinagre'] },
    { id: 'p3', nome: 'Cesta Básica G', cat: 'Cestas', preco: 179.90, custo: 134.50, emoji: '🧺', img: 'assets/produtos/cesta-g.jpg', desc: '25 itens · 5+ pessoas', ativo: true, vendidos: 268,
      itens: ['Arroz 5kg (2x)', 'Feijão 2kg', 'Óleo 900ml (3x)', 'Açúcar 5kg', 'Café 500g (2x)', 'Macarrão (3x)', 'Sal', 'Farinha', 'Fubá', 'Sardinha (3x)', 'Molho (3x)', 'Biscoito (3x)', 'Leite em pó 800g', 'Achocolatado', 'Extrato de tomate', 'Tempero', 'Vinagre', 'Goiabada'] },
    { id: 'p4', nome: 'Cesta Premium', cat: 'Cestas', preco: 249.90, custo: 181.00, emoji: '🎁', img: 'assets/produtos/cesta-premium.jpg', desc: '30 itens selecionados', ativo: true, vendidos: 94,
      itens: ['Arroz agulhinha 5kg', 'Feijão preto e carioca', 'Azeite', 'Café gourmet', 'Leite condensado', 'Creme de leite', 'Panetone', 'Chocolate', 'Atum', 'Massas especiais'] },
    { id: 'p5', nome: 'Cesta Hortifruti', cat: 'Kits', preco: 69.90, custo: 47.80, emoji: '🥬', img: 'assets/produtos/cesta-hortifruti.jpg', desc: 'Frutas, verduras e legumes', ativo: true, vendidos: 158, itens: ['Banana', 'Maçã', 'Laranja', 'Batata', 'Cebola', 'Tomate', 'Cenoura', 'Alface'] },
    { id: 'p6', nome: 'Kit Limpeza', cat: 'Kits', preco: 59.90, custo: 41.20, emoji: '🧼', img: 'assets/produtos/kit-limpeza.jpg', desc: '10 itens de limpeza', ativo: true, vendidos: 121, itens: ['Sabão em pó', 'Detergente (3x)', 'Água sanitária', 'Desinfetante', 'Esponja', 'Papel higiênico 12un', 'Sabonete (3x)'] },
    { id: 'p7', nome: 'Kit Café da Manhã', cat: 'Kits', preco: 49.90, custo: 33.40, emoji: '☕', img: 'assets/produtos/kit-cafe-da-manha.jpg', desc: 'Café, leite, pão e mais', ativo: true, vendidos: 87, itens: ['Café 500g', 'Leite 1L (2x)', 'Achocolatado', 'Biscoito', 'Margarina', 'Pão de forma'] },
    { id: 'p8', nome: 'Arroz Tipo 1 5kg', cat: 'Avulsos', preco: 27.90, custo: 21.50, emoji: '🍚', img: 'assets/produtos/arroz.jpg', desc: 'Pacote 5kg', ativo: true, vendidos: 204 },
    { id: 'p9', nome: 'Feijão Carioca 1kg', cat: 'Avulsos', preco: 8.90, custo: 6.40, emoji: '🫘', img: 'assets/produtos/feijao.jpg', desc: 'Pacote 1kg', ativo: true, vendidos: 233 },
    { id: 'p10', nome: 'Óleo de Soja 900ml', cat: 'Avulsos', preco: 7.50, custo: 5.60, emoji: '🌻', img: 'assets/produtos/oleo.jpg', desc: 'Garrafa 900ml', ativo: true, vendidos: 198 },
    { id: 'p11', nome: 'Açúcar Cristal 5kg', cat: 'Avulsos', preco: 22.90, custo: 17.00, emoji: '🍬', img: 'assets/produtos/acucar.jpg', desc: 'Pacote 5kg', ativo: true, vendidos: 96 },
    { id: 'p12', nome: 'Café Torrado 500g', cat: 'Avulsos', preco: 18.90, custo: 13.90, emoji: '☕', img: 'assets/produtos/cafe.jpg', desc: 'Pacote a vácuo', ativo: true, vendidos: 143 },
    { id: 'p13', nome: 'Leite Integral 1L', cat: 'Avulsos', preco: 5.49, custo: 4.10, emoji: '🥛', img: 'assets/produtos/leite.jpg', desc: 'Caixa 1L', ativo: true, vendidos: 310 },
    { id: 'p14', nome: 'Macarrão Espaguete', cat: 'Avulsos', preco: 4.99, custo: 3.30, emoji: '🍝', img: 'assets/produtos/macarrao.jpg', desc: 'Pacote 500g', ativo: false, vendidos: 64 },
  ],

  clientes: [
    { id: 1, nome: 'Maria Silva', tel: '(35) 99999-9999', cpf: '123.456.789-00', bairro: 'Centro', end: 'Rua São Paulo, 145', compras: 12, total: 1462.80, status: 'Ativo', desde: '2024-03-12', plano: 'Mensal', obs: 'Prefere entrega pela manhã.' },
    { id: 2, nome: 'João Oliveira', tel: '(35) 98888-8888', cpf: '234.567.890-11', bairro: 'Jardim América', end: 'Av. Brasil, 980', compras: 8, total: 910.20, status: 'Ativo', desde: '2024-07-02', plano: 'Avulso', obs: '' },
    { id: 3, nome: 'Ana Souza', tel: '(35) 97777-7777', cpf: '345.678.901-22', bairro: 'São Geraldo', end: 'Rua Ipê, 32', compras: 15, total: 1990.50, status: 'Ativo', desde: '2023-11-20', plano: 'Mensal', obs: 'Cesta M todo dia 05.' },
    { id: 4, nome: 'Carlos Pereira', tel: '(35) 96666-6666', cpf: '456.789.012-33', bairro: 'Vila Nova', end: 'Rua Goiás, 77', compras: 6, total: 620.00, status: 'Ativo', desde: '2025-01-15', plano: 'Avulso', obs: '' },
    { id: 5, nome: 'Fernanda Lima', tel: '(35) 99812-3344', cpf: '567.890.123-44', bairro: 'Santa Luzia', end: 'Rua das Acácias, 12', compras: 9, total: 1104.10, status: 'Ativo', desde: '2024-05-08', plano: 'Mensal', obs: 'Portão azul, tocar interfone 2.' },
    { id: 6, nome: 'Paulo Henrique', tel: '(35) 99745-1020', cpf: '678.901.234-55', bairro: 'Primavera', end: 'Rua Sabiá, 401', compras: 4, total: 459.60, status: 'Ativo', desde: '2025-06-30', plano: 'Avulso', obs: '' },
    { id: 7, nome: 'Ricardo Alves', tel: '(35) 98420-5566', cpf: '789.012.345-66', bairro: 'Bela Vista', end: 'Av. Perimetral, 1500', compras: 11, total: 1380.90, status: 'Ativo', desde: '2024-02-19', plano: 'Mensal', obs: '' },
    { id: 8, nome: 'Juliana Costa', tel: '(35) 99133-7788', cpf: '890.123.456-77', bairro: 'Centro', end: 'Rua Comendador José Garcia, 55', compras: 7, total: 812.30, status: 'Ativo', desde: '2024-09-10', plano: 'Avulso', obs: '' },
    { id: 9, nome: 'Gabriella Rocha', tel: '(35) 98701-4455', cpf: '901.234.567-88', bairro: 'Jardim América', end: 'Rua Tiradentes, 230', compras: 5, total: 589.50, status: 'Ativo', desde: '2025-03-04', plano: 'Avulso', obs: '' },
    { id: 10, nome: 'Carlos Santos', tel: '(35) 99654-2211', cpf: '012.345.678-99', bairro: 'São Geraldo', end: 'Rua Itália, 18', compras: 3, total: 299.70, status: 'Inativo', desde: '2025-08-22', plano: 'Avulso', obs: 'Mudou de cidade?' },
    { id: 11, nome: 'Carlos Souza', tel: '(35) 98321-9900', cpf: '111.222.333-44', bairro: 'Vila Nova', end: 'Rua Pará, 640', compras: 10, total: 1199.00, status: 'Ativo', desde: '2024-04-11', plano: 'Mensal', obs: '' },
    { id: 12, nome: 'Fernanda Lima Rocha', tel: '(35) 99288-1122', cpf: '222.333.444-55', bairro: 'Primavera', end: 'Rua Beija-flor, 99', compras: 2, total: 219.80, status: 'Ativo', desde: '2025-10-01', plano: 'Avulso', obs: '' },
    { id: 13, nome: 'Beatriz Mendes', tel: '(35) 99877-6655', cpf: '333.444.555-66', bairro: 'Santa Luzia', end: 'Rua Jasmim, 7', compras: 14, total: 1802.60, status: 'Ativo', desde: '2023-09-14', plano: 'Mensal', obs: 'Cliente desde a inauguração.' },
    { id: 14, nome: 'Rafael Martins', tel: '(35) 98112-3030', cpf: '444.555.666-77', bairro: 'Bela Vista', end: 'Rua Ouro Fino, 310', compras: 1, total: 129.90, status: 'Ativo', desde: '2026-11-28', plano: 'Avulso', obs: '' },
    { id: 15, nome: 'Luciana Ferreira', tel: '(35) 99540-8080', cpf: '555.666.777-88', bairro: 'Centro', end: 'Praça Senador José Bento, 20', compras: 8, total: 940.40, status: 'Ativo', desde: '2024-12-02', plano: 'Avulso', obs: '' },
    { id: 16, nome: 'Marcos Ribeiro', tel: '(35) 98765-4321', cpf: '666.777.888-99', bairro: 'Jardim América', end: 'Rua Minas Gerais, 1201', compras: 0, total: 0, status: 'Inativo', desde: '2025-02-17', plano: 'Avulso', obs: '' },
    { id: 17, nome: 'Patrícia Gomes', tel: '(35) 99321-6547', cpf: '777.888.999-00', bairro: 'São Geraldo', end: 'Rua Holanda, 45', compras: 6, total: 734.40, status: 'Ativo', desde: '2025-04-25', plano: 'Mensal', obs: '' },
    { id: 18, nome: 'Eduardo Barbosa', tel: '(35) 98543-2109', cpf: '888.999.000-11', bairro: 'Vila Nova', end: 'Rua Bahia, 12', compras: 4, total: 388.60, status: 'Ativo', desde: '2025-07-19', plano: 'Avulso', obs: '' },
    { id: 19, nome: 'Camila Araújo', tel: '(35) 99012-3456', cpf: '999.000.111-22', bairro: 'Primavera', end: 'Rua Andorinha, 56', compras: 9, total: 1015.30, status: 'Ativo', desde: '2024-08-13', plano: 'Mensal', obs: '' },
    { id: 20, nome: 'Igreja Batista Central', tel: '(35) 3422-1100', cpf: '98.765.432/0001-10', bairro: 'Centro', end: 'Av. Dr. Lisboa, 300', compras: 18, total: 8340.00, status: 'Ativo', desde: '2023-06-01', plano: 'Mensal', obs: 'Compra para ação social. Emitir recibo com CNPJ.' },
    { id: 21, nome: 'Associação Bairro Novo', tel: '(35) 3423-5500', cpf: '45.678.901/0001-23', bairro: 'Bela Vista', end: 'Rua Comunitária, 1', compras: 9, total: 5120.40, status: 'Ativo', desde: '2024-01-22', plano: 'Mensal', obs: 'Pedido mensal de 10 cestas M.' },
    { id: 22, nome: 'Antônio Nunes', tel: '(35) 99666-1234', cpf: '121.343.565-78', bairro: 'Santa Luzia', end: 'Rua Lírio, 210', compras: 3, total: 299.40, status: 'Ativo', desde: '2025-09-09', plano: 'Avulso', obs: '' },
  ],

  /* Vendas de hoje (mais recente primeiro). total é calculado no init. */
  vendas: [
    { id: 10261, cliente: 'Maria Silva', itens: [{ p: 'p2', q: 1 }], pag: 'PIX', hora: '10:24', resp: 'Andre' },
    { id: 10260, cliente: 'João Oliveira', itens: [{ p: 'p1', q: 1 }, { p: 'p13', q: 2 }], pag: 'Cartão', hora: '10:22', resp: 'Juliana' },
    { id: 10259, cliente: 'Ana Souza', itens: [{ p: 'p8', q: 1 }, { p: 'p9', q: 2 }], pag: 'Dinheiro', hora: '10:20', resp: 'Andre' },
    { id: 10258, cliente: 'Associação Bairro Novo', itens: [{ p: 'p2', q: 3 }], pag: 'PIX', hora: '10:02', resp: 'Andre' },
    { id: 10257, cliente: 'Carlos Pereira', itens: [{ p: 'p5', q: 1 }], pag: 'Fiado', hora: '09:51', resp: 'Juliana' },
    { id: 10256, cliente: 'Consumidor final', itens: [{ p: 'p12', q: 1 }, { p: 'p10', q: 2 }], pag: 'Dinheiro', hora: '09:40', resp: 'Juliana' },
    { id: 10255, cliente: 'Fernanda Lima', itens: [{ p: 'p3', q: 1 }], pag: 'Cartão', hora: '09:33', resp: 'Andre' },
    { id: 10254, cliente: 'Ricardo Alves', itens: [{ p: 'p6', q: 1 }, { p: 'p7', q: 1 }], pag: 'PIX', hora: '09:12', resp: 'Juliana' },
    { id: 10253, cliente: 'Consumidor final', itens: [{ p: 'p1', q: 1 }], pag: 'Dinheiro', hora: '08:47', resp: 'Andre' },
    { id: 10252, cliente: 'Beatriz Mendes', itens: [{ p: 'p4', q: 1 }], pag: 'PIX', hora: '08:31', resp: 'Andre' },
    { id: 10251, cliente: 'Camila Araújo', itens: [{ p: 'p13', q: 6 }, { p: 'p11', q: 1 }], pag: 'Cartão', hora: '08:14', resp: 'Juliana' },
  ],

  pedidos: [
    { id: 2463, cliente: 'Juliana Costa', itens: '1x Cesta Básica M', status: 'novo', tipo: 'Entrega', hora: '10:18', min: 6, bairro: 'Centro', obs: '' },
    { id: 2462, cliente: 'Maria Silva', itens: '1x Cesta Básica M', status: 'novo', tipo: 'Entrega', hora: '10:24', min: 2, bairro: 'Centro', obs: 'Entregar antes das 12h' },
    { id: 2461, cliente: 'João Oliveira', itens: '1x Cesta Básica P · 2x Leite', status: 'novo', tipo: 'Retirada', hora: '10:22', min: 4, bairro: 'Jardim América', obs: '' },
    { id: 2460, cliente: 'Associação Bairro Novo', itens: '3x Cesta Básica M', status: 'montagem', tipo: 'Entrega', hora: '10:02', min: 24, bairro: 'Bela Vista', obs: 'Ação social de sábado' },
    { id: 2459, cliente: 'Carlos Pereira', itens: '1x Cesta Hortifruti', status: 'montagem', tipo: 'Entrega', hora: '09:51', min: 35, bairro: 'Vila Nova', obs: '' },
    { id: 2458, cliente: 'Fernanda Lima', itens: '1x Cesta Básica G', status: 'pronto', tipo: 'Entrega', hora: '09:33', min: 53, bairro: 'Santa Luzia', obs: 'Portão azul' },
    { id: 2457, cliente: 'Ricardo Alves', itens: '1x Kit Limpeza · 1x Kit Café', status: 'pronto', tipo: 'Retirada', hora: '09:12', min: 74, bairro: 'Bela Vista', obs: '' },
    { id: 2456, cliente: 'Beatriz Mendes', itens: '1x Cesta Premium', status: 'finalizado', tipo: 'Entrega', hora: '08:31', min: 0, bairro: 'Santa Luzia', obs: '' },
    { id: 2455, cliente: 'Camila Araújo', itens: '6x Leite · 1x Açúcar 5kg', status: 'finalizado', tipo: 'Retirada', hora: '08:14', min: 0, bairro: 'Primavera', obs: '' },
    { id: 2454, cliente: 'Paulo Henrique', itens: '2x Cesta Básica P', status: 'finalizado', tipo: 'Entrega', hora: '08:05', min: 0, bairro: 'Primavera', obs: '' },
  ],

  /* Cobranças / fiado. venc é offset em dias a partir de hoje (convertido no init) */
  cobrancas: [
    { id: 501, cliente: 'Carlos Pereira', desc: 'Venda #10257 — Cesta Hortifruti', valor: 69.90, emissao: 0, venc: 30, status: 'aberto' },
    { id: 502, cliente: 'Paulo Henrique', desc: 'Venda #10198 — 2x Cesta P', valor: 179.80, emissao: -35, venc: -5, status: 'aberto' },
    { id: 503, cliente: 'Eduardo Barbosa', desc: 'Venda #10170 — Cesta M', valor: 129.90, emissao: -40, venc: -10, status: 'aberto' },
    { id: 504, cliente: 'Antônio Nunes', desc: 'Venda #10211 — Cesta P', valor: 89.90, emissao: -20, venc: 10, status: 'aberto' },
    { id: 505, cliente: 'Gabriella Rocha', desc: 'Venda #10232 — Kit Limpeza', valor: 59.90, emissao: -12, venc: 18, status: 'aberto' },
    { id: 506, cliente: 'Associação Bairro Novo', desc: 'Pedido mensal — 10x Cesta M (parcela 2/2)', valor: 649.50, emissao: -30, venc: -1, status: 'aberto' },
    { id: 507, cliente: 'Luciana Ferreira', desc: 'Venda #10187 — Cesta G', valor: 179.90, emissao: -33, venc: -3, status: 'pago', pagoEm: -1 },
    { id: 508, cliente: 'Juliana Costa', desc: 'Venda #10150 — Cesta M', valor: 129.90, emissao: -45, venc: -15, status: 'pago', pagoEm: -14 },
  ],

  caixa: {
    aberto: true, abertura: '08:00', data: null, operador: 'Andre', saldoInicial: 200,
    movs: [
      { hora: '10:30', desc: 'Pagamento de frete — fornecedor', tipo: 'saida', valor: 100, resp: 'Andre', forma: 'Dinheiro' },
      { hora: '09:05', desc: 'Compra de sacolas e fitas', tipo: 'saida', valor: 80, resp: 'Juliana', forma: 'Dinheiro' },
    ],
  },

  estoque: [
    { id: 1, item: 'Arroz Tipo 1 5kg', cat: 'Alimentos', un: 'pct', qtd: 86, min: 40, custo: 21.50 },
    { id: 2, item: 'Feijão Carioca 1kg', cat: 'Alimentos', un: 'pct', qtd: 140, min: 60, custo: 6.40 },
    { id: 3, item: 'Óleo de Soja 900ml', cat: 'Alimentos', un: 'un', qtd: 28, min: 60, custo: 5.60 },
    { id: 4, item: 'Açúcar Cristal 5kg', cat: 'Alimentos', un: 'pct', qtd: 44, min: 30, custo: 17.00 },
    { id: 5, item: 'Café Torrado 500g', cat: 'Alimentos', un: 'pct', qtd: 52, min: 40, custo: 13.90 },
    { id: 6, item: 'Macarrão Espaguete 500g', cat: 'Alimentos', un: 'pct', qtd: 18, min: 50, custo: 3.30 },
    { id: 7, item: 'Sal Refinado 1kg', cat: 'Alimentos', un: 'pct', qtd: 75, min: 30, custo: 1.90 },
    { id: 8, item: 'Farinha de Trigo 1kg', cat: 'Alimentos', un: 'pct', qtd: 61, min: 30, custo: 4.20 },
    { id: 9, item: 'Fubá 1kg', cat: 'Alimentos', un: 'pct', qtd: 39, min: 25, custo: 3.10 },
    { id: 10, item: 'Sardinha em lata', cat: 'Alimentos', un: 'lata', qtd: 120, min: 80, custo: 4.80 },
    { id: 11, item: 'Molho de Tomate 340g', cat: 'Alimentos', un: 'un', qtd: 96, min: 60, custo: 2.40 },
    { id: 12, item: 'Leite em Pó 400g', cat: 'Alimentos', un: 'pct', qtd: 22, min: 25, custo: 14.90 },
    { id: 13, item: 'Leite Integral 1L', cat: 'Alimentos', un: 'cx', qtd: 144, min: 72, custo: 4.10 },
    { id: 14, item: 'Sabão em Pó 1kg', cat: 'Limpeza', un: 'cx', qtd: 34, min: 20, custo: 9.80 },
    { id: 15, item: 'Detergente 500ml', cat: 'Limpeza', un: 'un', qtd: 72, min: 40, custo: 2.10 },
    { id: 16, item: 'Papel Higiênico 12 rolos', cat: 'Limpeza', un: 'fd', qtd: 9, min: 15, custo: 16.50 },
    { id: 17, item: 'Caixa de papelão p/ cesta', cat: 'Embalagens', un: 'un', qtd: 210, min: 100, custo: 2.80 },
    { id: 18, item: 'Sacola reforçada', cat: 'Embalagens', un: 'un', qtd: 380, min: 200, custo: 0.45 },
  ],

  equipe: [
    { id: 1, nome: 'Andre Martins', cargo: 'Administrador', email: 'andre@bwcestabasica.com.br', tel: '(35) 99999-0001', vendas: 0, status: 'on' },
    { id: 2, nome: 'Juliana Prado', cargo: 'Caixa / Vendas', email: 'juliana@bwcestabasica.com.br', tel: '(35) 99999-0002', vendas: 0, status: 'on' },
    { id: 3, nome: 'Roberto Lima', cargo: 'Montagem de cestas', email: 'roberto@bwcestabasica.com.br', tel: '(35) 99999-0003', vendas: 0, status: 'on', tarefas: 14 },
    { id: 4, nome: 'Fabiana Dias', cargo: 'Entregas', email: 'fabiana@bwcestabasica.com.br', tel: '(35) 99999-0004', vendas: 0, status: 'away', tarefas: 6 },
    { id: 5, nome: 'Lucas Moreira', cargo: 'Estoque', email: 'lucas@bwcestabasica.com.br', tel: '(35) 99999-0005', vendas: 0, status: 'off', tarefas: 3 },
  ],

  historico: [
    { dia: 0, hora: '10:30', user: 'Andre', tipo: 'caixa', acao: 'Registrou saída de R$ 100,00 — Pagamento de frete' },
    { dia: 0, hora: '10:24', user: 'Andre', tipo: 'venda', acao: 'Registrou a venda #10261 para Maria Silva' },
    { dia: 0, hora: '10:22', user: 'Juliana', tipo: 'venda', acao: 'Registrou a venda #10260 para João Oliveira' },
    { dia: 0, hora: '10:05', user: 'Roberto', tipo: 'pedido', acao: 'Moveu o pedido #2460 para Em Montagem' },
    { dia: 0, hora: '09:51', user: 'Juliana', tipo: 'cobranca', acao: 'Gerou cobrança de R$ 69,90 para Carlos Pereira (fiado)' },
    { dia: 0, hora: '09:40', user: 'Lucas', tipo: 'estoque', acao: 'Entrada de 60 un de Sardinha em lata' },
    { dia: 0, hora: '09:05', user: 'Juliana', tipo: 'caixa', acao: 'Registrou saída de R$ 80,00 — Compra de sacolas' },
    { dia: 0, hora: '08:20', user: 'Andre', tipo: 'cliente', acao: 'Atualizou o cadastro de Beatriz Mendes' },
    { dia: 0, hora: '08:00', user: 'Andre', tipo: 'caixa', acao: 'Abriu o caixa com fundo de troco de R$ 200,00' },
    { dia: -1, hora: '18:12', user: 'Andre', tipo: 'caixa', acao: 'Fechou o caixa — saldo final R$ 1.465,20' },
    { dia: -1, hora: '17:40', user: 'Fabiana', tipo: 'pedido', acao: 'Finalizou a entrega do pedido #2453' },
    { dia: -1, hora: '16:05', user: 'Lucas', tipo: 'estoque', acao: 'Ajuste de inventário: Papel Higiênico (-2 fd)' },
    { dia: -1, hora: '14:30', user: 'Juliana', tipo: 'cliente', acao: 'Cadastrou o cliente Rafael Martins' },
    { dia: -1, hora: '11:02', user: 'Andre', tipo: 'sistema', acao: 'Alterou o preço da Cesta Básica G para R$ 179,90' },
  ],

  notificacoes: [
    { icon: 'alert', titulo: '3 cobranças vencidas', texto: 'Total de R$ 959,20 em atraso', lida: false, go: 'cobrancas' },
    { icon: 'warehouse', titulo: 'Estoque baixo', texto: 'Óleo de Soja, Macarrão e mais 2 itens', lida: false, go: 'estoque' },
    { icon: 'clipboard', titulo: 'Novo pedido #2463', texto: 'Juliana Costa · Entrega', lida: true, go: 'pedidos' },
  ],
};

/* ---------- Derivações iniciais ---------- */
(function initDB() {
  const prod = id => DB.produtos.find(p => p.id === id);
  DB.vendas.forEach(v => { v.total = +v.itens.reduce((a, i) => a + prod(i.p).preco * i.q, 0).toFixed(2); });
  DB.cobrancas.forEach(c => {
    c.emissao = isoDay(c.emissao); c.venc = isoDay(c.venc);
    if (c.pagoEm !== undefined) c.pagoEm = isoDay(c.pagoEm);
  });
  DB.caixa.data = isoDay(0);
  // Toda venda não-fiado entra no caixa como movimento
  DB.vendas.filter(v => v.pag !== 'Fiado').forEach(v => {
    DB.caixa.movs.push({ hora: v.hora, desc: `Venda #${v.id}`, tipo: 'entrada', valor: v.total, resp: v.resp, forma: v.pag });
  });
  DB.caixa.movs.sort((a, b) => b.hora.localeCompare(a.hora));
})();
