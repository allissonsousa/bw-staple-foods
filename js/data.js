/* =========================================================
   Dados mockados — tudo fica em memória (recarregar = resetar)
   Modelo: cliente (cadastro único) → ficha (= uma venda de cesta) → parcelas → pagamentos
   ========================================================= */

/* Conta que entrou pelo login (login.js grava em sessionStorage) */
const SESSION_USER = (() => { try { return JSON.parse(sessionStorage.getItem('bw_user')); } catch { return null; } })();

const DB = {
  user: SESSION_USER?.nome ? SESSION_USER : { nome: 'Bruno', cargo: 'Administrador', email: 'bruno@bwcestabasica.com.br' },

  empresa: {
    nome: 'BW Cesta Básica', cnpj: '12.345.678/0001-90', telefone: '(35) 3421-0000',
    whatsapp: '(35) 99999-0000', endereco: 'Rua das Flores, 210 — Centro, Pouso Alegre/MG',
    valorCesta: 760, parcelas: 2, prazos: [30, 60, 90], // prazos: dias até o vencimento de cada parcela
    // cidades: não há lista fixa; valem as cidades digitadas no cadastro de cada cliente
  },

  /* Bruno e Stefany entram no sistema; vendedores (lojistas) são só cadastro */
  equipe: [
    { id: 1, nome: 'Bruno', cargo: 'Administrador', email: 'bruno@bwcestabasica.com.br', tel: '(35) 99999-0001', acesso: true },
    { id: 2, nome: 'Stefany', cargo: 'Administradora', email: 'stefany@bwcestabasica.com.br', tel: '(35) 99999-0002', acesso: true },
    { id: 3, nome: 'Diego Almeida', cargo: 'Vendedor', email: '', tel: '(35) 99811-2030' },
    { id: 4, nome: 'Larissa Prado', cargo: 'Vendedor', email: '', tel: '(35) 99722-4150' },
    { id: 5, nome: 'Wesley Vieira', cargo: 'Vendedor', email: '', tel: '(35) 98833-6070' },
    { id: 6, nome: 'Rita Fonseca', cargo: 'Vendedor', email: '', tel: '(35) 98944-8190' },
  ],

  clientes: [
    { id: 1, nome: 'Maria Silva', tel: '(35) 99999-9999', cpf: '123.456.789-00', cidade: 'Pouso Alegre', bairro: 'Centro', end: 'Rua São Paulo, 145', vendedorId: 3, desde: -400, status: 'Ativo', obs: 'Prefere que passem pela manhã.' },
    { id: 2, nome: 'João Oliveira', tel: '(35) 98888-8888', cpf: '234.567.890-11', cidade: 'Pouso Alegre', bairro: 'Jardim América', end: 'Av. Brasil, 980', vendedorId: 3, desde: -300, status: 'Ativo', obs: '' },
    { id: 3, nome: 'Ana Souza', tel: '(35) 97777-7777', cpf: '345.678.901-22', cidade: 'Pouso Alegre', bairro: 'São Geraldo', end: 'Rua Ipê, 32', vendedorId: 4, desde: -380, status: 'Ativo', obs: '' },
    { id: 4, nome: 'Carlos Pereira', tel: '(35) 96666-6666', cpf: '456.789.012-33', cidade: 'Borda da Mata', bairro: 'Vila Nova', end: 'Rua Goiás, 77', vendedorId: 5, desde: -200, status: 'Ativo', obs: '' },
    { id: 5, nome: 'Fernanda Lima', tel: '(35) 99812-3344', cpf: '567.890.123-44', cidade: 'Pouso Alegre', bairro: 'Santa Luzia', end: 'Rua das Acácias, 12', vendedorId: 4, desde: -260, status: 'Ativo', obs: 'Portão azul, tocar interfone 2.' },
    { id: 6, nome: 'Paulo Henrique', tel: '(35) 99745-1020', cpf: '678.901.234-55', cidade: 'Congonhal', bairro: 'Vila Esperança', end: 'Rua Sabiá, 401', vendedorId: 5, desde: -160, status: 'Ativo', obs: '' },
    { id: 7, nome: 'Ricardo Alves', tel: '(35) 98420-5566', cpf: '789.012.345-66', cidade: 'Santa Rita do Sapucaí', bairro: 'Bela Vista', end: 'Av. Perimetral, 1500', vendedorId: 6, desde: -320, status: 'Ativo', obs: '' },
    { id: 8, nome: 'Juliana Costa', tel: '(35) 99133-7788', cpf: '890.123.456-77', cidade: 'Pouso Alegre', bairro: 'Centro', end: 'Rua Comendador José Garcia, 55', vendedorId: 3, desde: -240, status: 'Ativo', obs: '' },
    { id: 9, nome: 'Gabriella Rocha', tel: '(35) 98701-4455', cpf: '901.234.567-88', cidade: 'Estiva', bairro: 'Centro', end: 'Rua Tiradentes, 230', vendedorId: 6, desde: -180, status: 'Ativo', obs: '' },
    { id: 10, nome: 'Carlos Santos', tel: '(35) 99654-2211', cpf: '012.345.678-99', cidade: 'Borda da Mata', bairro: 'Rosário', end: 'Rua Itália, 18', vendedorId: 5, desde: -150, status: 'Inativo', obs: 'Mudou de cidade?' },
    { id: 11, nome: 'Carlos Souza', tel: '(35) 98321-9900', cpf: '111.222.333-44', cidade: 'Borda da Mata', bairro: 'Vila Nova', end: 'Rua Pará, 640', vendedorId: 5, desde: -280, status: 'Ativo', obs: '' },
    { id: 12, nome: 'Fernanda Lima Rocha', tel: '(35) 99288-1122', cpf: '222.333.444-55', cidade: 'Congonhal', bairro: 'Centro', end: 'Rua Beija-flor, 99', vendedorId: 5, desde: -90, status: 'Ativo', obs: '' },
    { id: 13, nome: 'Beatriz Mendes', tel: '(35) 99877-6655', cpf: '333.444.555-66', cidade: 'Santa Rita do Sapucaí', bairro: 'Centro', end: 'Rua Jasmim, 7', vendedorId: 6, desde: -450, status: 'Ativo', obs: 'Cliente desde a inauguração.' },
    { id: 14, nome: 'Rafael Martins', tel: '(35) 98112-3030', cpf: '444.555.666-77', cidade: 'Pouso Alegre', bairro: 'Bela Vista', end: 'Rua Ouro Fino, 310', vendedorId: 4, desde: -40, status: 'Ativo', obs: '' },
    { id: 15, nome: 'Luciana Ferreira', tel: '(35) 99540-8080', cpf: '555.666.777-88', cidade: 'Pouso Alegre', bairro: 'Centro', end: 'Praça Senador José Bento, 20', vendedorId: 3, desde: -330, status: 'Ativo', obs: '' },
    { id: 16, nome: 'Marcos Ribeiro', tel: '(35) 98765-4321', cpf: '666.777.888-99', cidade: 'Estiva', bairro: 'Pinhal', end: 'Rua Minas Gerais, 1201', vendedorId: 6, desde: -210, status: 'Inativo', obs: '' },
    { id: 17, nome: 'Patrícia Gomes', tel: '(35) 99321-6547', cpf: '777.888.999-00', cidade: 'Santa Rita do Sapucaí', bairro: 'Fernandes', end: 'Rua Holanda, 45', vendedorId: 6, desde: -230, status: 'Ativo', obs: '' },
    { id: 18, nome: 'Eduardo Barbosa', tel: '(35) 98543-2109', cpf: '888.999.000-11', cidade: 'Borda da Mata', bairro: 'Centro', end: 'Rua Bahia, 12', vendedorId: 5, desde: -140, status: 'Ativo', obs: '' },
    { id: 19, nome: 'Camila Araújo', tel: '(35) 99012-3456', cpf: '999.000.111-22', cidade: 'Congonhal', bairro: 'Primavera', end: 'Rua Andorinha, 56', vendedorId: 5, desde: -190, status: 'Ativo', obs: '' },
    { id: 20, nome: 'Rosa Aparecida Lopes', tel: '(35) 99410-2233', cpf: '101.202.303-44', cidade: 'Estiva', bairro: 'Centro', end: 'Av. Dr. Lisboa, 300', vendedorId: 6, desde: -270, status: 'Ativo', obs: 'Deixar recado com a vizinha se não estiver.' },
    { id: 21, nome: 'Sebastião Moreira', tel: '(35) 98620-4455', cpf: '202.303.404-55', cidade: 'Santa Rita do Sapucaí', bairro: 'Vila Operária', end: 'Rua Comunitária, 1', vendedorId: 6, desde: -120, status: 'Ativo', obs: '' },
    { id: 22, nome: 'Antônio Nunes', tel: '(35) 99666-1234', cpf: '121.343.565-78', cidade: 'Pouso Alegre', bairro: 'Santa Luzia', end: 'Rua Lírio, 210', vendedorId: 4, desde: -100, status: 'Ativo', obs: '' },
    { id: 23, nome: 'Helena Batista', tel: '(35) 99155-7788', cpf: '303.404.505-66', cidade: 'Borda da Mata', bairro: 'Rosário', end: 'Rua das Palmeiras, 88', vendedorId: 5, desde: -70, status: 'Ativo', obs: '' },
    { id: 24, nome: 'Jorge Teixeira', tel: '(35) 98277-9911', cpf: '404.505.606-77', cidade: 'Pouso Alegre', bairro: 'Primavera', end: 'Rua Sabiá, 77', vendedorId: 3, desde: -95, status: 'Ativo', obs: '' },
    { id: 25, nome: 'Denise Carvalho', tel: '(35) 99307-1188', cpf: '505.606.707-88', cidade: 'Cachoeira de Minas', bairro: 'Centro', end: 'Rua Coronel Pinto, 41', vendedorId: 6, desde: -130, status: 'Ativo', obs: '' },
    { id: 26, nome: 'Geraldo Pires', tel: '(35) 98455-3020', cpf: '606.707.808-99', cidade: 'Cachoeira de Minas', bairro: 'São José', end: 'Rua Padre Tiago, 210', vendedorId: 6, desde: -105, status: 'Ativo', obs: '' },
    { id: 27, nome: 'Lúcia Fernandes', tel: '(35) 99780-6612', cpf: '707.808.909-00', cidade: 'Careaçu', bairro: 'Centro', end: 'Rua Sete de Setembro, 85', vendedorId: 4, desde: -112, status: 'Ativo', obs: 'Trabalha à tarde; passar de manhã.' },
  ],

  /* Fichas (uma por venda). Formato compacto, convertido no init:
     [código, clienteId, dia da venda (offset a partir de hoje), pagamentos, extras]
     pagamento: [dia, valor, parcela, forma, hora?]  ·  extras: { valor, vendedorId, hora, por } */
  fichas: [
    ['0101', 1, -88, [[-58, 380, 1, 'PIX'], [-28, 380, 2, 'PIX']]],
    ['0102', 3, -86, [[-57, 380, 1, 'Dinheiro'], [-27, 380, 2, 'Dinheiro']]],
    ['0103', 4, -84, [[-55, 300, 1, 'Dinheiro'], [-24, 460, 2, 'Dinheiro']]],
    ['0104', 13, -82, [[-52, 760, 1, 'PIX']]],
    ['0105', 7, -80, [[-50, 380, 1, 'PIX'], [-21, 300, 2, 'PIX']]],
    ['0106', 9, -78, [[-49, 380, 1, 'Dinheiro'], [-18, 380, 2, 'Dinheiro']]],
    ['0107', 2, -75, [[-45, 380, 1, 'PIX'], [-15, 380, 2, 'PIX']]],
    ['0108', 6, -72, [[-41, 300, 1, 'Dinheiro']]],
    ['0109', 18, -70, []],
    ['0110', 15, -68, [[-38, 450, 1, 'PIX'], [-8, 310, 2, 'PIX']]],
    ['0111', 17, -66, [[-36, 380, 1, 'Cartão'], [-6, 380, 2, 'Cartão']]],
    ['0112', 11, -64, [[-34, 380, 1, 'Dinheiro']]],
    ['0113', 20, -62, [[-31, 380, 1, 'Dinheiro'], [-2, 380, 2, 'Dinheiro']]],
    ['0114', 8, -60, [[-30, 380, 1, 'PIX']]],
    ['0115', 5, -58, [[-28, 380, 1, 'PIX']]],
    ['0116', 21, -55, [[-25, 200, 1, 'Dinheiro']]],
    ['0117', 12, -52, [[-22, 380, 1, 'PIX']]],
    ['0118', 22, -50, []],
    ['0119', 24, -47, [[-17, 500, 1, 'PIX']]],
    ['0120', 1, -45, [[-15, 380, 1, 'PIX']]],
    ['0121', 19, -42, [[-12, 380, 1, 'Dinheiro']]],
    ['0122', 23, -40, [[-10, 350, 1, 'PIX']], { valor: 700 }],
    ['0123', 14, -37, []],
    ['0124', 13, -35, [[-5, 380, 1, 'PIX']]],
    ['0125', 3, -31, [[0, 380, 1, 'PIX', '09:15']]],
    ['0126', 2, -29, [[0, 300, 1, 'Dinheiro', '10:05']]],
    ['0127', 9, -25, []],
    ['0128', 4, -21, []],
    ['0129', 17, -17, []],
    ['0130', 7, -14, []],
    ['0131', 15, -10, []],
    ['0132', 6, -7, [], { vendedorId: 3 }],
    ['0133', 11, -3, []],
    ['0134', 20, -1, []],
    ['0135', 5, 0, [], { hora: '09:40' }],
    ['0136', 21, 0, [], { hora: '10:12', por: 'Stefany' }],
    // fichas mais antigas das cidades menores (no fim da lista para não mudar os ids das outras)
    ['0097', 25, -110, [[-80, 380, 1, 'PIX'], [-50, 380, 2, 'PIX']]],
    ['0098', 27, -104, [[-74, 380, 1, 'Dinheiro'], [-45, 380, 2, 'Dinheiro']]],
    ['0099', 26, -98, [[-68, 380, 1, 'Dinheiro']]],
    ['0100', 27, -92, [[-62, 380, 1, 'PIX'], [-31, 200, 2, 'PIX']]],
  ],

  caixa: {
    aberto: true, abertura: '08:00', data: null, operador: 'Bruno', saldoInicial: 200,
    movs: [
      { hora: '10:30', desc: 'Combustível — rota de cobrança', tipo: 'saida', valor: 100, resp: 'Bruno', forma: 'Dinheiro' },
      { hora: '09:05', desc: 'Compra de sacolas e fitas', tipo: 'saida', valor: 80, resp: 'Stefany', forma: 'Dinheiro' },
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

  historico: [
    { dia: 0, hora: '10:30', user: 'Bruno', tipo: 'caixa', acao: 'Registrou saída de R$ 100,00 — Combustível da rota de cobrança' },
    { dia: 0, hora: '10:12', user: 'Stefany', tipo: 'venda', acao: 'Lançou a venda da ficha 0136 para Sebastião Moreira (R$ 760,00)' },
    { dia: 0, hora: '10:05', user: 'Bruno', tipo: 'pagamento', acao: 'Recebeu R$ 300,00 de João Oliveira — ficha 0126, 1ª parcela (Dinheiro)' },
    { dia: 0, hora: '09:40', user: 'Bruno', tipo: 'venda', acao: 'Lançou a venda da ficha 0135 para Fernanda Lima (R$ 760,00)' },
    { dia: 0, hora: '09:15', user: 'Bruno', tipo: 'pagamento', acao: 'Recebeu R$ 380,00 de Ana Souza — ficha 0125, 1ª parcela (PIX)' },
    { dia: 0, hora: '09:05', user: 'Stefany', tipo: 'caixa', acao: 'Registrou saída de R$ 80,00 — Compra de sacolas' },
    { dia: 0, hora: '08:20', user: 'Bruno', tipo: 'cliente', acao: 'Atualizou o cadastro de Beatriz Mendes' },
    { dia: 0, hora: '08:00', user: 'Bruno', tipo: 'caixa', acao: 'Abriu o caixa com fundo de troco de R$ 200,00' },
    { dia: -1, hora: '18:12', user: 'Bruno', tipo: 'caixa', acao: 'Fechou o caixa — saldo final R$ 1.465,20' },
    { dia: -1, hora: '16:40', user: 'Stefany', tipo: 'venda', acao: 'Lançou a venda da ficha 0134 para Rosa Aparecida Lopes (R$ 760,00)' },
    { dia: -1, hora: '16:05', user: 'Stefany', tipo: 'estoque', acao: 'Ajuste de inventário: Papel Higiênico (-2 fd)' },
    { dia: -1, hora: '14:30', user: 'Stefany', tipo: 'cliente', acao: 'Cadastrou o cliente Helena Batista' },
    { dia: -1, hora: '11:02', user: 'Bruno', tipo: 'sistema', acao: 'Alterou o valor da cesta para R$ 760,00 (2× R$ 380,00)' },
  ],

  notificacoes: [], // montadas no início do app a partir das fichas
};

/* ---------- Derivações iniciais ---------- */
(function initDB() {
  const e = DB.empresa;
  const prazos = e.prazos;
  DB.clientes.forEach(c => { c.desde = isoDay(c.desde); });
  let pagId = 1;
  DB.fichas = DB.fichas.map(([codigo, clienteId, dia, pags, x = {}], i) => {
    const cli = DB.clientes.find(c => c.id === clienteId);
    const valor = x.valor || e.valorCesta;
    const parte = +(valor / e.parcelas).toFixed(2);
    return {
      id: i + 1, codigo, clienteId, vendedorId: x.vendedorId || cli.vendedorId,
      data: isoDay(dia), hora: x.hora || '', valor, obs: '',
      por: x.por || (i % 3 === 0 ? 'Stefany' : 'Bruno'),
      parcelas: Array.from({ length: e.parcelas }, (_, k) => ({
        n: k + 1,
        valor: k === e.parcelas - 1 ? +(valor - parte * (e.parcelas - 1)).toFixed(2) : parte,
        venc: isoDay(dia + (prazos[k] ?? 30 * (k + 1))),
      })),
      pagamentos: pags.map(([d, v, parcela, forma, hora]) => ({
        id: pagId++, data: isoDay(d), hora: hora || '', valor: v, parcela, forma, por: d === 0 ? 'Bruno' : (pagId % 2 ? 'Stefany' : 'Bruno'),
        noCaixa: d === 0, // os de hoje entraram no caixa aberto
      })),
    };
  });
  DB.caixa.data = isoDay(0);
  // Pagamentos recebidos hoje entram no caixa
  DB.fichas.forEach(f => f.pagamentos.filter(p => p.data === DB.caixa.data).forEach(p => {
    const cli = DB.clientes.find(c => c.id === f.clienteId);
    DB.caixa.movs.push({ hora: p.hora || '09:00', desc: `Pagamento ficha ${f.codigo} — ${p.parcela}ª parcela · ${cli.nome}`, tipo: 'entrada', valor: p.valor, resp: p.por, forma: p.forma });
  }));
  DB.caixa.movs.sort((a, b) => b.hora.localeCompare(a.hora));
})();
