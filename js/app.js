/* =========================================================
   BW Cesta Básica — app (roteamento por hash + telas)
   Fluxo do negócio: o vendedor entrega a cesta na hora; Bruno cadastra o cliente
   uma única vez e lança a venda numa ficha. A ficha guarda as parcelas
   (2× R$ 380 por padrão) e os pagamentos; o que faltar ou sobrar numa parcela
   passa para a próxima.
   ========================================================= */

const NAV = [
  { id: 'inicio', label: 'Início', icon: 'home' },
  { id: 'clientes', label: 'Clientes', icon: 'users' },
  { id: 'fichario', label: 'Fichário', icon: 'folder' },
  { id: 'vendas', label: 'Vendas', icon: 'cart' }, // Vendas e Pedidos (status das vendas) numa tela só
  { id: 'cobrancas', label: 'Cobranças', icon: 'receipt' },
  { id: 'caixa', label: 'Caixa', icon: 'register' },
  { id: 'estoque', label: 'Estoque', icon: 'warehouse' },
  { id: 'relatorios', label: 'Relatórios', icon: 'chart' },
  { id: 'equipe', label: 'Equipe', icon: 'badge' },
  { id: 'historico', label: 'Histórico', icon: 'history' },
  { id: 'configuracoes', label: 'Configurações', icon: 'settings' },
];
/* Barra inferior do celular; o item do meio (BOTTOM_FEATURED) vira um botão de destaque.
   O restante do menu abre pelo ☰ do topo. */
const BOTTOM_NAV = ['inicio', 'fichario', 'clientes', 'vendas', 'cobrancas'];
const BOTTOM_FEATURED = 'clientes';
/* Endereços antigos que continuam funcionando (Pedidos foi unida a Vendas) */
const ROTAS_ANTIGAS = { pedidos: 'vendas' };

const FORMAS = ['Dinheiro', 'PIX', 'Cartão'];
/* Cores das séries dos gráficos. Validadas com o validador da skill de dataviz contra a
   superfície dos cartões (#F8F7F5): banda de luminosidade, croma mínimo, separação para
   daltonismo (todos os pares) e contraste ≥ 3:1. Espelhadas no CSS em --series-1..3. */
const SERIES = ['#9C5A2B', '#009690', '#6B55C0'];
const PAY_COLOR = { Dinheiro: SERIES[0], PIX: SERIES[1], 'Cartão': SERIES[2] };
const PAY_ICON = { Dinheiro: 'cash', PIX: 'pix', 'Cartão': 'creditCard' };
const IMG_CESTA = 'assets/cesta-basica.jpg';

/* Status de pagamento padrão no Fichário e em Vendas: as fichas quitadas ficam de fora */
const STATUS_PADRAO = 'aberto';
const FILTRO_VAZIO = () => ({ cidades: [], codigo: '', nome: '', vendedores: [], status: STATUS_PADRAO });
const inicioDoMes = () => `${isoDay(0).slice(0, 8)}01`;
const state = {
  route: 'inicio',
  f: FILTRO_VAZIO(), // filtros comuns: valem em Clientes, Fichário, Vendas e Cobranças (o status só no Fichário e em Vendas)
  home: { cidades: [], de: inicioDoMes(), ate: isoDay(0), tabela: false },
  cobFilter: 'pendentes',
  vendasPer: 'tudo',
  cliStatus: 'Todos',
  estQ: '', estLow: false,
  rel: { per: '30d', cidades: [], vendedores: [], tabela: false },
  histFilter: 'todos',
};

/* =========================================================
   DOMÍNIO: fichas, parcelas e pagamentos
   ========================================================= */
const EPS = 0.005;
const hoje = () => isoDay(0);
const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
const money = v => (Number(v) || 0).toFixed(2).replace('.', ',');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
/* Código da ficha comparado sem zeros à esquerda: "0108" = "108" */
const codKey = c => { const s = norm(c); return /^\d+$/.test(s) ? String(parseInt(s, 10)) : s; };
const cliente = id => DB.clientes.find(c => c.id === id);
const membro = id => DB.equipe.find(e => e.id === id);
const vendedores = () => DB.equipe.filter(e => e.cargo === 'Vendedor');
const ficha = id => DB.fichas.find(f => f.id === id);
const fichasDo = clienteId => DB.fichas.filter(f => f.clienteId === clienteId);
const firstName = n => String(n || '').split(' ')[0];
const nextId = arr => arr.length ? Math.max(...arr.map(x => x.id)) + 1 : 1;
const saldoCaixa = () => DB.caixa.saldoInicial + sum(DB.caixa.movs.map(m => m.tipo === 'entrada' ? m.valor : -m.valor));
const log = (tipo, acao) => DB.historico.unshift({ dia: 0, hora: nowHM(), user: DB.user.nome, tipo, acao });
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const addDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const weekday = iso => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
const prazoDe = k => DB.empresa.prazos[k] ?? 30 * (k + 1);
const byNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
const byEndereco = (a, b) => String(a.bairro).localeCompare(String(b.bairro), 'pt-BR') || String(a.end).localeCompare(String(b.end), 'pt-BR', { numeric: true });
const maisRecente = (a, b) => b.data.localeCompare(a.data) || (b.hora || '').localeCompare(a.hora || '') || b.id - a.id;

/* Divide o valor da cesta em n parcelas; a última absorve os centavos */
function dividir(valor, n) {
  const parte = r2(valor / n);
  return Array.from({ length: n }, (_, k) => (k === n - 1 ? r2(valor - parte * (n - 1)) : parte));
}

/* Situação completa de uma ficha.
   Cada parcela deve o seu valor mais a diferença da anterior. Quando uma parcela recebe
   pagamento ela fecha, e a diferença (faltou ou sobrou) passa para a próxima.
   O que faltar na última parcela fica em aberto nela mesma, até quitar. */
function fichaResumo(f) {
  const t = hoje(), n = f.parcelas.length;
  const totalPago = r2(sum(f.pagamentos.map(p => p.valor)));
  const saldo = r2(Math.max(0, f.valor - totalPago));
  let carry = 0;
  const parcelas = f.parcelas.map((p, i) => {
    const ultima = i === n - 1;
    const carryIn = carry;
    const devido = r2(p.valor + carryIn);
    const pags = f.pagamentos.filter(x => x.parcela === p.n);
    const pago = r2(sum(pags.map(x => x.valor)));
    const fechada = pags.length > 0;
    const falta = r2(devido - pago);
    carry = ultima ? 0 : fechada ? falta : (devido < 0 ? devido : 0);
    let st;
    if (fechada) st = falta <= EPS ? 'paga' : !ultima ? 'diferenca' : p.venc < t ? 'vencida' : 'parcial';
    else if (devido <= EPS) st = 'coberta';
    else st = p.venc < t ? 'vencida' : p.venc === t ? 'hoje' : 'aberta';
    const ultimoPag = pags.length ? pags.reduce((a, b) => (b.data > a.data ? b : a)) : null;
    return { ...p, ultima, carryIn, devido, pago, falta, fechada, st, ultimoPag, atraso: st === 'vencida' ? diasEntre(p.venc, t) : 0 };
  });
  let st = 'quitada', atual = null;
  if (saldo > EPS) {
    atual = parcelas.find(p => !p.fechada && p.devido > EPS) || parcelas[n - 1];
    st = atual.venc < t ? 'atrasada' : atual.fechada ? 'parcial' : `ag${atual.n}`;
  }
  return { f, parcelas, totalPago, saldo, st, atual, pct: f.valor ? Math.min(100, (totalPago / f.valor) * 100) : 0 };
}

/* Parcela marcada automaticamente: a primeira que ainda não recebeu pagamento */
const parcelaAuto = r => (r.parcelas.find(p => !p.fechada && p.devido > EPS) || r.parcelas[r.parcelas.length - 1]).n;
/* Valor sugerido no pagamento: o que a parcela ainda deve (nunca mais que o saldo) */
function sugestaoValor(r, n) {
  const p = r.parcelas[n - 1];
  return r2(Math.min(r.saldo, p.falta > EPS ? p.falta : r.saldo));
}

function registrarPagamento(f, { valor, parcela, data, forma }) {
  const antes = fichaResumo(f);
  valor = r2(valor);
  data = data || hoje();
  if (!(valor > 0)) return { ok: false, erro: 'Informe um valor maior que zero.' };
  if (valor > antes.saldo + EPS) return { ok: false, erro: `O valor passa do que falta na ficha (${brl(antes.saldo)}).` };
  if (data > hoje()) return { ok: false, erro: 'A data do pagamento não pode ser futura.' };
  if (!f.parcelas.some(p => p.n === parcela)) return { ok: false, erro: 'Escolha a parcela.' };
  const cli = cliente(f.clienteId);
  const noCaixa = data === hoje() && DB.caixa.aberto;
  const pag = {
    id: Math.max(0, ...DB.fichas.flatMap(x => x.pagamentos.map(p => p.id))) + 1,
    data, hora: data === hoje() ? nowHM() : '', valor, parcela, forma, por: DB.user.nome, noCaixa,
  };
  f.pagamentos.push(pag);
  if (noCaixa) DB.caixa.movs.unshift({ hora: pag.hora, desc: `Pagamento ficha ${f.codigo} — ${parcela}ª parcela · ${cli.nome}`, tipo: 'entrada', valor, resp: DB.user.nome, forma });
  log('pagamento', `Recebeu ${brl(valor)} de ${cli.nome} — ficha ${f.codigo}, ${parcela}ª parcela (${forma})`);
  return { ok: true, pag, antes, depois: fichaResumo(f), noCaixa };
}

/* "Quitar tudo": um pagamento para cada parcela pendente, no valor que ela deve */
function quitarFicha(f, { data, forma }) {
  const feitos = [];
  for (let i = 0; i <= f.parcelas.length; i++) {
    const r = fichaResumo(f);
    if (r.saldo <= EPS) break;
    const res = registrarPagamento(f, { valor: Math.min(r.atual.falta, r.saldo), parcela: r.atual.n, data, forma });
    if (!res.ok) return { ok: false, erro: res.erro, feitos };
    feitos.push(res.pag);
  }
  return { ok: true, feitos, total: r2(sum(feitos.map(p => p.valor))), noCaixa: feitos.some(p => p.noCaixa) };
}

function estornarPagamento(f, pagId) {
  const i = f.pagamentos.findIndex(p => p.id === pagId);
  if (i < 0) return null;
  const [p] = f.pagamentos.splice(i, 1);
  const cli = cliente(f.clienteId);
  if (p.noCaixa && p.data === hoje() && DB.caixa.aberto) {
    DB.caixa.movs.unshift({ hora: nowHM(), desc: `Estorno — pagamento ficha ${f.codigo} (${p.parcela}ª parcela)`, tipo: 'saida', valor: p.valor, resp: DB.user.nome, forma: p.forma });
  }
  log('pagamento', `Estornou ${brl(p.valor)} da ficha ${f.codigo} — ${cli.nome}, ${p.parcela}ª parcela`);
  return p;
}

/* Próximo código da ficha: sequencial de 4 dígitos (editável na tela) */
function proximoCodigo() {
  const nums = DB.fichas.map(f => parseInt(f.codigo, 10)).filter(n => !isNaN(n));
  return String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0');
}
const codigoExiste = (cod, exceptId) => DB.fichas.some(f => f.id !== exceptId && codKey(f.codigo) === codKey(cod));

/* ---------- Filtros comuns: cidades, código da ficha, nome, vendedores e status de pagamento ---------- */
const naLista = (sel, v) => !sel.length || sel.includes(v); // nada marcado = todos
const naCidade = naLista;
/* Cidades: não há lista fixa. A cidade é digitada no cadastro do cliente, e os filtros
   mostram as cidades que aparecem nos clientes, em ordem alfabética. */
const ordemPt = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
const listaCidades = () => [...new Set(DB.clientes.map(c => c.cidade).filter(Boolean))].sort(ordemPt);
/* Cidade digitada: sem espaços sobrando e, se já existe com outra grafia (maiúsculas ou
   acentos, ex.: "careacu"), fica a grafia que já está nos clientes, para os filtros juntarem */
function cidadeCanonica(s) {
  const t = String(s ?? '').trim().replace(/\s+/g, ' ');
  return listaCidades().find(c => norm(c) === norm(t)) || t;
}
/* Tira dos filtros as cidades que ficaram sem cliente (ex.: o único cliente mudou de cidade) */
function podarCidades() {
  const ok = listaCidades();
  [state.f, state.home, state.rel].forEach(s => { s.cidades = s.cidades.filter(c => ok.includes(c)); });
}
/* Listas com várias escolhas (campos.js): cidades e vendedores */
const MULTI = {
  cidades: { icon: 'mapPin', titulo: 'Cidades', escolha: 'Escolha as cidades', todos: 'Todas as cidades', varios: 'cidades', fala: 'todas',
    opts: () => listaCidades().map(c => ({ v: c, l: c })) },
  vendedores: { icon: 'user', titulo: 'Vendedores', escolha: 'Escolha os vendedores', todos: 'Todos os vendedores', varios: 'vendedores', fala: 'todos',
    opts: () => vendedores().map(v => ({ v: v.id, l: v.nome })) },
};
const filtroAtivo = (comStatus = false) => {
  const f = state.f;
  return !!(!multiTodos(MULTI.cidades, f.cidades) || !multiTodos(MULTI.vendedores, f.vendedores) || f.codigo.trim() || f.nome.trim() || (comStatus && f.status !== STATUS_PADRAO));
};
function filtrarFichas(list, flt = state.f) {
  const cod = codKey(flt.codigo), nome = norm(flt.nome);
  return list.filter(f => {
    const c = cliente(f.clienteId);
    return naLista(flt.cidades, c.cidade)
      && naLista(flt.vendedores, f.vendedorId)
      && (!cod || codKey(f.codigo).includes(cod))
      && (!nome || norm(c.nome).includes(nome));
  });
}
function filtrarClientes(list, flt = state.f) {
  const cod = codKey(flt.codigo), nome = norm(flt.nome);
  return list.filter(c => naLista(flt.cidades, c.cidade)
    && naLista(flt.vendedores, c.vendedorId)
    && (!nome || norm(c.nome).includes(nome))
    && (!cod || fichasDo(c.id).some(f => codKey(f.codigo).includes(cod))));
}
/* Status de pagamento (Fichário e Vendas). "Em aberto" = tudo o que ainda não foi quitado */
const statusOk = (st, s = state.f.status) => s === 'todos' || (s === 'aberto' ? st !== 'quitada' : st === s);
function statusOpcoes() {
  const n = Math.max(2, ...DB.fichas.map(f => f.parcelas.length));
  return [['todos', 'Todos os status'], ['aberto', 'Em aberto'], ...Array.from({ length: n }, (_, k) => [`ag${k + 1}`, `Aguardando ${k + 1}ª`]),
    ['parcial', 'Parcial'], ['atrasada', 'Atrasada'], ['quitada', 'Quitada']];
}
/* Agrupa por cidade, em ordem alfabética */
function porCidade(items, cidadeDe) {
  return [...new Set(items.map(cidadeDe))].sort(ordemPt).map(c => [c, items.filter(it => cidadeDe(it) === c)]);
}

/* ---------- Períodos ---------- */
const DATA_MIN = '2020-01-01'; // datas digitadas antes disso são ignoradas (ex.: o ano "0002" no meio da digitação)
function periodoRange(per, de, ate) {
  const t = hoje();
  switch (per) {
    case 'hoje': return [t, t];
    case '7d': return [isoDay(-6), t];
    case 'mes': return [`${t.slice(0, 8)}01`, t];
    case '90d': return [isoDay(-89), t];
    case 'tudo': return [DB.fichas.reduce((m, f) => (f.data < m ? f.data : m), t), t];
    case 'custom': return de && ate ? (de <= ate ? [de, ate] : [ate, de]) : [isoDay(-29), t];
    default: return [isoDay(-29), t]; // 30d
  }
}
const naFaixa = (iso, [a, b]) => iso >= a && iso <= b;
/* "hoje", "este mês", "05/12/2026" ou "01/12 a 13/12" */
function rangeTexto([a, b]) {
  const t = hoje();
  if (a === b) return a === t ? 'hoje' : fmtDate(a);
  if (b === t && a === inicioDoMes()) return 'este mês';
  return a.slice(0, 4) === b.slice(0, 4) ? `${fmtShort(a)} a ${fmtShort(b)}` : `${fmtDate(a)} a ${fmtDate(b)}`;
}

/* Séries vendido × recebido. Até 45 dias: por dia; até ~1 ano: por semana; acima disso: por mês.
   Períodos menores que 7 dias mostram a semana até o fim do período, para dar contexto. */
const mesNome = (iso, month) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { month }).replace('.', '');
const fimDoMes = iso => { const d = new Date(`${iso.slice(0, 7)}-01T12:00:00`); d.setMonth(d.getMonth() + 1, 0); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
function serieVendas(range, fichas) {
  let [a, b] = range;
  const contexto = diasEntre(a, b) + 1 < 7;
  if (contexto) a = addDias(b, -6);
  const dias = diasEntre(a, b) + 1, modo = dias > 400 ? 'mes' : dias > 45 ? 'semana' : 'dia';
  const buckets = [];
  if (modo === 'dia') for (let i = 0; i < dias; i++) { const d = addDias(a, i); buckets.push([d, d]); }
  else if (modo === 'semana') for (let fim = b; fim >= a; fim = addDias(fim, -7)) { const ini = addDias(fim, -6); buckets.unshift([ini < a ? a : ini, fim]); }
  else for (let ini = `${a.slice(0, 7)}-01`; ini <= b; ini = addDias(fimDoMes(ini), 1)) buckets.push([ini < a ? a : ini, fimDoMes(ini) > b ? b : fimDoMes(ini)]);
  const pags = fichas.flatMap(f => f.pagamentos);
  const t = hoje();
  const rotulo = {
    dia: ([d]) => [weekday(d), fmtShort(d)],
    semana: ([, e]) => ['sem.', fmtShort(e)],
    mes: ([d]) => [mesNome(d, 'short'), d.slice(0, 4)],
  }[modo];
  const dica = {
    dia: ([d]) => (d === t ? `Hoje, ${fmtDate(d)}` : `${weekday(d)}, ${fmtDate(d)}`),
    semana: ([d, e]) => `Semana de ${fmtShort(d)} a ${fmtShort(e)}`,
    mes: ([d]) => firstUp(`${mesNome(d, 'long')} de ${d.slice(0, 4)}`),
  }[modo];
  const nome = {
    dia: ([d]) => (d === t ? `Hoje, ${fmtShort(d)}` : `${weekday(d)}, ${fmtShort(d)}`),
    semana: ([d, e]) => `${fmtShort(d)} a ${fmtShort(e)}`,
    mes: ([d]) => firstUp(`${mesNome(d, 'short')}/${d.slice(0, 4)}`),
  }[modo];
  return {
    buckets, modo, contexto,
    unidade: { dia: 'por dia', semana: 'por semana', mes: 'por mês' }[modo],
    coluna: { dia: 'Dia', semana: 'Semana', mes: 'Mês' }[modo],
    vendido: buckets.map(k => sum(fichas.filter(f => naFaixa(f.data, k)).map(f => f.valor))),
    recebido: buckets.map(k => sum(pags.filter(p => naFaixa(p.data, k)).map(p => p.valor))),
    labels: buckets.map(rotulo),
    tips: buckets.map(dica),
    nomes: buckets.map(nome),
  };
}

/* ---------- Notificações (montadas a partir dos dados) ---------- */
const lidas = new Set();
function buildNotificacoes() {
  const t = hoje();
  const abertas = DB.fichas.map(fichaResumo).filter(r => r.st !== 'quitada');
  const venc = abertas.flatMap(r => r.parcelas.filter(p => p.st === 'vencida').map(p => ({ p, r })));
  const hojeL = abertas.flatMap(r => r.parcelas.filter(p => p.st === 'hoje').map(p => ({ p, r })));
  const low = DB.estoque.filter(e => e.qtd < e.min);
  const pagHoje = DB.fichas.flatMap(f => f.pagamentos.filter(p => p.data === t).map(p => ({ p, f })))
    .sort((a, b) => (b.p.hora || '').localeCompare(a.p.hora || '') || b.p.id - a.p.id);
  const out = [];
  if (venc.length) {
    const tot = sum(venc.map(x => x.p.falta));
    out.push({ key: `venc:${venc.length}:${tot}`, icon: 'alert', titulo: `${plural(venc.length, 'parcela vencida', 'parcelas vencidas')}`, texto: `${brl(tot)} em atraso · ${plural(new Set(venc.map(x => x.r.f.clienteId)).size, 'cliente', 'clientes')}`, go: 'cobrancas', cob: 'vencidas' });
  }
  if (hojeL.length) out.push({ key: `hoje:${t}:${hojeL.length}`, icon: 'calendar', titulo: hojeL.length === 1 ? '1 parcela vence hoje' : `${hojeL.length} parcelas vencem hoje`, texto: hojeL.slice(0, 2).map(x => `${firstName(cliente(x.r.f.clienteId).nome)} · ficha ${x.r.f.codigo}`).join(', '), go: 'cobrancas', cob: 'semana' });
  pagHoje.slice(0, 2).forEach(({ p, f }) => out.push({ key: `pag:${p.id}`, icon: 'dollar', titulo: `Pagamento de ${brl(p.valor)}`, texto: `${cliente(f.clienteId).nome} · ficha ${f.codigo}, ${p.parcela}ª parcela`, go: 'fichario', ficha: f.id }));
  if (low.length) out.push({ key: `est:${low.length}`, icon: 'warehouse', titulo: `${plural(low.length, 'item abaixo', 'itens abaixo')} do mínimo`, texto: low.slice(0, 2).map(e => e.item).join(', ') + (low.length > 2 ? '…' : ''), go: 'estoque' });
  DB.notificacoes = out.map(n => ({ ...n, lida: lidas.has(n.key) }));
}

/* =========================================================
   SHELL
   ========================================================= */
function renderShell() {
  $('#sbBrand').innerHTML = brandHTML();
  $('#topLogo').innerHTML = logoHTML('compact');
  $('#sbUser').innerHTML = `
    <span class="avatar">${initials(DB.user.nome)}</span>
    <div><strong>${esc(DB.user.nome)}</strong><span>${esc(DB.user.cargo)}</span></div>
    <a class="icon-btn" href="index.html" title="Sair" aria-label="Sair">${icon('logout')}</a>`;
  $('#greetName').textContent = `Olá, ${DB.user.nome}!`;
  $('#greetDate').textContent = longDate();
  $('#avatarBtn').textContent = initials(DB.user.nome);
  $('#ddProfile').innerHTML = `<span class="avatar">${initials(DB.user.nome)}</span><div><strong>${esc(DB.user.nome)}</strong><span>${esc(DB.user.email)}</span></div>`;
  $('#sbNav').addEventListener('scroll', updateNavFade, { passive: true });
  window.addEventListener('resize', updateNavFade);
  renderChrome();
}

/* Esmaece a borda do menu lateral quando há itens escondidos acima/abaixo */
function updateNavFade() {
  const n = $('#sbNav');
  n.classList.toggle('fade-top', n.scrollTop > 2);
  n.classList.toggle('fade-bottom', n.scrollTop + n.clientHeight < n.scrollHeight - 2);
}
/* Garante que o item da página atual esteja visível (fora da área esmaecida) */
function revealActiveNav() {
  const n = $('#sbNav'), a = $('.sb-link.active', n), pad = 32;
  if (!a) return;
  if (a.offsetTop < n.scrollTop + pad) n.scrollTop = a.offsetTop - pad;
  else if (a.offsetTop + a.offsetHeight > n.scrollTop + n.clientHeight - pad) n.scrollTop = a.offsetTop + a.offsetHeight - n.clientHeight + pad;
}

/* Partes do layout que mudam com os dados: menu, badges, caixa, notificações */
function renderChrome() {
  const badges = {
    cobrancas: sum(DB.fichas.map(f => fichaResumo(f).parcelas.filter(p => p.st === 'vencida').length)),
    estoque: DB.estoque.filter(e => e.qtd < e.min).length,
  };
  $('#sbNav').innerHTML = NAV.map(n => `
    <a class="sb-link ${state.route === n.id ? 'active' : ''}" href="#/${n.id}" ${state.route === n.id ? 'aria-current="page"' : ''}>
      ${icon(n.icon)}<span>${n.label}</span>${badges[n.id] ? `<span class="sb-badge">${badges[n.id]}</span>` : ''}
    </a>`).join('');
  updateNavFade();
  $('#bottomNav').innerHTML = BOTTOM_NAV.map(id => {
    const n = NAV.find(x => x.id === id), on = state.route === id;
    const cur = on ? 'aria-current="page"' : '';
    if (id === BOTTOM_FEATURED) return `<a class="bn-item bn-featured ${on ? 'active' : ''}" href="#/${id}" aria-label="${n.label}" title="${n.label}" ${cur}><span class="bn-fab">${icon(n.icon)}</span></a>`;
    return `<a class="bn-item ${on ? 'active' : ''}" href="#/${id}" ${cur}>${icon(n.icon)}<span>${n.label}</span></a>`;
  }).join('');

  const pill = $('#caixaPill');
  pill.classList.toggle('closed', !DB.caixa.aberto);
  pill.innerHTML = `<span class="dot"></span>${DB.caixa.aberto ? 'Caixa Aberto' : 'Caixa Fechado'}`;

  buildNotificacoes();
  const unread = DB.notificacoes.filter(n => !n.lida).length;
  $('#bellCount').textContent = unread;
  $('#bellCount').classList.toggle('hidden', !unread);
  $('#notifList').innerHTML = DB.notificacoes.length ? DB.notificacoes.map((n, i) => `
    <button class="dd-item ${n.lida ? '' : 'unread'}" data-action="openNotif" data-i="${i}">
      <span class="n-ico">${icon(n.icon)}</span><div><p>${esc(n.titulo)}</p><span>${esc(n.texto)}</span></div>
    </button>`).join('') : `<div class="empty">${icon('bell')}<strong>Tudo em dia</strong>Nenhuma notificação</div>`;
}

/* =========================================================
   ROTEADOR
   ========================================================= */
const VIEWS = {};
const AFTER = {};

function route() {
  let id = location.hash.replace(/^#\/?/, '') || 'inicio';
  if (ROTAS_ANTIGAS[id]) {
    id = ROTAS_ANTIGAS[id];
    const url = new URL(location.href); url.hash = `#/${id}`; // endereço completo: funciona mesmo com <base>
    history.replaceState(null, '', url.href);
  }
  state.route = VIEWS[id] ? id : 'inicio';
  fecharPainel();
  const view = $('#view');
  view.innerHTML = VIEWS[state.route]();
  enhanceFields(view);
  view.style.animation = 'none'; void view.offsetWidth; view.style.animation = '';
  AFTER[state.route]?.();
  renderChrome();
  revealActiveNav();
  updateNavFade();
  closeSidebar();
  closeDropdowns();
  document.title = `${NAV.find(n => n.id === state.route).label} · BW Cesta Básica`;
  window.scrollTo(0, 0);
}
/* Re-renderiza a tela atual sem rolar para o topo */
function refresh() {
  const y = window.scrollY;
  fecharPainel();
  $('#view').innerHTML = VIEWS[state.route]();
  enhanceFields($('#view'));
  AFTER[state.route]?.();
  renderChrome();
  window.scrollTo(0, y);
}
const go = r => { if (location.hash === `#/${r}`) route(); else location.hash = `#/${r}`; };

/* ---------- Pequenos componentes ---------- */
/* trend: 'up'/'down' = variação (com seta); 'alert' = algo pede atenção (vermelho, sem seta); 'neutral' = só texto */
function kpi({ dark, icon: ic, label, value, delta, trend = 'up', compact }) {
  const dIcon = trend === 'up' ? icon('arrowUp') : trend === 'down' ? icon('arrowDown') : '';
  const dCls = { neutral: 'neutral', down: 'down', alert: 'attn' }[trend] || ''; // 'attn': não confundir com a caixa .alert
  return `<div class="kpi ${dark ? 'dark' : ''} ${compact ? 'compact' : ''}">
    <span class="kpi-ico">${icon(ic)}</span>
    <div style="min-width:0">
      <div class="kpi-label">${label}</div>
      <div class="kpi-value">${value}</div>
      ${delta ? `<div class="kpi-delta ${dCls}">${dIcon}${delta}</div>` : ''}
    </div>
  </div>`;
}
const payTag = p => `<span class="pay"><i style="background:${PAY_COLOR[p] || 'var(--brand-300)'}"></i>${esc(p)}</span>`;
const pageHead = (title, sub, actions = '') => `<div class="page-head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;
const emptyState = (ic, title, text) => `<div class="empty">${icon(ic)}<strong>${title}</strong>${text}</div>`;
const chips = (items, active, action, extra = '') => `<div class="chips" role="tablist">${items.map(it => {
  const [val, label, n] = Array.isArray(it) ? it : [it, it];
  return `<button class="chip ${active === val ? 'active' : ''}" data-action="${action}" data-val="${esc(val)}" role="tab" aria-selected="${active === val}" ${extra}>${label}${n !== undefined ? ` <span class="n">${n}</span>` : ''}</button>`;
}).join('')}</div>`;
const segView = (tabela, action) => `<div class="seg seg-sm" role="group" aria-label="Visualização">
  <button class="${tabela ? '' : 'active'}" data-action="${action}" data-val="grafico" aria-pressed="${!tabela}">${icon('chart')}Gráfico</button>
  <button class="${tabela ? 'active' : ''}" data-action="${action}" data-val="tabela" aria-pressed="${tabela}">${icon('list')}Tabela</button></div>`;

/* Status da ficha e das parcelas: sempre texto + cor (e ícone nos estados críticos) */
const fichaStLabel = st => (st.startsWith('ag') ? `Aguardando ${st.slice(2)}ª` : { parcial: 'Parcial', atrasada: 'Atrasada', quitada: 'Quitada' }[st]);
const fichaStCls = st => ({ parcial: 'warn', atrasada: 'danger', quitada: 'success' }[st] || 'info');
const fichaBadge = st => `<span class="badge ${fichaStCls(st)}">${st === 'atrasada' ? icon('alert') : st === 'quitada' ? icon('check') : ''}${fichaStLabel(st)}</span>`;
const PARC_ST = {
  paga: ['Paga', 'success'], coberta: ['Paga', 'success'], diferenca: ['Paga parcial', 'warn'],
  parcial: ['Parcial', 'warn'], vencida: ['Vencida', 'danger'], hoje: ['Vence hoje', 'warn'], aberta: ['A vencer', 'outline'],
};
const parcBadge = p => `<span class="badge ${PARC_ST[p.st][1]}">${p.st === 'vencida' ? icon('alert') : ['paga', 'coberta'].includes(p.st) ? icon('check') : ''}${PARC_ST[p.st][0]}</span>`;
const PAGAS = ['paga', 'coberta', 'diferenca'];

/* Notas de uma parcela: de onde veio a diferença, quanto faltou/sobrou e atraso */
function parcelaNotas(p) {
  const n = [];
  if (Math.abs(p.carryIn) > EPS) n.push(`<span class="muted">${brl(p.valor)} ${p.carryIn > 0 ? '+' : '−'} ${brl(Math.abs(p.carryIn))} da ${p.n - 1}ª</span>`);
  if (p.fechada && Math.abs(p.falta) > EPS) n.push(`<span class="muted">Pago ${brl(p.pago)}</span>`);
  if (p.st === 'diferenca') n.push(`<span class="falta">Faltou ${brl(p.falta)} → somado à ${p.n + 1}ª</span>`);
  else if (p.fechada && !p.ultima && p.falta < -EPS) n.push(`<span class="text-success">Sobrou ${brl(-p.falta)} → abatido da ${p.n + 1}ª</span>`);
  else if (p.fechada && p.falta > EPS) n.push(`<span class="falta">Falta ${brl(p.falta)}</span>`);
  if (p.st === 'vencida') n.push(`<span class="falta">${plural(p.atraso, 'dia', 'dias')} de atraso</span>`);
  if (p.st === 'coberta') n.push('<span class="muted">Coberta pelo pagamento anterior</span>');
  return n.join('');
}

/* Bloco de filtros comuns. A lista abaixo é redesenhada a cada mudança (o foco fica no campo).
   Cidades e vendedores aceitam várias escolhas.
   status: mostra o filtro de status de pagamento (Fichário e Vendas); extra: controles da tela. */
function filtrosHTML({ status = false, extra = '' } = {}) {
  const f = state.f;
  return `<div class="filters ${filtroAtivo(status) ? 'has-filter' : ''}" id="filtros" data-status="${status ? '1' : ''}">
    ${multiHTML('fltCid', MULTI.cidades, f.cidades, { cls: 'flt-cidade' })}
    <div class="input-icon flt-cod ${f.codigo.trim() ? 'on' : ''}">${icon('file')}<input class="input" data-flt="codigo" inputmode="numeric" autocomplete="off" placeholder="Nº da ficha" value="${esc(f.codigo)}" aria-label="Código da ficha"></div>
    <div class="input-icon flt-nome ${f.nome.trim() ? 'on' : ''}">${icon('search')}<input class="input" data-flt="nome" autocomplete="off" placeholder="Nome do cliente" value="${esc(f.nome)}" aria-label="Nome do cliente"></div>
    ${multiHTML('fltVend', MULTI.vendedores, f.vendedores, { cls: 'flt-vend' })}
    ${status ? `<div class="input-icon flt-status ${f.status !== STATUS_PADRAO ? 'on' : ''}">${icon('wallet')}<select class="input" data-flt="status" aria-label="Status de pagamento">
      ${statusOpcoes().map(([v, l]) => `<option value="${v}" ${f.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
    ${extra}
    <button class="btn btn-ghost btn-sm flt-clear" data-action="limparFiltros">${icon('x')} Limpar filtros</button>
  </div>`;
}
function bindFiltros(render) {
  const box = $('#filtros');
  if (!box) return;
  const marcar = () => box.classList.toggle('has-filter', filtroAtivo(!!box.dataset.status));
  $$('[data-flt]', box).forEach(el => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
    const k = el.dataset.flt;
    state.f[k] = el.value;
    // destaca o campo que está filtrando (os filtros continuam valendo ao trocar de tela)
    el.closest('.input-icon').classList.toggle('on', k === 'status' ? el.value !== STATUS_PADRAO : !!el.value.trim());
    marcar();
    render();
  }));
  bindMulti($('[data-ms="fltCid"]', box), MULTI.cidades, () => state.f.cidades, v => { state.f.cidades = v; marcar(); render(); });
  bindMulti($('[data-ms="fltVend"]', box), MULTI.vendedores, () => state.f.vendedores, v => { state.f.vendedores = v; marcar(); render(); });
}

/* Barras horizontais (ranking): uma série, uma cor; valor no fim da linha */
function hbars(rows, fmt = brl) {
  const max = Math.max(1, ...rows.map(r => r.v));
  return `<div class="hbars">${rows.map(r => `
    <div class="hbar" title="${esc(r.label)}: ${fmt(r.v)}">
      <div class="hb-label"><strong>${esc(r.label)}</strong>${r.sub ? `<span>${r.sub}</span>` : ''}</div>
      <div class="hb-track"><span class="hb-bar" style="width:${(r.v / max) * 100}%"></span></div>
      <div class="hb-val">${fmt(r.v)}</div>
    </div>`).join('')}</div>`;
}

/* Barra segmentada (partes de um todo): % dentro do bloco quando cabe; nomes na legenda */
function segBar(parts) {
  const tot = sum(parts.map(p => p.v));
  const vis = parts.filter(p => p.v > 0);
  if (!tot) return emptyState('wallet', 'Sem recebimentos', 'Nenhum pagamento neste período.');
  const pc = p => Math.round((p.v / tot) * 100);
  return `<div class="segbar" role="img" aria-label="${esc(vis.map(p => `${p.label}: ${brl(p.v)} (${pc(p)}%)`).join('; '))}">
      ${vis.map(p => `<span class="seg-part" style="flex:${p.v};background:${p.color}" title="${esc(p.label)}: ${brl(p.v)} (${pc(p)}%)">${p.v / tot >= 0.15 ? `${pc(p)}%` : ''}</span>`).join('')}
    </div>
    <div class="seg-legend">${vis.map(p => `<div class="sl-row"><i style="background:${p.color}"></i><span>${esc(p.label)}${p.v / tot < 0.15 ? ` <small class="muted">(${pc(p)}%)</small>` : ''}</span><b>${brl(p.v)}</b></div>`).join('')}</div>`;
}

/* =========================================================
   INÍCIO (dashboard com valores reais)
   ========================================================= */
let homeCache = null;
function homeDados() {
  const h = state.home;
  const range = [h.de, h.ate];
  const cidOk = c => naCidade(h.cidades, c);
  const fichas = DB.fichas.filter(f => cidOk(cliente(f.clienteId).cidade));
  const resumos = fichas.map(fichaResumo);
  const abertas = resumos.filter(r => r.st !== 'quitada');
  return {
    range, cidOk, fichas, resumos, abertas,
    vendidas: fichas.filter(f => naFaixa(f.data, range)),
    pags: fichas.flatMap(f => f.pagamentos.filter(p => naFaixa(p.data, range))),
    vencidas: abertas.flatMap(r => r.parcelas.filter(p => p.st === 'vencida').map(p => ({ p, r }))),
    serie: serieVendas(range, fichas),
  };
}

/* Filtros do painel ficam fixos; só o conteúdo abaixo é redesenhado (a lista de cidades continua aberta) */
VIEWS.inicio = () => {
  const h = state.home, t = hoje();
  return `
  <div class="mobile-only mobile-greet" style="justify-content:space-between;align-items:center;margin-bottom:14px;gap:12px">
    <div><h2>Olá, ${esc(DB.user.nome)}!</h2><p>${shortDate()}</p></div>
    <button class="pill-caixa ${DB.caixa.aberto ? '' : 'closed'}" data-action="goto" data-to="caixa"><span class="dot"></span>${DB.caixa.aberto ? 'Caixa Aberto' : 'Caixa Fechado'}</button>
  </div>
  <section class="card home-filters" aria-label="Filtros do painel">
    <div class="hf-group" role="group" aria-labelledby="hfPer"><span class="label" id="hfPer">Período</span>
      <div class="hf-dates">
        <label><span>De</span><input class="input input-sm" type="date" id="homeDe" value="${h.de}" min="${DATA_MIN}" max="${t}" data-fim="#homeAte"></label>
        <label><span>Até</span><input class="input input-sm" type="date" id="homeAte" value="${h.ate}" min="${DATA_MIN}" max="${t}" data-ini="#homeDe"></label>
      </div>
    </div>
    <div class="hf-group"><span class="label">Cidades</span>${multiHTML('homeCid', MULTI.cidades, h.cidades, { cls: 'hf-cidades', sm: true })}</div>
  </section>
  <div id="homeBody"></div>`;
};

function homeBodyHTML() {
  const h = state.home, d = (homeCache = homeDados()), s = d.serie;
  const vendido = sum(d.vendidas.map(f => f.valor));
  const recebido = sum(d.pags.map(p => p.valor));
  const aReceber = sum(d.abertas.map(r => r.saldo));
  const atraso = sum(d.vencidas.map(x => x.p.falta));
  const nCliAtraso = new Set(d.vencidas.map(x => x.r.f.clienteId)).size;
  const perTxt = rangeTexto(d.range);
  const proximos = d.abertas.filter(r => r.atual.st !== 'vencida').sort((a, b) => a.atual.venc.localeCompare(b.atual.venc)).slice(0, 6);
  const ultimas = [...d.fichas].sort(maisRecente).slice(0, 6);
  // vendas por cidade: só as 5 que mais venderam no período
  const cidades = listaCidades().filter(d.cidOk).map(c => {
    const fs = d.fichas.filter(f => cliente(f.clienteId).cidade === c);
    return {
      c,
      vendido: sum(fs.filter(f => naFaixa(f.data, d.range)).map(f => f.valor)),
      recebido: sum(fs.flatMap(f => f.pagamentos).filter(p => naFaixa(p.data, d.range)).map(p => p.valor)),
      aberto: sum(fs.map(f => fichaResumo(f).saldo)),
    };
  }).sort((a, b) => b.vendido - a.vendido || b.recebido - a.recebido || a.c.localeCompare(b.c, 'pt-BR'));
  const top = cidades.slice(0, 5);
  const serieSub = s.contexto ? 'últimos 7 dias' : s.unidade;
  return `
  <section class="kpis kpis-4">
    ${kpi({ dark: true, icon: 'cart', label: 'Valor vendido', value: brl(vendido), delta: `${plural(d.vendidas.length, 'venda', 'vendas')} · ${perTxt}`, trend: 'neutral' })}
    ${kpi({ icon: 'checkCircle', label: 'Valor recebido', value: brl(recebido), delta: `${plural(d.pags.length, 'pagamento', 'pagamentos')} · ${perTxt}`, trend: 'neutral' })}
    ${kpi({ icon: 'clock', label: 'A receber', value: brl(aReceber), delta: `${plural(d.abertas.length, 'ficha em aberto', 'fichas em aberto')}`, trend: 'neutral' })}
    ${kpi({ dark: true, icon: 'alert', label: 'Em atraso', value: brl(atraso), delta: `${plural(d.vencidas.length, 'parcela', 'parcelas')} · ${plural(nCliAtraso, 'cliente', 'clientes')}`, trend: d.vencidas.length ? 'alert' : 'neutral' })}
  </section>
  <button class="mobile-only btn btn-primary btn-lg btn-block" style="margin-bottom:12px" data-action="novaVenda">${icon('plus')} Nova venda</button>
  <section class="grid-main">
    <div class="card">
      <div class="card-head"><h3>Vendido × recebido <span class="muted">(${serieSub})</span></h3>${segView(h.tabela, 'homeView')}</div>
      ${h.tabela ? serieTabela(s) : `<div class="chart-legend"><span><i style="background:${SERIES[0]}"></i>Vendido</span><span><i style="background:${SERIES[1]}"></i>Recebido</span></div>
      <div class="chart" id="homeChart"></div>`}
    </div>
    <div class="card">
      <div class="card-head"><h3>Vendas por cidade</h3><span class="muted sm">${cidades.length > top.length ? `${top.length} maiores · ` : ''}${perTxt}</span></div>
      <ol class="city-sum">${top.map(x => `
        <li>
          <div class="cs-top"><strong>${esc(x.c)}</strong><span><b>${brl(x.vendido)}</b> vendido</span></div>
          <div class="cs-sub"><span>${brl(x.recebido)} recebido</span><span class="${x.aberto > EPS ? 'falta' : 'muted'}">${brl(x.aberto)} em aberto</span></div>
        </li>`).join('')}
      </ol>
      <div class="tbl-foot"><span class="muted sm">${cidades.length > top.length ? `Total das ${cidades.length} cidades` : 'Total'}</span><span class="sm"><b>${brl(vendido)}</b> vendido · <b>${brl(recebido)}</b> recebido · <b class="falta">${brl(aReceber)}</b> em aberto</span></div>
    </div>
  </section>
  <section class="grid-main" style="margin-bottom:0">
    <div class="card">
      <div class="card-head"><h3>Últimas vendas</h3><a class="link" href="#/vendas" data-action="verVendas">Ver todas ${icon('arrowRight')}</a></div>
      ${ultimas.length ? `<div class="table-wrap"><table class="tbl">
        <thead><tr><th>Ficha</th><th>Cliente</th><th class="num">Valor</th><th>Status</th><th class="num">Data</th></tr></thead>
        <tbody>${ultimas.map(f => { const c = cliente(f.clienteId); return `<tr class="clickable" data-action="verFicha" data-id="${f.id}" tabindex="0">
          <td class="strong">${esc(f.codigo)}</td><td><div>${esc(c.nome)}<span class="cell-sub">${esc(c.cidade)}</span></div></td><td class="num strong">${brl(f.valor)}</td><td>${fichaBadge(fichaResumo(f).st)}</td><td class="num muted">${f.data === hoje() ? (f.hora || 'Hoje') : fmtShort(f.data)}</td></tr>`; }).join('')}
        </tbody></table></div>` : emptyState('cart', 'Nenhuma venda', 'Nenhuma venda nas cidades escolhidas.')}
    </div>
    <div class="card">
      <div class="card-head"><h3>Próximos vencimentos</h3><a class="link" href="#/cobrancas">Ver cobranças ${icon('arrowRight')}</a></div>
      <div class="order-list">${proximos.length ? proximos.map(r => { const c = cliente(r.f.clienteId), p = r.atual; return `
        <button class="order-row" data-action="verFicha" data-id="${r.f.id}">
          <span class="o-ico">${icon('calendar')}</span>
          <strong>${esc(r.f.codigo)}</strong>
          <span class="o-desc">${esc(c.nome)}<br><span class="muted sm">${p.n}ª parcela · ${esc(c.cidade)}</span></span>
          <span class="o-time ${p.st === 'hoje' ? 'ok' : ''}">${p.st === 'hoje' ? 'Hoje' : fmtShort(p.venc)}<span class="o-sub">${brl(p.falta)}</span></span>
        </button>`; }).join('') : emptyState('checkCircle', 'Nada a vencer', 'Nenhuma parcela em aberto.')}
      </div>
    </div>
  </section>`;
}
function renderHome() {
  const body = $('#homeBody');
  if (!body) return;
  body.innerHTML = homeBodyHTML();
  const el = $('#homeChart'), s = homeCache?.serie;
  if (el && s) lineChart(el, s.labels, [{ name: 'Vendido', values: s.vendido, color: SERIES[0] }, { name: 'Recebido', values: s.recebido, color: SERIES[1] }],
    { tip: i => s.tips[i], label: `Gráfico de linhas: valor vendido e valor recebido ${s.unidade}` });
}
AFTER.inicio = () => {
  const h = state.home, de = $('#homeDe'), ate = $('#homeAte');
  /* Datas digitáveis ou pelo calendário (campos.js: só aplica data completa e válida, dentro do
     limite, e volta à anterior se o texto ficar incompleto). "De" depois de "Até" puxa a outra junto. */
  const mudou = qual => {
    const t = hoje(), ok = v => v && v >= DATA_MIN, lim = v => (v > t ? t : v);
    if (!ok(de.value) || !ok(ate.value)) return;
    let a = lim(de.value), b = lim(ate.value);
    if (a > b) { if (qual === 'de') b = a; else a = b; }
    h.de = a; h.ate = b;
    if (de.value !== a) de.value = a;
    if (ate.value !== b) ate.value = b;
    renderHome();
  };
  de.addEventListener('change', () => mudou('de'));
  ate.addEventListener('change', () => mudou('ate'));
  bindMulti($('[data-ms="homeCid"]'), MULTI.cidades, () => h.cidades, v => { h.cidades = v; renderHome(); });
  renderHome();
};

/* Tabela equivalente ao gráfico (mesmos números, sem depender de cor ou de passar o mouse) */
function serieTabela(s) {
  const idx = s.buckets.map((_, i) => i).reverse();
  return `<div class="table-wrap chart-table"><table class="tbl">
    <thead><tr><th>${s.coluna}</th><th class="num">Vendido</th><th class="num">Recebido</th></tr></thead>
    <tbody>${idx.map(i => `<tr><td>${s.nomes[i]}</td><td class="num">${brl(s.vendido[i])}</td><td class="num">${brl(s.recebido[i])}</td></tr>`).join('')}</tbody>
  </table></div>`;
}

function niceMax(m) {
  const step = Math.pow(10, Math.floor(Math.log10(m || 1)));
  return Math.ceil(m / (step / 2)) * (step / 2);
}

/* Gráfico de linhas com uma ou mais séries, desenhado na largura real do cartão
   (textos sempre legíveis) e redesenhado quando a largura muda.
   Linha guia vertical + um balão com todas as séries; setas do teclado navegam. */
function lineChart(el, labels, series, opts = {}) {
  let lastW = 0;
  const draw = () => {
    const w = Math.round(el.clientWidth) || 640;
    if (Math.abs(w - lastW) < 4) return;
    lastW = w;
    drawLineChart(el, labels, series, w, opts);
  };
  draw();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(draw).observe(el);
}
function drawLineChart(el, labels, series, cw, opts) {
  const n = labels.length;
  const W = Math.max(cw, 280), compact = W < 520;
  const H = compact ? 230 : 260;
  const P = { l: compact ? 48 : 58, r: compact ? 18 : 84, t: 16, b: 46 };
  const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)) * 1.08);
  const x = i => (n === 1 ? (P.l + W - P.r) / 2 : P.l + (i * (W - P.l - P.r)) / (n - 1));
  const y = v => H - P.b - (v / max) * (H - P.t - P.b);
  const tick = v => (v >= 10000 ? `${num(Math.round(v / 1000))} mil` : num(Math.round(v)));
  const grid = [0, 1, 2, 3, 4].map(k => {
    const v = (max * k) / 4, yy = y(v).toFixed(1);
    return `<line class="${k ? 'grid' : 'base'}" x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}"/><text class="tick" x="${P.l - 10}" y="${(+yy + 4).toFixed(1)}" text-anchor="end">${tick(v)}</text>`;
  }).join('');
  const every = Math.max(1, Math.ceil(n / (compact ? 5 : 9)));
  const xlab = labels.map((l, i) => ((n - 1 - i) % every ? '' : `<text x="${x(i).toFixed(1)}" y="${H - P.b + 18}" text-anchor="middle">${esc(l[0])}<tspan x="${x(i).toFixed(1)}" dy="14">${esc(l[1])}</tspan></text>`)).join('');
  const path = s => s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const endY = series.map(s => y(s.values[n - 1]));
  // nome no fim de cada linha só quando há espaço e os fins não se encostam; senão fica a legenda
  const endLabels = !compact && series.every((_, i) => series.every((__, j) => i === j || Math.abs(endY[i] - endY[j]) >= 16));
  const colW = n > 1 ? (W - P.l - P.r) / (n - 1) : W - P.l - P.r;
  el.innerHTML = `<svg class="svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || 'Gráfico de linhas')}">
    ${grid}${xlab}
    <line class="xhair" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}"/>
    ${series.map(s => `<path class="line" d="${path(s)}" style="stroke:${s.color}"/>`).join('')}
    ${series.map((s, si) => `<circle class="dot" cx="${x(n - 1).toFixed(1)}" cy="${endY[si].toFixed(1)}" r="4" style="fill:${s.color}"/>${endLabels ? `<text class="end-label" x="${(x(n - 1) + 10).toFixed(1)}" y="${(endY[si] + 4).toFixed(1)}">${esc(s.name)}</text>` : ''}`).join('')}
    ${series.map((s, si) => `<circle class="hdot" data-s="${si}" cx="0" cy="0" r="4" style="fill:${s.color}"/>`).join('')}
    ${labels.map((_, i) => `<rect class="hit" data-i="${i}" x="${(x(i) - colW / 2).toFixed(1)}" y="${P.t}" width="${colW.toFixed(1)}" height="${H - P.t - P.b}"/>`).join('')}
  </svg><div class="chart-tip" aria-hidden="true"></div>`;
  const tip = $('.chart-tip', el), xh = $('.xhair', el);
  let cur = -1;
  const show = i => {
    cur = i;
    const sx = x(i), boxW = el.clientWidth || W, k = boxW / W;
    xh.setAttribute('x1', sx); xh.setAttribute('x2', sx); xh.classList.add('on');
    $$('.hdot', el).forEach(c => { c.setAttribute('cx', sx); c.setAttribute('cy', y(series[+c.dataset.s].values[i])); c.classList.add('on'); });
    tip.innerHTML = `<span class="tt-date">${esc(opts.tip ? opts.tip(i) : labels[i].join(' '))}</span>${series.map(s => `<span class="tt-row"><i style="background:${s.color}"></i><b>${brl(s.values[i])}</b><span>${esc(s.name)}</span></span>`).join('')}`;
    tip.classList.add('on');
    const px = sx * k, tw = tip.offsetWidth;
    tip.style.left = `${px + 14 + tw <= boxW ? px + 14 : Math.max(0, px - 14 - tw)}px`;
    tip.style.top = `${P.t * k}px`;
  };
  const hide = () => { cur = -1; xh.classList.remove('on'); $$('.hdot', el).forEach(c => c.classList.remove('on')); tip.classList.remove('on'); };
  $$('.hit', el).forEach(r => { r.addEventListener('mouseenter', () => show(+r.dataset.i)); r.addEventListener('click', () => show(+r.dataset.i)); });
  // propriedades (não addEventListener) para não acumular a cada redesenho
  el.onmouseleave = () => { if (document.activeElement !== el) hide(); };
  el.tabIndex = 0;
  el.onfocus = () => { if (cur < 0) show(n - 1); };
  el.onblur = hide;
  el.onkeydown = e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      show(Math.min(n - 1, Math.max(0, cur < 0 ? n - 1 : cur + (e.key === 'ArrowRight' ? 1 : -1))));
    }
  };
}

/* =========================================================
   CLIENTES (cadastro único, separado por cidade)
   ========================================================= */
VIEWS.clientes = () => {
  const ativos = DB.clientes.filter(c => c.status === 'Ativo').length;
  return `
  ${pageHead('Clientes', `${plural(DB.clientes.length, 'cliente', 'clientes')} · ${ativos} ativos · cadastro feito uma única vez`, `
    <button class="btn btn-primary" data-action="novoCliente">${icon('userPlus')} Novo cliente</button>`)}
  <div class="card">
    ${filtrosHTML({ extra: chips(['Todos', 'Ativo', 'Inativo'].map(s => [s, s === 'Todos' ? 'Todos' : `${s}s`]), state.cliStatus, 'cliStatus') })}
    <div id="lista"></div>
  </div>`;
};
AFTER.clientes = () => { renderClientes(); bindFiltros(renderClientes); };
function renderClientes() {
  const list = filtrarClientes(DB.clientes).filter(c => state.cliStatus === 'Todos' || c.status === state.cliStatus).sort(byNome);
  $('#lista').innerHTML = list.length ? porCidade(list, c => c.cidade).map(([cid, l]) => `
    <section class="grp">
      <h3 class="grp-head">${icon('mapPin')} ${esc(cid)} <span class="n">${plural(l.length, 'cliente', 'clientes')}</span></h3>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Cliente</th><th>Endereço</th><th class="hide-md">Vendedor</th><th class="num">Fichas</th><th class="num">Em aberto</th><th>Status</th><th></th></tr></thead>
        <tbody>${l.map(c => {
          const fs = fichasDo(c.id).map(fichaResumo), aberto = sum(fs.map(r => r.saldo));
          return `<tr class="clickable" data-action="verCliente" data-id="${c.id}" tabindex="0">
          <td><div class="cell-user"><span class="avatar sm soft">${initials(c.nome)}</span><div><strong>${esc(c.nome)}</strong><span>${esc(c.tel)}</span></div></div></td>
          <td class="wrap"><div>${esc(c.end)}<span class="cell-sub">${esc(c.bairro)}</span></div></td>
          <td class="hide-md">${esc(firstName(membro(c.vendedorId)?.nome) || '—')}</td>
          <td class="num">${fs.length}</td>
          <td class="num ${aberto > EPS ? 'falta' : 'muted'}">${aberto > EPS ? brl(aberto) : '—'}</td>
          <td><span class="badge ${c.status === 'Ativo' ? 'success' : ''}">${c.status}</span></td>
          <td class="actions"><button class="btn-icon" data-action="editCliente" data-id="${c.id}" title="Editar" aria-label="Editar ${esc(c.nome)}">${icon('edit')}</button></td></tr>`;
        }).join('')}
        </tbody></table></div>
    </section>`).join('') : emptyState('users', 'Nenhum cliente encontrado', 'Ajuste os filtros ou cadastre um novo cliente.');
}

function clienteForm(c = {}) {
  return `<div class="form-grid" id="cliForm">
    <div class="field full"><label>Nome completo *</label><input class="input" name="nome" value="${esc(c.nome)}" placeholder="Ex.: Maria da Silva"></div>
    <div class="field"><label>Telefone / WhatsApp *</label><input class="input" name="tel" data-mask="phone" inputmode="tel" value="${esc(c.tel)}" placeholder="(35) 99999-9999"></div>
    <div class="field"><label>CPF</label><input class="input" name="cpf" data-mask="cpf" inputmode="numeric" value="${esc(c.cpf)}" placeholder="000.000.000-00"></div>
    <div class="field"><label for="cliCep">CEP</label>
      <div class="input-icon cep-box">${icon('mapPin')}<input class="input" id="cliCep" name="cep" data-mask="cep" inputmode="numeric" autocomplete="postal-code" maxlength="9" placeholder="00000-000" value="${esc(c.cep)}" aria-describedby="cepMsg"></div>
      <span class="hint">Preenche endereço, bairro e cidade.</span></div>
    <div class="field"><label for="cliCidade">Cidade *</label><input class="input" id="cliCidade" name="cidade" value="${esc(c.cidade)}" autocomplete="off" placeholder="Ex.: Pouso Alegre" aria-describedby="cliCidadeDica">
      <span class="hint" id="cliCidadeDica">Escolha da lista ou digite uma nova.</span></div>
    <div class="full cep-msg" id="cepMsg" role="status" hidden></div>
    <div class="field"><label>Endereço</label><input class="input" name="end" value="${esc(c.end)}" placeholder="Rua, número"></div>
    <div class="field"><label>Bairro</label><input class="input" name="bairro" value="${esc(c.bairro)}" placeholder="Centro"></div>
    <div class="field full"><label>Vendedor vinculado *</label><select class="input" name="vendedorId"><option value="">Selecione…</option>${vendedores().map(v => `<option value="${v.id}" ${c.vendedorId === v.id ? 'selected' : ''}>${esc(v.nome)}</option>`).join('')}</select>
      <span class="hint">É puxado automaticamente nas vendas deste cliente (dá para trocar na venda).</span></div>
    <div class="field full"><label>Observações</label><textarea class="input" name="obs" placeholder="Referências do endereço, melhor horário…">${esc(c.obs)}</textarea></div>
    ${c.id ? `<label class="switch full"><input type="checkbox" name="ativo" ${c.status === 'Ativo' ? 'checked' : ''}><span class="track"></span> Cliente ativo</label>` : ''}
  </div>`;
}
/* onDone(cliente | null) é chamado ao salvar ou cancelar (ex.: voltar para a nova venda) */
let cliDone = null;
function clienteModal(id, onDone) {
  const c = id ? cliente(id) : null;
  openModal({
    title: c ? 'Editar cliente' : 'Novo cliente', subtitle: c ? '' : 'O cliente é cadastrado uma vez; as vendas viram fichas dele',
    body: clienteForm(c || {}),
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarCliente" data-id="${c?.id || ''}">${icon('check')} Salvar cliente</button>`,
    onOpen: bd => { bindCidade(bd); bindCep(bd); },
    onClose: () => { const d = cliDone; cliDone = null; d?.(null); },
  });
  cliDone = onDone || null;
}

/* ---------- Endereço pelo CEP ----------
   APIs gratuitas e sem chave: ViaCEP e, se ela não responder, BrasilAPI.
   Devolve { logradouro, bairro, cidade, uf }, null se o CEP não existe, ou lança erro se nenhuma respondeu. */
async function buscarCEP(cep, signal) {
  const tentar = async (url, ler) => {
    const ctrl = new AbortController(), parar = () => ctrl.abort(), tempo = setTimeout(parar, 6000);
    signal?.addEventListener('abort', parar);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      if (r.status === 400 || r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return ler(await r.json());
    } finally { clearTimeout(tempo); signal?.removeEventListener('abort', parar); }
  };
  try {
    return await tentar(`https://viacep.com.br/ws/${cep}/json/`, j => (j.erro ? null : { logradouro: j.logradouro || '', bairro: j.bairro || '', cidade: j.localidade || '', uf: j.uf || '' }));
  } catch (e) {
    if (signal?.aborted) throw e;
    return tentar(`https://brasilapi.com.br/api/cep/v1/${cep}`, j => ({ logradouro: j.street || '', bairro: j.neighborhood || '', cidade: j.city || '', uf: j.state || '' }));
  }
}
/* Cidade do cliente: texto livre, com as cidades que já têm cliente como sugestão (campos.js).
   A dica embaixo avisa quando a cidade é nova, para pegar erro de digitação: enquanto digita,
   só se o texto não aparece em nenhuma cidade; ao sair do campo, se não é uma cidade que já existe. */
function bindCidade(root) {
  const cid = $('#cliCidade', root), dica = $('#cliCidadeDica', root);
  if (!cid) return;
  enhanceSuggest(cid, listaCidades);
  const padrao = dica.textContent;
  const conferir = e => {
    const t = norm(cid.value).replace(/\s+/g, ' '), cs = listaCidades().map(norm);
    const nova = !!t && (e?.type === 'input' ? !cs.some(c => c.includes(t)) : !cs.includes(t));
    dica.textContent = nova ? 'Cidade nova, ainda sem clientes. Confira se está escrita certo.' : padrao;
    dica.classList.toggle('warn', nova);
  };
  cid.addEventListener('input', conferir);
  cid.addEventListener('change', conferir);
  conferir();
}
/* No cadastro: CEP completo (8 números) busca sozinho; Enter busca de novo. Preenche rua (o cursor
   fica no fim, para o número), bairro e cidade (com a grafia já usada nos clientes, se houver). */
function bindCep(root) {
  const cep = $('#cliCep', root);
  if (!cep) return;
  const form = $('#cliForm', root), msg = $('#cepMsg', root), box = cep.closest('.cep-box');
  const end = $('[name=end]', form), bai = $('[name=bairro]', form), cid = $('[name=cidade]', form);
  let feito = cep.value.replace(/\D/g, ''), busca = null;
  const aviso = (tipo, html) => { msg.className = `full cep-msg ${tipo}`; msg.innerHTML = html; msg.hidden = !html; };
  const preencher = ({ logradouro, bairro, cidade, uf }) => {
    cep.classList.remove('invalid');
    if (logradouro && !norm(end.value).startsWith(norm(logradouro))) end.value = `${logradouro}, `;
    if (bairro) bai.value = bairro;
    if (cidade) {
      cid.value = cidadeCanonica(cidade);
      cid.classList.remove('invalid');
      cid.dispatchEvent(new Event('change', { bubbles: true })); // atualiza a dica de cidade nova
    }
    const local = `${cid.value || cidade}${uf ? `/${uf}` : ''}`;
    aviso('ok', `${icon('checkCircle')}<span>${[logradouro, bairro].filter(Boolean).map(esc).join(', ')}${logradouro || bairro ? ' — ' : ''}${esc(local)}. ${logradouro ? 'Complete com o número.' : 'CEP geral da cidade: informe a rua e o número.'}</span>`);
    end.focus();
    end.setSelectionRange(end.value.length, end.value.length);
  };
  const buscar = async () => {
    const d = cep.value.replace(/\D/g, '');
    if (d.length !== 8 || d === feito) return;
    feito = d;
    busca?.abort();
    const minha = (busca = new AbortController());
    box.classList.add('loading');
    aviso('', `${icon('search')}<span>Buscando o endereço do CEP ${maskCEP(d)}…</span>`);
    try {
      const r = await buscarCEP(d, minha.signal);
      if (busca !== minha) return;
      if (r) preencher(r);
      else { cep.classList.add('invalid'); aviso('erro', `${icon('alert')}<span>CEP ${maskCEP(d)} não encontrado. Confira os números ou preencha o endereço à mão.</span>`); }
    } catch (e) {
      if (busca !== minha) return;
      feito = ''; // dá para tentar de novo
      aviso('erro', `${icon('alert')}<span>Não deu para buscar o CEP agora (sem internet?). Preencha o endereço à mão ou aperte Enter no CEP para tentar de novo.</span>`);
    } finally {
      if (busca === minha) { busca = null; box.classList.remove('loading'); }
    }
  };
  cep.addEventListener('input', () => {
    cep.classList.remove('invalid');
    const d = cep.value.replace(/\D/g, '');
    if (d.length === 8) buscar();
    else if (!d) { feito = ''; busca?.abort(); busca = null; box.classList.remove('loading'); aviso('', ''); }
  });
  cep.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); feito = ''; buscar(); } });
}
function verClienteModal(id) {
  const c = cliente(id), v = membro(c.vendedorId);
  const fs = fichasDo(id).map(fichaResumo).sort((a, b) => maisRecente(a.f, b.f));
  openModal({
    title: c.nome, subtitle: `${c.cidade} · cliente desde ${fmtDate(c.desde)}`, size: 'lg',
    body: `<section class="kpis kpis-3" style="margin-bottom:6px">
        ${kpi({ compact: true, icon: 'folder', label: 'Fichas', value: fs.length })}
        ${kpi({ compact: true, icon: 'dollar', label: 'Total comprado', value: brl(sum(fs.map(r => r.f.valor))) })}
        ${kpi({ compact: true, icon: 'clock', label: 'Em aberto', value: brl(sum(fs.map(r => r.saldo))) })}
      </section>
      <div class="section-title">Dados</div>
      <dl class="info-grid">
        <div><dt>Telefone</dt><dd>${esc(c.tel)}</dd></div><div><dt>CPF</dt><dd>${esc(c.cpf) || '—'}</dd></div>
        <div class="full"><dt>Endereço</dt><dd>${esc(c.end)} — ${esc(c.bairro)}, ${esc(c.cidade)}${c.cep ? ` · CEP ${esc(c.cep)}` : ''}</dd></div>
        <div><dt>Vendedor vinculado</dt><dd>${esc(v?.nome || '—')}</dd></div><div><dt>Status</dt><dd>${c.status}</dd></div>
        ${c.obs ? `<div class="full"><dt>Observações</dt><dd>${esc(c.obs)}</dd></div>` : ''}
      </dl>
      <div class="section-title">Fichas</div>
      ${fs.length ? `<div class="table-wrap"><table class="tbl">
        <thead><tr><th>Ficha</th><th>Venda</th><th class="num">Valor</th><th class="num">Pago</th><th class="num">Falta</th><th>Status</th></tr></thead>
        <tbody>${fs.map(r => `<tr class="clickable" data-action="verFicha" data-id="${r.f.id}" tabindex="0"><td class="strong">${esc(r.f.codigo)}</td><td>${fmtDate(r.f.data)}</td><td class="num">${brl(r.f.valor)}</td><td class="num">${brl(r.totalPago)}</td><td class="num ${r.saldo > EPS ? 'falta' : 'muted'}">${r.saldo > EPS ? brl(r.saldo) : '—'}</td><td>${fichaBadge(r.st)}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="muted sm">Nenhuma ficha ainda. Use “Nova ficha” para lançar a primeira venda.</p>'}`,
    footer: `<button class="btn btn-ghost" data-action="editCliente" data-id="${c.id}">${icon('edit')} Editar</button>
      <button class="btn btn-soft" data-action="whats" data-val="${esc(c.nome)}">${icon('message')} WhatsApp</button>
      <button class="btn btn-primary" data-action="novaVenda" data-cliente="${c.id}">${icon('plus')} Nova ficha</button>`,
  });
}

/* =========================================================
   FICHÁRIO (tela principal do Bruno)
   ========================================================= */
VIEWS.fichario = () => `
  ${pageHead('Fichário', 'Uma ficha por venda, separadas por cidade e ordenadas por endereço', `
    <button class="btn btn-primary" data-action="novaVenda">${icon('plus')} Nova ficha</button>`)}
  <div class="card card-filters">${filtrosHTML({ status: true })}<div class="sit-bar" id="sitSum"></div></div>
  <div id="lista"></div>`;
AFTER.fichario = () => { renderFichario(); bindFiltros(renderFichario); };
function renderFichario() {
  const list = filtrarFichas(DB.fichas).map(fichaResumo).filter(r => statusOk(r.st));
  $('#sitSum').innerHTML = `<span class="sit-n">${plural(list.length, 'ficha', 'fichas')}</span>
    <span class="sit-sum">Pago <b>${brl(sum(list.map(r => r.totalPago)))}</b> · Falta <b class="falta">${brl(sum(list.map(r => r.saldo)))}</b></span>`;
  const cli = r => cliente(r.f.clienteId);
  list.sort((a, b) => byEndereco(cli(a), cli(b)) || a.f.codigo.localeCompare(b.f.codigo));
  $('#lista').innerHTML = list.length ? porCidade(list, r => cli(r).cidade).map(([cid, l]) => `
    <section class="grp">
      <h3 class="grp-head">${icon('mapPin')} ${esc(cid)} <span class="n">${plural(l.length, 'ficha', 'fichas')}</span>
        <span class="grp-sum">Falta <b class="falta">${brl(sum(l.map(r => r.saldo)))}</b></span></h3>
      <div class="fichas">${l.map(fichaCard).join('')}</div>
    </section>`).join('') : `<div class="card">${emptyState('folder', 'Nenhuma ficha encontrada',
      !filtroAtivo(true) ? 'Todas as fichas estão quitadas. Escolha o status “Quitada” para vê-las.' : 'Ajuste os filtros ou crie uma nova ficha.')}</div>`;
}
function fichaCard(r) {
  const f = r.f, c = cliente(f.clienteId), v = membro(f.vendedorId);
  return `<article class="ficha st-${r.st}">
    <header>
      <div class="f-id"><span class="f-cod">Ficha nº ${esc(f.codigo)}</span><h4>${esc(c.nome)}</h4></div>
      ${fichaBadge(r.st)}
    </header>
    <p class="f-addr">${icon('mapPin')}<span>${esc(c.end)} — ${esc(c.bairro)}</span></p>
    <dl class="f-meta">
      <div><dt>Vendedor</dt><dd>${esc(firstName(v?.nome) || '—')}</dd></div>
      <div><dt>Venda</dt><dd>${fmtDate(f.data)}</dd></div>
      <div><dt>Valor</dt><dd>${brl(f.valor)}</dd></div>
    </dl>
    <div class="f-tot">
      <div><span>Pago</span><strong>${brl(r.totalPago)}</strong></div>
      <div><span>Falta</span><strong class="${r.saldo > EPS ? 'falta' : 'text-success'}">${r.saldo > EPS ? brl(r.saldo) : 'Quitada'}</strong></div>
    </div>
    <div class="progress ${r.st === 'quitada' ? 'success' : r.st === 'atrasada' ? 'danger' : ''}" role="progressbar" aria-label="Pago ${Math.round(r.pct)}% da ficha" aria-valuenow="${Math.round(r.pct)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${r.pct}%"></span></div>
    <footer>
      <button class="btn btn-sm btn-soft" data-action="verFicha" data-id="${f.id}">${icon('file')} Ver ficha</button>
      ${r.st !== 'quitada' ? `<button class="btn btn-sm btn-primary" data-action="receber" data-id="${f.id}">${icon('dollar')} Receber</button>`
        : `<button class="btn btn-sm btn-soft" data-action="comprovante" data-id="${f.id}">${icon('printer')} Comprovante</button>`}
    </footer>
  </article>`;
}

/* ---------- Detalhe da ficha ---------- */
function fichaModal(id) {
  const f = ficha(id), r = fichaResumo(f), c = cliente(f.clienteId), v = membro(f.vendedorId);
  const pags = [...f.pagamentos].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  openModal({
    title: `Ficha ${f.codigo} · ${c.nome}`, size: 'lg',
    subtitle: `${c.cidade} · venda em ${fmtDate(f.data)}${f.hora ? ` às ${f.hora}` : ''} · vendedor ${v?.nome || '—'}`,
    body: `
      <div class="ficha-sum">
        ${fichaBadge(r.st)}
        <div class="fs-vals"><span>Valor <b>${brl(f.valor)}</b></span><span>Pago <b>${brl(r.totalPago)}</b></span><span>Falta <b class="${r.saldo > EPS ? 'falta' : 'text-success'}">${brl(r.saldo)}</b></span></div>
        <div class="progress ${r.st === 'quitada' ? 'success' : r.st === 'atrasada' ? 'danger' : ''}" role="progressbar" aria-label="Pago ${Math.round(r.pct)}% da ficha" aria-valuenow="${Math.round(r.pct)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${r.pct}%"></span></div>
      </div>
      <div class="section-title">Parcelas</div>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Parcela</th><th class="num">Valor</th><th class="num">Pago</th><th class="num">Falta</th><th>Status</th><th></th></tr></thead>
        <tbody>${r.parcelas.map(p => `<tr>
          <td class="wrap"><div><strong>${p.n}ª parcela</strong><span class="cell-sub">Vencimento ${fmtDate(p.venc)}</span><span class="cell-notes">${parcelaNotas(p)}</span></div></td>
          <td class="num">${p.devido > EPS ? brl(p.devido) : '—'}</td>
          <td class="num">${p.pago ? brl(p.pago) : '—'}</td>
          <td class="num">${p.st === 'diferenca' ? `<span class="falta">${brl(p.falta)} → ${p.n + 1}ª</span>` : p.falta > EPS ? `<span class="falta">${brl(p.falta)}</span>` : '<span class="muted">—</span>'}</td>
          <td>${parcBadge(p)}</td>
          <td class="actions">${!PAGAS.includes(p.st) ? `<button class="btn btn-sm btn-soft" data-action="receber" data-id="${f.id}" data-parcela="${p.n}">${icon('dollar')} Receber</button>` : ''}</td>
        </tr>`).join('')}</tbody></table></div>
      <div class="section-title">Pagamentos</div>
      ${pags.length ? `<div class="table-wrap"><table class="tbl">
        <thead><tr><th>Data</th><th>Parcela</th><th>Forma</th><th>Lançado por</th><th class="num">Valor</th><th></th></tr></thead>
        <tbody>${pags.map(p => `<tr><td>${fmtDate(p.data)}${p.hora ? `<span class="cell-sub">${p.hora}</span>` : ''}</td><td>${p.parcela}ª</td><td>${payTag(p.forma)}</td><td>${esc(p.por)}</td><td class="num strong">${brl(p.valor)}</td>
          <td class="actions"><button class="btn-icon danger" data-action="estornar" data-id="${f.id}" data-pag="${p.id}" title="Estornar pagamento" aria-label="Estornar pagamento de ${brl(p.valor)}">${icon('refresh')}</button></td></tr>`).join('')}</tbody>
      </table></div>` : `<p class="muted sm">Nenhum pagamento ainda.${r.atual ? ` A ${r.atual.n}ª parcela vence em ${fmtDate(r.atual.venc)}.` : ''}</p>`}
      <div class="section-title">Cliente</div>
      <dl class="info-grid">
        <div><dt>Telefone</dt><dd>${esc(c.tel)}</dd></div><div><dt>Cidade</dt><dd>${esc(c.cidade)}</dd></div>
        <div class="full"><dt>Endereço</dt><dd>${esc(c.end)} — ${esc(c.bairro)}</dd></div>
        ${f.obs ? `<div class="full"><dt>Observações da venda</dt><dd>${esc(f.obs)}</dd></div>` : ''}
      </dl>`,
    footer: `<button class="btn btn-ghost" data-action="editFicha" data-id="${f.id}">${icon('edit')} Editar</button>
      <button class="btn btn-soft" data-action="comprovante" data-id="${f.id}">${icon('printer')} Comprovante</button>
      ${r.saldo > EPS ? `<button class="btn btn-soft" data-action="whats" data-val="${esc(c.nome)}" data-cob="1">${icon('message')} Cobrar</button>
      <button class="btn btn-primary" data-action="receber" data-id="${f.id}">${icon('dollar')} Registrar pagamento</button>` : ''}`,
  });
}

/* ---------- Comprovante da venda (parcelas e vencimentos) ---------- */
function reciboHTML(f) {
  const r = fichaResumo(f), c = cliente(f.clienteId), v = membro(f.vendedorId);
  const pags = [...f.pagamentos].sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id);
  return `<div class="receipt">
    <div class="c"><b>${esc(DB.empresa.nome.toUpperCase())}</b><br>CNPJ ${esc(DB.empresa.cnpj)}<br>${esc(DB.empresa.telefone)}</div><hr>
    <div class="r"><span>Ficha nº ${esc(f.codigo)}</span><span>${fmtDate(f.data)}${f.hora ? ` ${f.hora}` : ''}</span></div>
    <div>Cliente: ${esc(c.nome)}</div><div>${esc(c.end)} — ${esc(c.bairro)}</div><div>${esc(c.cidade)}</div>
    <div>Vendedor: ${esc(v?.nome || '—')}</div><hr>
    <div class="r"><span>1x Cesta básica (entregue)</span><span>${brl(f.valor)}</span></div><hr>
    ${r.parcelas.map(p => `<div class="r"><span>${p.n}ª parcela · venc. ${fmtDate(p.venc)}</span><span>${brl(p.valor)}</span></div>`).join('')}
    ${pags.length ? `<hr>${pags.map(p => `<div class="r"><span>Pago ${fmtShort(p.data)} · ${p.parcela}ª · ${esc(p.forma)}</span><span>${brl(p.valor)}</span></div>`).join('')}` : ''}
    <hr>
    <div class="r"><span>Total pago</span><span>${brl(r.totalPago)}</span></div>
    <div class="r big"><span>${r.saldo > EPS ? 'FALTA' : 'QUITADA'}</span><span>${brl(r.saldo)}</span></div><hr>
    <div class="c">Obrigado pela preferência!<br>Documento sem valor fiscal</div>
  </div>`;
}
function comprovanteModal(id) {
  const f = ficha(id);
  openModal({
    title: `Comprovante · ficha ${f.codigo}`, size: 'sm', body: reciboHTML(f),
    footer: `<button class="btn btn-ghost" data-action="verFicha" data-id="${f.id}">${icon('chevronLeft')} Ver ficha</button><button class="btn btn-primary" data-action="printRecibo">${icon('printer')} Imprimir</button>`,
  });
}

/* ---------- Nova venda / nova ficha (também edita) ---------- */
function fichaFormModal({ fichaId, clienteId, draft } = {}) {
  const e = DB.empresa, f = fichaId ? ficha(fichaId) : null;
  const d = draft || (f
    ? { clienteId: f.clienteId, vendedorId: f.vendedorId, codigo: f.codigo, data: f.data, valor: f.valor, vencs: f.parcelas.map(p => p.venc), obs: f.obs }
    : { clienteId: clienteId || '', vendedorId: clienteId ? cliente(clienteId).vendedorId : '', codigo: proximoCodigo(), data: hoje(), valor: e.valorCesta, vencs: null, obs: '' });
  const nParc = d.vencs?.length || (f ? f.parcelas.length : e.parcelas);
  const vencs = d.vencs || Array.from({ length: nParc }, (_, k) => addDias(d.data, prazoDe(k)));
  const opcoes = DB.clientes.filter(c => c.status === 'Ativo' || c.id === +d.clienteId).sort(byNome);
  openModal({
    title: f ? `Editar ficha ${f.codigo}` : 'Nova venda', size: 'lg',
    subtitle: f ? cliente(f.clienteId).nome : 'A venda abre uma ficha com as parcelas do cliente',
    body: `<div class="venda-head">
        <img class="cesta-mini" src="${IMG_CESTA}" alt="">
        <div><strong>Cesta básica · venda imediata</strong><span>A cesta é entregue na hora. O cliente paga em ${plural(nParc, 'parcela', 'parcelas')}, a 1ª em até ${prazoDe(0)} dias.</span></div>
      </div>
      <div class="form-grid" id="fichaForm">
        <div class="field full"><label>Cliente *</label>
          <div class="row"><select class="input grow" name="clienteId">
            <option value="">Selecione o cliente…</option>
            ${porCidade(opcoes, c => c.cidade).map(([cid, l]) => `<optgroup label="${esc(cid)}">${l.map(c => `<option value="${c.id}" ${+d.clienteId === c.id ? 'selected' : ''}>${esc(c.nome)} — ${esc(c.bairro)}</option>`).join('')}</optgroup>`).join('')}
          </select>
          <button type="button" class="btn btn-soft" data-action="clienteNaVenda" title="Cadastrar novo cliente" aria-label="Cadastrar novo cliente">${icon('userPlus')}<span class="hide-sm">Novo cliente</span></button></div>
          <span class="hint" id="ffCliInfo"></span></div>
        <div class="field"><label>Vendedor responsável *</label><select class="input" name="vendedorId"><option value="">Selecione…</option>${vendedores().map(v => `<option value="${v.id}" ${+d.vendedorId === v.id ? 'selected' : ''}>${esc(v.nome)}</option>`).join('')}</select>
          <span class="hint">Puxado do cadastro do cliente; pode trocar.</span></div>
        <div class="field"><label>Código da ficha *</label><input class="input" name="codigo" value="${esc(d.codigo)}" autocomplete="off">
          <span class="hint">${f ? 'Pode alterar, desde que não se repita.' : 'Gerado automaticamente; pode alterar.'}</span></div>
        <div class="field"><label>Data da venda</label><input class="input" type="date" name="data" value="${d.data}" max="${hoje()}"></div>
        <div class="field"><label>Valor da cesta (R$) *</label><input class="input" name="valor" inputmode="decimal" value="${money(d.valor)}"></div>
        <div class="field full"><span class="label">Parcelas e vencimentos</span>
          <div class="venc-grid">${vencs.map((v, k) => `<label class="venc-item"><span><b>${k + 1}ª parcela</b> <span class="p-amt"></span></span><input class="input" type="date" name="venc${k}" value="${v}"></label>`).join('')}</div>
          <span class="hint">Padrão: ${Array.from({ length: nParc }, (_, k) => `${k + 1}ª em ${prazoDe(k)} dias`).join(', ')} depois da venda. Pode alterar as datas.</span></div>
        <div class="field full"><label>Observações</label><textarea class="input" name="obs" placeholder="Opcional">${esc(d.obs)}</textarea></div>
      </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarFicha" data-id="${f?.id || ''}">${icon('check')} ${f ? 'Salvar ficha' : 'Lançar venda'}</button>`,
    onOpen: bd => bindFichaForm(bd),
  });
}
function bindFichaForm(bd) {
  const form = $('#fichaForm', bd);
  const cli = $('[name=clienteId]', form), vend = $('[name=vendedorId]', form), data = $('[name=data]', form), valor = $('[name=valor]', form);
  const vencs = $$('[name^=venc]', form), info = $('#ffCliInfo', bd);
  const showCli = () => { const c = cliente(+cli.value); info.textContent = c ? `${c.end} — ${c.bairro}, ${c.cidade} · ${c.tel}` : ''; };
  cli.addEventListener('change', () => { const c = cliente(+cli.value); if (c) vend.value = c.vendedorId; showCli(); });
  vencs.forEach(i => i.addEventListener('input', () => { i.dataset.touched = '1'; }));
  data.addEventListener('change', () => { if (data.value) vencs.forEach((i, k) => { if (!i.dataset.touched) i.value = addDias(data.value, prazoDe(k)); }); });
  const amts = () => { const partes = dividir(parseMoney(valor.value), vencs.length); $$('.p-amt', bd).forEach((s, k) => { s.textContent = `· ${brl(partes[k])}`; }); };
  valor.addEventListener('input', amts);
  showCli(); amts();
}
/* Valores digitados na nova venda, para voltar a eles depois de cadastrar um cliente */
function fichaDraft() {
  const form = $('#fichaForm');
  if (!form) return null;
  const d = formData(form);
  return {
    fichaId: +$('[data-action="salvarFicha"]').dataset.id || null,
    clienteId: d.clienteId, vendedorId: d.vendedorId, codigo: d.codigo, data: d.data || hoje(), valor: parseMoney(d.valor),
    vencs: Object.keys(d).filter(k => /^venc\d+$/.test(k)).sort().map(k => d[k]), obs: d.obs,
  };
}
function vendaSucesso(f) {
  const c = cliente(f.clienteId), v = membro(f.vendedorId);
  openModal({
    size: 'sm', bare: true, title: 'Venda lançada',
    body: `<div class="sale-done">
      <div class="success-mark">${icon('check')}</div>
      <h3>Venda lançada!</h3>
      <dl>
        <dt>Ficha nº</dt><dd>${esc(f.codigo)}</dd>
        <dt>Cliente</dt><dd>${esc(c.nome)}</dd>
        <dt>Vendedor</dt><dd>${esc(v?.nome || '—')}</dd>
        <dt>Valor</dt><dd>${brl(f.valor)}</dd>
        ${f.parcelas.map(p => `<dt>${p.n}ª parcela</dt><dd>${brl(p.valor)} · ${fmtDate(p.venc)}</dd>`).join('')}
      </dl></div>`,
    footer: `<button class="btn btn-soft" data-action="comprovante" data-id="${f.id}">${icon('printer')} Comprovante</button>
             <button class="btn btn-primary" data-action="verFicha" data-id="${f.id}">${icon('file')} Abrir ficha</button>`,
  });
}

/* ---------- Registrar pagamento ---------- */
function pagamentoModal(fichaId, parcelaN) {
  const f = ficha(fichaId), c = cliente(f.clienteId), r = fichaResumo(f);
  if (r.saldo <= EPS) return toast(`A ficha ${f.codigo} já está quitada.`, 'info');
  const auto = parcelaAuto(r);
  const sel = parcelaN && r.parcelas[parcelaN - 1] && !['paga', 'coberta'].includes(r.parcelas[parcelaN - 1].st) ? parcelaN : auto;
  openModal({
    title: 'Registrar pagamento', subtitle: `Ficha ${f.codigo} · ${c.nome} · ${c.cidade}`,
    body: `<div class="pay-sum">
        <div><span>Valor da cesta</span><strong>${brl(f.valor)}</strong></div>
        <div><span>Já pago</span><strong>${brl(r.totalPago)}</strong></div>
        <div><span>Falta</span><strong class="falta">${brl(r.saldo)}</strong></div>
      </div>
      <div class="stack" style="gap:14px">
        <div class="field"><span class="label">Parcela</span>
          <div class="seg" id="pagParc">${r.parcelas.map(p => {
            const paga = ['paga', 'coberta'].includes(p.st);
            return `<button type="button" class="${p.n === sel ? 'active' : ''}" data-n="${p.n}" ${paga ? 'disabled' : ''} aria-pressed="${p.n === sel}">${p.n}ª · ${paga ? 'paga' : brl(Math.max(0, p.falta))}</button>`;
          }).join('')}</div>
          <span class="hint">${sel === auto ? `Marcada automaticamente: ${auto}ª parcela (dá para trocar).` : `A marcação automática seria a ${auto}ª parcela.`}</span></div>
        <div class="field"><label for="pagValor">Valor recebido (R$)</label>
          <div class="input-icon">${icon('dollar')}<input class="input input-money" id="pagValor" inputmode="decimal" autocomplete="off" value="${money(sugestaoValor(r, sel))}"></div></div>
        <div class="form-grid">
          <div class="field"><label for="pagData">Data do pagamento</label><input class="input" type="date" id="pagData" value="${hoje()}" max="${hoje()}"></div>
          <div class="field"><label for="pagForma">Forma</label><select class="input" id="pagForma">${FORMAS.map(x => `<option>${x}</option>`).join('')}</select></div>
        </div>
        <div class="calc-box" id="pagCalc" aria-live="polite"></div>
      </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button>
      <button class="btn btn-soft" data-action="quitarTudo" data-id="${f.id}">${icon('checkCircle')} Quitar tudo (${brl(r.saldo)})</button>
      <button class="btn btn-success" data-action="confirmarPagamento" data-id="${f.id}" id="pagOk">${icon('check')} Confirmar pagamento da ${sel}ª parcela</button>`,
    onOpen: bd => bindPagamento(bd, f),
  });
}
function bindPagamento(bd, f) {
  const valor = $('#pagValor', bd), data = $('#pagData', bd), calc = $('#pagCalc', bd), ok = $('#pagOk', bd);
  const update = () => {
    const n = +$('#pagParc .active', bd).dataset.n;
    ok.innerHTML = `${icon('check')} Confirmar pagamento da ${n}ª parcela`;
    const pv = previaPagamento(f, r2(parseMoney(valor.value)), n, data.value);
    calc.className = `calc-box ${pv.cls}`;
    calc.innerHTML = pv.html;
    ok.disabled = !pv.ok;
  };
  $$('#pagParc button', bd).forEach(b => b.addEventListener('click', () => {
    $$('#pagParc button', bd).forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
    valor.value = money(sugestaoValor(fichaResumo(f), +b.dataset.n));
    update();
  }));
  valor.addEventListener('input', update);
  data.addEventListener('change', update);
  valor.addEventListener('keydown', e => { if (e.key === 'Enter' && !ok.disabled) ok.click(); });
  update();
}
/* Prévia do pagamento: simula com a mesma regra da ficha e explica a diferença */
function previaPagamento(f, v, n, data) {
  const r = fichaResumo(f);
  if (!(v > 0)) return { ok: false, cls: 'neutral', html: `${icon('info')}<div><p>Informe o valor recebido.</p></div>` };
  if (v > r.saldo + EPS) return { ok: false, cls: 'danger', html: `${icon('alert')}<div><p>O valor passa do que falta na ficha (${brl(r.saldo)}). Para pagar tudo, use <b>Quitar tudo</b>.</p></div>` };
  if (data && data > hoje()) return { ok: false, cls: 'danger', html: `${icon('alert')}<div><p>A data do pagamento não pode ser futura.</p></div>` };
  const depois = fichaResumo({ ...f, pagamentos: [...f.pagamentos, { valor: v, parcela: n, data: data || hoje() }] });
  const p = depois.parcelas[n - 1], prox = depois.parcelas[n];
  const lines = [];
  let cls = 'ok';
  if (depois.saldo <= EPS) lines.push('<b>A ficha fica quitada.</b>');
  else if (!p.ultima && p.falta > EPS) { cls = 'warn'; lines.push(`Faltam <b class="falta">${brl(p.falta)}</b> na ${n}ª parcela. A diferença passa para a ${n + 1}ª, que fica em <b>${brl(prox.devido)}</b>.`); }
  else if (!p.ultima && p.falta < -EPS) lines.push(prox.devido <= EPS ? `Sobram ${brl(-p.falta)}, que cobrem a ${n + 1}ª parcela.` : `Sobram ${brl(-p.falta)}, abatidos da ${n + 1}ª parcela, que fica em <b>${brl(prox.devido)}</b>.`);
  else if (p.falta > EPS) { cls = 'warn'; lines.push(`A ${n}ª parcela continua em aberto: falta <b class="falta">${brl(p.falta)}</b>.`); }
  else lines.push(`A ${n}ª parcela fica paga.`);
  if (depois.saldo > EPS) lines.push(`Depois deste pagamento a ficha fica devendo <b class="falta">${brl(depois.saldo)}</b>.`);
  const deHoje = !data || data === hoje();
  lines.push(`<span class="muted">${deHoje ? (DB.caixa.aberto ? 'Entra no caixa de hoje.' : 'Caixa fechado: o pagamento fica registrado só na ficha.') : 'Data anterior: o pagamento fica só na ficha, não entra no caixa de hoje.'}</span>`);
  return { ok: true, cls, html: `${icon(cls === 'warn' ? 'alert' : 'checkCircle')}<div>${lines.map(l => `<p>${l}</p>`).join('')}</div>` };
}
function pagamentoFeito(f, { valor, parcela, noCaixa, data }) {
  const r = fichaResumo(f), p = r.parcelas[parcela - 1];
  closeModal(true);
  refresh();
  fichaModal(f.id);
  let msg = r.saldo <= EPS ? `Ficha ${f.codigo} quitada.` : `${brl(valor)} na ficha ${f.codigo}. Falta ${brl(r.saldo)}.`;
  if (p && p.st === 'diferenca') msg += ` A diferença de ${brl(p.falta)} passou para a ${parcela + 1}ª parcela.`;
  if (!noCaixa) msg += data === hoje() ? ' Caixa fechado: não entrou no caixa.' : ' Data anterior: não entrou no caixa de hoje.';
  toast(msg, 'success', r.saldo <= EPS ? 'Ficha quitada!' : 'Pagamento registrado');
}
function estornoModal(fichaId, pagId) {
  const f = ficha(fichaId), p = f.pagamentos.find(x => x.id === pagId);
  if (!p) return;
  const noCaixa = p.noCaixa && p.data === hoje() && DB.caixa.aberto;
  openModal({
    title: 'Estornar pagamento', subtitle: `Ficha ${f.codigo} · ${cliente(f.clienteId).nome}`, size: 'sm',
    body: `<p>Desfazer o pagamento de <b>${brl(p.valor)}</b> da ${p.parcela}ª parcela (${fmtDate(p.data)}, ${esc(p.forma)})?</p>
      <p class="hint" style="margin-top:8px">O valor volta a ficar em aberto na ficha.${noCaixa ? ' Uma saída de estorno será lançada no caixa de hoje.' : ''}</p>`,
    footer: `<button class="btn btn-ghost" data-action="verFicha" data-id="${f.id}">Cancelar</button><button class="btn btn-danger" data-action="confirmEstorno" data-id="${f.id}" data-pag="${p.id}">${icon('refresh')} Estornar</button>`,
  });
}

/* =========================================================
   VENDAS (lista de vendas + status de cada uma; a antiga tela Pedidos foi unida aqui)
   Por padrão o status é "Em aberto": as fichas quitadas só aparecem escolhendo o status.
   ========================================================= */
const VEND_PER = [['tudo', 'Todas as datas'], ['hoje', 'Hoje'], ['7d', 'Últimos 7 dias'], ['mes', 'Este mês'], ['30d', 'Últimos 30 dias'], ['90d', 'Últimos 90 dias']];
VIEWS.vendas = () => `
  ${pageHead('Vendas', 'Cada venda e a situação dela: quanto já foi pago e quanto falta', `
    <button class="btn btn-soft" data-action="exportVendas">${icon('download')} Exportar</button>
    <button class="btn btn-primary" data-action="novaVenda">${icon('plus')} Nova venda</button>`)}
  <section class="kpis kpis-3" id="vendasKpis"></section>
  <div class="card">
    ${filtrosHTML({ status: true, extra: `<div class="input-icon flt-per ${state.vendasPer !== 'tudo' ? 'on' : ''}">${icon('calendar')}<select class="input" id="vendasPer" aria-label="Data da venda">${VEND_PER.map(([v, l]) => `<option value="${v}" ${state.vendasPer === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` })}
    <div id="lista"></div>
  </div>`;
AFTER.vendas = () => {
  renderVendas(); bindFiltros(renderVendas);
  $('#vendasPer').onchange = e => { state.vendasPer = e.target.value; e.target.closest('.input-icon').classList.toggle('on', state.vendasPer !== 'tudo'); renderVendas(); };
};
/* Resumos das vendas filtradas (filtros comuns + status + data da venda), as mais recentes primeiro */
function vendasFiltradas() {
  const range = periodoRange(state.vendasPer);
  return filtrarFichas(DB.fichas).filter(f => naFaixa(f.data, range)).map(fichaResumo).filter(r => statusOk(r.st)).sort((a, b) => maisRecente(a.f, b.f));
}
const quitadaEm = r => r.f.pagamentos.reduce((m, p) => (p.data > m ? p.data : m), '');
const fmtDataCurta = iso => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y.slice(2)}`; };
function renderVendas() {
  const rs = vendasFiltradas();
  const per = VEND_PER.find(p => p[0] === state.vendasPer)[1].toLowerCase();
  const nAtr = rs.filter(r => r.st === 'atrasada').length, nQuit = rs.filter(r => r.st === 'quitada').length;
  const falta = sum(rs.map(r => r.saldo));
  $('#vendasKpis').innerHTML = `
    ${kpi({ dark: true, icon: 'cart', label: 'Valor vendido', value: brl(sum(rs.map(r => r.f.valor))), delta: `${plural(rs.length, 'venda', 'vendas')} · ${per}`, trend: 'neutral' })}
    ${kpi({ icon: 'checkCircle', label: 'Já recebido', value: brl(sum(rs.map(r => r.totalPago))), delta: plural(nQuit, 'quitada', 'quitadas'), trend: 'neutral' })}
    ${kpi({ icon: 'clock', label: 'Falta receber', value: brl(falta), delta: plural(nAtr, 'atrasada', 'atrasadas'), trend: nAtr ? 'alert' : 'neutral' })}`;
  const proxima = r => {
    const a = r.atual;
    if (r.st === 'quitada') return `<div class="muted">—<span class="cell-sub">quitada em ${fmtShort(quitadaEm(r))}</span></div>`;
    return `<div>${a.n}ª · <strong>${brl(a.falta)}</strong><span class="cell-sub ${a.st === 'vencida' ? 'falta' : a.st === 'hoje' ? 'text-warn' : ''}">${a.st === 'vencida' ? `venceu ${fmtShort(a.venc)} · ${plural(a.atraso, 'dia', 'dias')}` : a.st === 'hoje' ? 'vence hoje' : `vence ${fmtShort(a.venc)}`}</span></div>`;
  };
  $('#lista').innerHTML = rs.length ? `<div class="table-wrap"><table class="tbl">
    <thead><tr><th>Ficha</th><th>Cliente</th><th class="hide-md">Vendedor</th><th class="num hide-tab">Valor</th><th class="num hide-tab">Pago</th><th class="num">Falta</th><th>Próxima parcela</th><th>Status</th><th></th></tr></thead>
    <tbody>${rs.map(r => { const f = r.f, c = cliente(f.clienteId), quit = r.st === 'quitada'; return `<tr class="clickable" data-action="verFicha" data-id="${f.id}" tabindex="0">
      <td><div><strong>${esc(f.codigo)}</strong><span class="cell-sub hide-tab" title="Data da venda">${fmtDataCurta(f.data)}</span></div></td>
      <td><div><strong>${esc(c.nome)}</strong><span class="cell-sub">${esc(c.cidade)}</span></div></td>
      <td class="hide-md">${esc(firstName(membro(f.vendedorId)?.nome) || '—')}</td>
      <td class="num hide-tab">${brl(f.valor)}</td>
      <td class="num hide-tab">${brl(r.totalPago)}</td>
      <td class="num ${quit ? 'muted' : 'falta'}">${quit ? '—' : brl(r.saldo)}</td>
      <td>${proxima(r)}</td>
      <td>${fichaBadge(r.st)}</td>
      <td class="actions">${quit ? `<button class="btn-icon" data-action="comprovante" data-id="${f.id}" title="Comprovante" aria-label="Comprovante da ficha ${esc(f.codigo)}">${icon('printer')}</button>`
        : `<button class="btn btn-sm btn-primary" data-action="receber" data-id="${f.id}" title="Receber" aria-label="Receber da ficha ${esc(f.codigo)}">${icon('dollar')}<span class="hide-tab">Receber</span></button>`}</td></tr>`; }).join('')}
    </tbody></table></div>
    <div class="tbl-foot"><span class="muted sm">${plural(rs.length, 'venda', 'vendas')}</span><strong>Total ${brl(sum(rs.map(r => r.f.valor)))} · Falta <span class="falta">${brl(falta)}</span></strong></div>`
    : emptyState('cart', 'Nenhuma venda encontrada', !filtroAtivo(true) && state.vendasPer === 'tudo' ? 'Todas as vendas estão quitadas. Escolha o status “Quitada” para vê-las.' : 'Ajuste os filtros ou o período.');
}

/* =========================================================
   COBRANÇAS (parcelas das fichas)
   ========================================================= */
VIEWS.cobrancas = () => `
  ${pageHead('Cobranças', 'Parcelas das fichas: a vencer, vencidas e pagas')}
  <section class="kpis kpis-3" id="cobKpis"></section>
  <div class="card">
    ${filtrosHTML()}
    <div class="toolbar" id="cobChips"></div>
    <div id="lista"></div>
  </div>`;
AFTER.cobrancas = () => { renderCobrancas(); bindFiltros(renderCobrancas); };
function renderCobrancas() {
  const em7 = isoDay(7), mesIni = `${hoje().slice(0, 8)}01`;
  const fichas = filtrarFichas(DB.fichas);
  const itens = fichas.flatMap(f => { const r = fichaResumo(f), c = cliente(f.clienteId); return r.parcelas.map(p => ({ p, r, f, c })); });
  const grupo = p => (PAGAS.includes(p.st) ? 'pagas' : p.st === 'vencida' ? 'vencidas' : 'avencer');
  const venc = itens.filter(x => grupo(x.p) === 'vencidas'), aVencer = itens.filter(x => grupo(x.p) === 'avencer'), pagas = itens.filter(x => grupo(x.p) === 'pagas');
  const semana = aVencer.filter(x => x.p.venc <= em7);
  const pagsMes = fichas.flatMap(f => f.pagamentos).filter(p => p.data >= mesIni);
  $('#cobKpis').innerHTML = `
    ${kpi({ icon: 'clock', label: 'A receber', value: brl(sum(aVencer.map(x => x.p.falta))), delta: `${plural(aVencer.length, 'parcela', 'parcelas')} no prazo`, trend: 'neutral' })}
    ${kpi({ dark: true, icon: 'alert', label: 'Vencidas', value: brl(sum(venc.map(x => x.p.falta))), delta: `${plural(new Set(venc.map(x => x.c.id)).size, 'cliente', 'clientes')} em atraso`, trend: 'neutral' })}
    ${kpi({ icon: 'checkCircle', label: 'Recebido no mês', value: brl(sum(pagsMes.map(p => p.valor))), delta: plural(pagsMes.length, 'pagamento', 'pagamentos'), trend: 'neutral' })}`;
  $('#cobChips').innerHTML = chips([['pendentes', 'Pendentes', venc.length + aVencer.length], ['vencidas', 'Vencidas', venc.length], ['semana', 'Vencem em 7 dias', semana.length], ['pagas', 'Pagas', pagas.length]], state.cobFilter, 'cobFilter');
  const list = { pendentes: [...venc, ...aVencer], vencidas: venc, semana, pagas }[state.cobFilter] || [];
  if (state.cobFilter === 'pagas') list.sort((a, b) => (b.p.ultimoPag?.data || '').localeCompare(a.p.ultimoPag?.data || ''));
  else list.sort((a, b) => a.p.venc.localeCompare(b.p.venc) || a.f.codigo.localeCompare(b.f.codigo));
  $('#lista').innerHTML = list.length ? `<div class="table-wrap"><table class="tbl">
    <thead><tr><th>Cliente</th><th class="hide-md">Cidade</th><th>Vencimento</th><th class="num">Valor</th><th>Status</th><th class="actions">Ações</th></tr></thead>
    <tbody>${list.map(({ p, f, c }) => {
      const pend = grupo(p) !== 'pagas';
      return `<tr>
      <td class="wrap" style="min-width:170px"><div class="cell-user"><span class="avatar sm soft">${initials(c.nome)}</span><div><strong>${esc(c.nome)}</strong><span>Ficha ${esc(f.codigo)} · ${p.n}ª parcela</span></div></div></td>
      <td class="hide-md">${esc(c.cidade)}</td>
      <td><div>${fmtDate(p.venc)}${p.st === 'vencida' ? `<span class="cell-sub falta">${plural(p.atraso, 'dia', 'dias')} de atraso</span>` : p.st === 'hoje' ? '<span class="cell-sub text-warn">vence hoje</span>' : !pend && p.ultimoPag ? `<span class="cell-sub">pago em ${fmtShort(p.ultimoPag.data)}</span>` : ''}</div></td>
      <td class="num"><div><strong>${pend ? brl(p.falta) : p.st === 'coberta' ? '—' : brl(p.pago)}</strong>${pend && p.fechada ? `<span class="cell-sub">de ${brl(p.devido)}</span>` : ''}${p.st === 'diferenca' ? `<span class="cell-sub falta">faltou ${brl(p.falta)} → ${p.n + 1}ª</span>` : ''}</div></td>
      <td>${parcBadge(p)}</td>
      <td class="actions">${pend ? `<button class="btn btn-sm btn-ghost" data-action="whats" data-val="${esc(c.nome)}" data-cob="1" title="Cobrar via WhatsApp" aria-label="Cobrar ${esc(c.nome)} via WhatsApp">${icon('message')}<span class="hide-md">Cobrar</span></button>
        <button class="btn btn-sm btn-primary" data-action="receber" data-id="${f.id}" data-parcela="${p.n}">${icon('dollar')} Receber</button>`
        : `<button class="btn btn-sm btn-ghost" data-action="verFicha" data-id="${f.id}">${icon('file')} Ver ficha</button>`}</td></tr>`;
    }).join('')}</tbody></table></div>` : emptyState('receipt', 'Nada por aqui', 'Nenhuma parcela neste filtro.');
}

/* =========================================================
   CAIXA
   ========================================================= */
VIEWS.caixa = () => {
  const c = DB.caixa;
  const ent = sum(c.movs.filter(m => m.tipo === 'entrada').map(m => m.valor));
  const sai = sum(c.movs.filter(m => m.tipo === 'saida').map(m => m.valor));
  const porForma = FORMAS.map(p => [p, sum(c.movs.filter(m => m.tipo === 'entrada' && m.forma === p).map(m => m.valor))]);
  const saiDinheiro = sum(c.movs.filter(m => m.tipo === 'saida' && m.forma === 'Dinheiro').map(m => m.valor));
  const gaveta = c.saldoInicial + porForma[0][1] - saiDinheiro;
  return `
  ${pageHead('Caixa', 'Pagamentos recebidos no dia, despesas e fechamento', c.aberto ? `
    <button class="btn btn-soft" data-action="movCaixa" data-val="entrada">${icon('arrowDownCircle')} Registrar entrada</button>
    <button class="btn btn-soft" data-action="movCaixa" data-val="saida">${icon('arrowUpCircle')} Registrar saída</button>
    <button class="btn btn-primary" data-action="fecharCaixa">${icon('lock')} Fechar caixa</button>` :
    `<button class="btn btn-primary" data-action="abrirCaixa">${icon('register')} Abrir caixa</button>`)}
  ${c.aberto ? '' : `<div class="alert" style="margin-bottom:16px">${icon('info')}<span>Com o caixa fechado, os pagamentos continuam sendo lançados nas fichas, mas não entram no caixa.</span></div>`}
  <section class="kpis kpis-4">
    <div class="kpi kpi-wide"><div class="caixa-status ${c.aberto ? '' : 'closed'}"><span class="big-ico">${icon(c.aberto ? 'register' : 'lock')}</span>
      <div><h3>${c.aberto ? 'Caixa Aberto' : 'Caixa Fechado'}</h3><span class="muted sm">${c.aberto ? `Desde ${fmtShort(c.data)} às ${c.abertura}` : `Fechado às ${c.fechamento}`} · ${esc(c.operador)}</span></div></div></div>
    ${kpi({ dark: true, icon: 'wallet', label: 'Saldo atual', value: brl(saldoCaixa()), delta: `Fundo de troco ${brl(c.saldoInicial)}`, trend: 'neutral' })}
    ${kpi({ icon: 'arrowDownCircle', label: 'Entradas', value: brl(ent), delta: plural(c.movs.filter(m => m.tipo === 'entrada').length, 'lançamento', 'lançamentos'), trend: 'neutral' })}
    ${kpi({ icon: 'arrowUpCircle', label: 'Saídas', value: brl(sai), delta: plural(c.movs.filter(m => m.tipo === 'saida').length, 'lançamento', 'lançamentos'), trend: 'neutral' })}
  </section>
  <section class="grid-main" style="margin-bottom:0">
    <div class="card">
      <div class="card-head"><h3>Movimentações</h3><span class="muted sm">${plural(c.movs.length, 'registro', 'registros')}</span></div>
      ${c.movs.length ? `<div class="table-wrap"><table class="tbl">
        <thead><tr><th>Horário</th><th>Descrição</th><th>Tipo</th><th class="num">Valor</th></tr></thead>
        <tbody>${c.movs.map(m => `<tr>
          <td class="muted">${m.hora}</td>
          <td class="wrap"><div>${esc(m.desc)}<span class="cell-sub">${m.forma ? `${esc(m.forma)} · ` : ''}por ${esc(m.resp)}</span></div></td>
          <td><span class="badge ${m.tipo === 'entrada' ? 'success' : 'danger'}">${m.tipo === 'entrada' ? 'Entrada' : 'Saída'}</span></td>
          <td class="num strong ${m.tipo === 'saida' ? 'text-danger' : ''}">${m.tipo === 'saida' ? '− ' : ''}${brl(m.valor)}</td></tr>`).join('')}
        </tbody></table></div>` : emptyState('register', 'Sem movimentações', 'Os pagamentos das fichas e os lançamentos aparecem aqui.')}
    </div>
    <div class="stack">
      <div class="card">
        <div class="card-head"><h3>Resumo por forma</h3></div>
        <div class="summary-list">
          ${porForma.map(([p, v]) => `<div class="r"><span>${payTag(p)}</span><strong>${brl(v)}</strong></div>`).join('')}
          <div class="r"><span class="muted">Saídas</span><strong class="text-danger">− ${brl(sai)}</strong></div>
          <div class="r total"><span>Saldo</span><span>${brl(saldoCaixa())}</span></div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Dinheiro na gaveta</h3>${icon('cash')}</div>
        <div class="kpi-value">${brl(gaveta)}</div>
        <p class="hint">Fundo de troco + recebimentos em dinheiro − saídas em dinheiro. Use este valor para conferir no fechamento.</p>
      </div>
    </div>
  </section>`;
};
function movCaixaModal(tipo) {
  const ent = tipo === 'entrada';
  openModal({
    title: ent ? 'Registrar entrada' : 'Registrar saída', subtitle: ent ? 'Reforço de troco, recebimentos avulsos…' : 'Combustível, compras, retiradas…', size: 'sm',
    body: `<div class="stack" id="movForm" style="gap:14px">
      <div class="field"><label>Valor (R$)</label><input class="input" name="valor" inputmode="decimal" placeholder="0,00"></div>
      <div class="field"><label>Descrição</label><input class="input" name="desc" placeholder="${ent ? 'Ex.: Reforço de troco' : 'Ex.: Combustível da rota de cobrança'}"></div>
      <div class="field"><label>Forma</label><select class="input" name="forma">${FORMAS.map(x => `<option>${x}</option>`).join('')}</select></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarMov" data-val="${tipo}">${icon('check')} Registrar</button>`,
  });
}
function fecharCaixaModal() {
  const ent = sum(DB.caixa.movs.filter(m => m.tipo === 'entrada').map(m => m.valor));
  const sai = sum(DB.caixa.movs.filter(m => m.tipo === 'saida').map(m => m.valor));
  const saldo = saldoCaixa();
  openModal({
    title: 'Fechar caixa', subtitle: `Aberto às ${DB.caixa.abertura} por ${DB.caixa.operador}`, size: 'sm',
    body: `<div class="summary-list">
        <div class="r"><span>Fundo de troco</span><strong>${brl(DB.caixa.saldoInicial)}</strong></div>
        <div class="r"><span>Entradas</span><strong class="text-success">+ ${brl(ent)}</strong></div>
        <div class="r"><span>Saídas</span><strong class="text-danger">− ${brl(sai)}</strong></div>
        <div class="r total"><span>Saldo esperado</span><span>${brl(saldo)}</span></div>
      </div>
      <div class="field" style="margin-top:14px"><label>Valor conferido (R$)</label><input class="input" id="valorContado" inputmode="decimal" placeholder="${money(saldo)}"></div>
      <div class="diff" id="diffBox" style="margin-top:10px"><span>Diferença</span><span>—</span></div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="confirmFechar">${icon('lock')} Confirmar fechamento</button>`,
    onOpen: bd => {
      $('#valorContado', bd).addEventListener('input', e => {
        const d = parseMoney(e.target.value) - saldo;
        $('#diffBox', bd).innerHTML = `<span>Diferença</span><span class="${Math.abs(d) < 0.01 ? 'text-success' : 'text-danger'}">${d > 0 ? '+' : ''}${brl(d)}</span>`;
      });
    },
  });
}

/* =========================================================
   ESTOQUE
   ========================================================= */
VIEWS.estoque = () => {
  const low = DB.estoque.filter(e => e.qtd < e.min);
  return `
  ${pageHead('Estoque', 'Insumos usados na montagem das cestas', `
    <button class="btn btn-soft" data-action="exportEstoque">${icon('download')} Lista de compras</button>
    <button class="btn btn-primary" data-action="novoItem">${icon('plus')} Adicionar item</button>`)}
  <section class="kpis kpis-3">
    ${kpi({ icon: 'warehouse', label: 'Itens cadastrados', value: DB.estoque.length, delta: `${num(sum(DB.estoque.map(e => e.qtd)))} unidades`, trend: 'neutral' })}
    ${kpi({ dark: true, icon: 'alert', label: 'Abaixo do mínimo', value: low.length, delta: low.length ? 'Repor com urgência' : 'Tudo certo', trend: 'neutral' })}
    ${kpi({ icon: 'dollar', label: 'Valor em estoque', value: brl(sum(DB.estoque.map(e => e.qtd * e.custo))), delta: 'a preço de custo', trend: 'neutral' })}
  </section>
  <div class="card">
    <div class="toolbar">
      <div class="input-icon grow" style="min-width:220px">${icon('search')}<input class="input" id="estSearch" aria-label="Buscar itens do estoque" placeholder="Buscar item..." value="${esc(state.estQ)}"></div>
      <button class="chip ${state.estLow ? 'active' : ''}" data-action="estLow" aria-pressed="${state.estLow}">${icon('alert')} Só abaixo do mínimo <span class="n">${low.length}</span></button>
    </div>
    <div id="estTable"></div>
  </div>`;
};
AFTER.estoque = () => {
  renderEstTable();
  $('#estSearch').addEventListener('input', e => { state.estQ = e.target.value; renderEstTable(); });
};
function renderEstTable() {
  const q = norm(state.estQ);
  const list = DB.estoque.filter(e => (!state.estLow || e.qtd < e.min) && (!q || norm(e.item).includes(q)));
  $('#estTable').innerHTML = list.length ? `<div class="table-wrap"><table class="tbl">
    <thead><tr><th>Item</th><th class="hide-md">Categoria</th><th style="min-width:160px">Quantidade</th><th class="num">Mínimo</th><th class="num hide-md">Custo un.</th><th>Status</th><th class="actions">Ações</th></tr></thead>
    <tbody>${list.map(e => {
      const r = e.qtd / e.min, cls = r < 0.5 ? 'danger' : r < 1 ? 'warn' : 'success';
      return `<tr>
      <td class="strong">${esc(e.item)}</td><td class="hide-md"><span class="badge outline">${e.cat}</span></td>
      <td><div class="row"><div class="progress ${cls}"><span style="width:${Math.min(100, (r / 2) * 100)}%"></span></div><span class="strong nowrap" style="min-width:64px">${e.qtd} ${e.un}</span></div></td>
      <td class="num muted">${e.min}</td><td class="num hide-md">${brl(e.custo)}</td>
      <td><span class="badge ${cls}">${r < 0.5 ? 'Crítico' : r < 1 ? 'Baixo' : 'OK'}</span></td>
      <td class="actions"><button class="btn btn-sm btn-soft" data-action="movEstoque" data-id="${e.id}" data-val="entrada" title="Entrada" aria-label="Entrada de ${esc(e.item)}">${icon('plus')}<span class="hide-tab">Entrada</span></button>
        <button class="btn-icon" data-action="movEstoque" data-id="${e.id}" data-val="saida" title="Saída" aria-label="Saída de ${esc(e.item)}">${icon('minus')}</button>
        <button class="btn-icon" data-action="editItem" data-id="${e.id}" title="Editar item" aria-label="Editar ${esc(e.item)}">${icon('edit')}</button></td></tr>`;
    }).join('')}</tbody></table></div>` : emptyState('warehouse', 'Nenhum item encontrado', 'Ajuste a busca ou os filtros.');
}
/* Cadastro e edição de um item. A quantidade só muda por Entrada/Saída (fica no histórico);
   no cadastro entra a quantidade inicial. */
const EST_UNIDADES = [['un', 'Unidade (un)'], ['pct', 'Pacote (pct)'], ['cx', 'Caixa (cx)'], ['fd', 'Fardo (fd)'], ['lata', 'Lata'], ['kg', 'Quilo (kg)'], ['L', 'Litro (L)']];
function itemEstoqueModal(id) {
  const e = id ? DB.estoque.find(x => x.id === id) : null;
  const cats = [...new Set(['Alimentos', 'Limpeza', 'Higiene', 'Embalagens', ...DB.estoque.map(x => x.cat), 'Outros'])];
  const uns = EST_UNIDADES.some(([v]) => v === e?.un) || !e ? EST_UNIDADES : [...EST_UNIDADES, [e.un, e.un]];
  openModal({
    title: e ? 'Editar item' : 'Adicionar item ao estoque', subtitle: e ? `${e.item} · atual: ${e.qtd} ${e.un}` : 'Insumo usado na montagem das cestas',
    body: `<div class="form-grid" id="estForm">
      <div class="field full"><label>Nome do item *</label><input class="input" name="item" value="${esc(e?.item)}" placeholder="Ex.: Arroz Tipo 1 5kg"></div>
      <div class="field"><label>Categoria</label><select class="input" name="cat">${cats.map(c => `<option ${(e?.cat || 'Alimentos') === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="field"><label>Unidade</label><select class="input" name="un">${uns.map(([v, l]) => `<option value="${esc(v)}" ${(e?.un || 'un') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      ${e ? '' : '<div class="field"><label>Quantidade inicial</label><input class="input" name="qtd" type="number" min="0" step="1" inputmode="numeric" value="0"></div>'}
      <div class="field"><label>Estoque mínimo *</label><input class="input" name="min" type="number" min="1" step="1" inputmode="numeric" value="${e ? e.min : ''}" placeholder="Ex.: 30"></div>
      <div class="field ${e ? '' : 'full'}"><label>Custo unitário (R$)</label><input class="input" name="custo" inputmode="decimal" value="${e ? money(e.custo) : ''}" placeholder="0,00"></div>
      ${e ? '<p class="hint full">A quantidade muda pelos botões Entrada e Saída da lista, para ficar registrada no histórico.</p>' : ''}
    </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarItem" data-id="${e?.id || ''}">${icon('check')} ${e ? 'Salvar alterações' : 'Adicionar item'}</button>`,
  });
}
function movEstoqueModal(id, tipo) {
  const e = DB.estoque.find(x => x.id === id);
  openModal({
    title: tipo === 'entrada' ? 'Entrada de estoque' : 'Saída de estoque', subtitle: `${e.item} · atual: ${e.qtd} ${e.un}`, size: 'sm',
    body: `<div class="stack" style="gap:14px">
      <div class="field"><label>Quantidade (${e.un})</label><input class="input" id="movQtd" type="number" min="1" value="${tipo === 'entrada' ? Math.max(e.min * 2 - e.qtd, 10) : 1}"></div>
      <div class="field"><label>Motivo</label><select class="input" id="movMotivo">${(tipo === 'entrada' ? ['Compra de fornecedor', 'Devolução', 'Ajuste de inventário'] : ['Montagem de cestas', 'Avaria / vencimento', 'Ajuste de inventário']).map(m => `<option>${m}</option>`).join('')}</select></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="confirmMovEst" data-id="${id}" data-val="${tipo}">${icon('check')} Confirmar</button>`,
  });
}

/* =========================================================
   RELATÓRIOS (dados reais das fichas)
   ========================================================= */
const REL_PER = [['mes', 'Este mês'], ['30d', 'Últimos 30 dias'], ['90d', 'Últimos 90 dias'], ['tudo', 'Todo o período']];
let relCache = null;
function relDados() {
  const s = state.rel, range = periodoRange(s.per);
  const base = DB.fichas.filter(f => naLista(s.cidades, cliente(f.clienteId).cidade) && naLista(s.vendedores, f.vendedorId));
  const vendidas = base.filter(f => naFaixa(f.data, range));
  const rs = vendidas.map(fichaResumo);
  const pags = base.flatMap(f => f.pagamentos.filter(p => naFaixa(p.data, range)));
  return {
    range, base, vendidas, rs, pags, serie: serieVendas(range, base),
    vendido: sum(vendidas.map(f => f.valor)),
    recebido: sum(pags.map(p => p.valor)),
    falta: sum(rs.map(r => r.saldo)),
    atraso: sum(rs.flatMap(r => r.parcelas.filter(p => p.st === 'vencida').map(p => p.falta))),
    nAtrasadas: rs.filter(r => r.st === 'atrasada').length,
  };
}
/* Filtros fixos no topo (período, cidades e vendedores, com várias escolhas); só o conteúdo
   abaixo é redesenhado, então a lista aberta continua aberta enquanto se marca as opções */
VIEWS.relatorios = () => {
  const s = state.rel;
  return `
  ${pageHead('Relatórios', 'Vendas, recebimentos e saldos calculados a partir das fichas', `
    <button class="btn btn-soft" data-action="exportPDF">${icon('file')} Exportar PDF</button>
    <button class="btn btn-primary" data-action="exportExcel">${icon('sheet')} Exportar Excel</button>`)}
  <section class="card rel-filters" aria-label="Filtros do relatório">
    <div class="rf-item"><span class="label" id="rfPer">Período</span>
      <div class="input-icon rf-per">${icon('calendar')}<select class="input input-sm" id="relPer" aria-labelledby="rfPer">${REL_PER.map(([v, l]) => `<option value="${v}" ${s.per === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    <div class="rf-item"><span class="label">Cidades</span>${multiHTML('relCid', MULTI.cidades, s.cidades, { cls: 'rf-ms', sm: true })}</div>
    <div class="rf-item"><span class="label">Vendedores</span>${multiHTML('relVend', MULTI.vendedores, s.vendedores, { cls: 'rf-ms', sm: true })}</div>
  </section>
  <div id="relBody"></div>`;
};
function relBodyHTML() {
  const s = state.rel, d = (relCache = relDados()), se = d.serie;
  const vends = vendedores().filter(v => naLista(s.vendedores, v.id)).map(v => {
    const fs = d.vendidas.filter(f => f.vendedorId === v.id);
    return { label: v.nome, v: sum(fs.map(f => f.valor)), sub: `${plural(fs.length, 'venda', 'vendas')} · falta ${brl(sum(fs.map(f => fichaResumo(f).saldo)))}` };
  }).sort((a, b) => b.v - a.v);
  const cids = listaCidades().filter(c => naLista(s.cidades, c)).map(c => {
    const fs = d.vendidas.filter(f => cliente(f.clienteId).cidade === c);
    const rec = sum(d.base.filter(f => cliente(f.clienteId).cidade === c).flatMap(f => f.pagamentos).filter(p => naFaixa(p.data, d.range)).map(p => p.valor));
    return { label: c, v: sum(fs.map(f => f.valor)), sub: `${plural(fs.length, 'venda', 'vendas')} · recebido ${brl(rec)}` };
  }).sort((a, b) => b.v - a.v);
  const saldos = d.rs.filter(r => r.saldo > EPS).sort((a, b) => b.saldo - a.saldo).slice(0, 8);
  const pctAtraso = d.vendidas.length ? Math.round((d.nAtrasadas / d.vendidas.length) * 100) : 0;
  return `
  <section class="kpis kpis-4">
    ${kpi({ icon: 'cart', label: 'Vendido', value: brl(d.vendido), delta: plural(d.vendidas.length, 'venda', 'vendas'), trend: 'neutral' })}
    ${kpi({ icon: 'checkCircle', label: 'Recebido', value: brl(d.recebido), delta: plural(d.pags.length, 'pagamento', 'pagamentos'), trend: 'neutral' })}
    ${kpi({ icon: 'clock', label: 'Falta receber', value: brl(d.falta), delta: 'das vendas do período', trend: 'neutral' })}
    ${kpi({ dark: true, icon: 'alert', label: 'Em atraso', value: brl(d.atraso), delta: `${d.nAtrasadas} de ${plural(d.vendidas.length, 'venda', 'vendas')} (${pctAtraso}%)`, trend: 'neutral' })}
  </section>
  <section class="grid-main">
    <div class="card">
      <div class="card-head"><h3>Vendido × recebido <span class="muted">(${se.unidade})</span></h3>${segView(s.tabela, 'relView')}</div>
      ${s.tabela ? serieTabela(se) : `<div class="chart-legend"><span><i style="background:${SERIES[0]}"></i>Vendido</span><span><i style="background:${SERIES[1]}"></i>Recebido</span></div>
      <div class="chart" id="relChart"></div>`}
    </div>
    <div class="card">
      <div class="card-head"><h3>Recebido por forma de pagamento</h3><span class="muted sm">${brl(d.recebido)}</span></div>
      ${segBar(FORMAS.map(p => ({ label: p, v: sum(d.pags.filter(x => x.forma === p).map(x => x.valor)), color: PAY_COLOR[p] })))}
    </div>
  </section>
  <section class="grid-2">
    <div class="card"><div class="card-head"><h3>Vendido por vendedor</h3></div>${vends.length ? hbars(vends) : emptyState('users', 'Sem vendedores', '')}</div>
    <div class="card"><div class="card-head"><h3>Vendido por cidade</h3></div>${hbars(cids)}</div>
  </section>
  <div class="card" style="margin-top:16px">
    <div class="card-head"><h3>Maiores saldos em aberto</h3><span class="muted sm">vendas do período</span></div>
    ${saldos.length ? `<div class="table-wrap"><table class="tbl">
      <thead><tr><th>Ficha</th><th>Cliente</th><th class="hide-md">Cidade</th><th>Status</th><th class="num">Falta</th></tr></thead>
      <tbody>${saldos.map(r => { const c = cliente(r.f.clienteId); return `<tr class="clickable" data-action="verFicha" data-id="${r.f.id}" tabindex="0"><td class="strong">${esc(r.f.codigo)}</td><td>${esc(c.nome)}</td><td class="hide-md">${esc(c.cidade)}</td><td>${fichaBadge(r.st)}</td><td class="num falta">${brl(r.saldo)}</td></tr>`; }).join('')}</tbody>
    </table></div>` : emptyState('checkCircle', 'Nada em aberto', 'As vendas deste período estão quitadas.')}
  </div>`;
}
function renderRel() {
  const body = $('#relBody');
  if (!body) return;
  body.innerHTML = relBodyHTML();
  const el = $('#relChart'), se = relCache?.serie;
  if (el && se) lineChart(el, se.labels, [{ name: 'Vendido', values: se.vendido, color: SERIES[0] }, { name: 'Recebido', values: se.recebido, color: SERIES[1] }],
    { tip: i => se.tips[i], label: `Gráfico de linhas: valor vendido e valor recebido ${se.unidade}` });
}
AFTER.relatorios = () => {
  const s = state.rel;
  $('#relPer').addEventListener('change', e => { s.per = e.target.value; renderRel(); });
  bindMulti($('[data-ms="relCid"]'), MULTI.cidades, () => s.cidades, v => { s.cidades = v; renderRel(); });
  bindMulti($('[data-ms="relVend"]'), MULTI.vendedores, () => s.vendedores, v => { s.vendedores = v; renderRel(); });
  renderRel();
};

function downloadCSV(name, rows) {
  const csv = '﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const fichaCSV = r => {
  const f = r.f, c = cliente(f.clienteId);
  return [f.codigo, fmtDate(f.data), c.nome, c.cidade, membro(f.vendedorId)?.nome || '', money(f.valor), money(r.totalPago), money(r.saldo), fichaStLabel(r.st)];
};
const FICHA_CSV_HEAD = ['Ficha', 'Data da venda', 'Cliente', 'Cidade', 'Vendedor', 'Valor', 'Pago', 'Falta', 'Status'];

/* =========================================================
   EQUIPE (Bruno e Stefany entram; vendedores são só cadastro)
   ========================================================= */
VIEWS.equipe = () => {
  const admins = DB.equipe.filter(e => e.cargo !== 'Vendedor'), vends = vendedores();
  const mesIni = `${hoje().slice(0, 8)}01`, t = hoje();
  return `
  ${pageHead('Equipe', `${plural(admins.length, 'administradora', 'administradoras')} · ${plural(vends.length, 'vendedor', 'vendedores')}`, `<button class="btn btn-primary" data-action="novoMembro">${icon('userPlus')} Novo membro</button>`)}
  <div class="section-title">${icon('shield')} Administradoras <span class="muted sm">· acesso total ao sistema</span></div>
  <div class="team">${admins.map(e => {
    const lanc = DB.historico.filter(h => h.dia === 0 && h.user === e.nome && ['venda', 'pagamento'].includes(h.tipo)).length;
    const receb = sum(DB.fichas.flatMap(f => f.pagamentos).filter(p => p.data === t && p.por === e.nome).map(p => p.valor));
    return `<div class="card member">
      ${e.nome === DB.user.nome ? '<span class="status-dot on">Você</span>' : ''}
      <span class="avatar xl">${initials(e.nome)}</span>
      <h4>${esc(e.nome)}</h4>
      <span class="badge dark">${esc(e.cargo)} · acesso total</span>
      <span class="contact">${esc(e.email || '—')}<br>${esc(e.tel || '—')}</span>
      <div class="m-stats"><div><strong>${lanc}</strong><span>lançamentos hoje</span></div><div><strong>${brl(receb)}</strong><span>recebido hoje</span></div></div>
    </div>`;
  }).join('')}</div>
  <div class="section-title">${icon('users')} Vendedores <span class="muted sm">· só cadastro, não entram no sistema</span></div>
  <div class="team">${vends.map(e => {
    const clis = DB.clientes.filter(c => c.vendedorId === e.id).length;
    const mes = DB.fichas.filter(f => f.vendedorId === e.id && f.data >= mesIni);
    return `<div class="card member">
      <span class="avatar xl soft">${initials(e.nome)}</span>
      <h4>${esc(e.nome)}</h4>
      <span class="badge outline">Vendedor</span>
      <span class="contact">${esc(e.tel || '—')}</span>
      <div class="m-stats"><div><strong>${clis}</strong><span>clientes vinculados</span></div><div><strong>${brl(sum(mes.map(f => f.valor)))}</strong><span>${plural(mes.length, 'venda', 'vendas')} no mês</span></div></div>
    </div>`;
  }).join('')}</div>`;
};

/* =========================================================
   CONFIGURAÇÕES
   ========================================================= */
VIEWS.configuracoes = () => {
  const e = DB.empresa;
  const sw = (t, s, on) => `<div class="setting-row"><div><strong>${t}</strong><span>${s}</span></div><label class="switch"><input type="checkbox" ${on ? 'checked' : ''} aria-label="${t}"><span class="track"></span></label></div>`;
  return `
  ${pageHead('Configurações', 'Empresa, valor da cesta e parcelas', `<button class="btn btn-primary" data-action="salvarConfig">${icon('check')} Salvar alterações</button>`)}
  <div class="settings">
    <nav class="settings-nav">
      <a href="#cfg-empresa" data-action="scrollTo">${icon('building')} Empresa</a>
      <a href="#cfg-vendas" data-action="scrollTo">${icon('basket')} Cesta e parcelas</a>
      <a href="#cfg-notif" data-action="scrollTo">${icon('bell')} Notificações</a>
      <a href="#cfg-seg" data-action="scrollTo">${icon('shield')} Acesso</a>
    </nav>
    <div class="stack" id="cfgForm">
      <div class="card" id="cfg-empresa"><div class="card-head"><h3>Dados da empresa</h3></div>
        <div class="form-grid">
          <div class="field"><label>Nome fantasia</label><input class="input" name="nome" value="${esc(e.nome)}"></div>
          <div class="field"><label>CNPJ</label><input class="input" name="cnpj" value="${esc(e.cnpj)}"></div>
          <div class="field"><label>Telefone</label><input class="input" name="telefone" data-mask="phone" value="${esc(e.telefone)}"></div>
          <div class="field"><label>WhatsApp</label><input class="input" name="whatsapp" data-mask="phone" value="${esc(e.whatsapp)}"></div>
          <div class="field full"><label>Endereço</label><input class="input" name="endereco" value="${esc(e.endereco)}"></div>
        </div></div>
      <div class="card" id="cfg-vendas"><div class="card-head"><h3>Cesta e parcelas</h3><span class="muted sm">Vale para as próximas vendas</span></div>
        <div class="venda-head"><img class="cesta-mini" src="${IMG_CESTA}" alt=""><div><strong>Cesta básica</strong><span id="cfgResumo"></span></div></div>
        <div class="form-grid" style="margin-bottom:8px">
          <div class="field"><label>Valor da cesta (R$)</label><input class="input" name="valorCesta" inputmode="decimal" value="${money(e.valorCesta)}"></div>
          <div class="field"><label>Número de parcelas</label><select class="input" name="parcelas">${[1, 2, 3].map(n => `<option value="${n}" ${e.parcelas === n ? 'selected' : ''}>${n}×</option>`).join('')}</select></div>
          ${[0, 1, 2].map(k => `<div class="field prazo-field" data-k="${k}"><label>Vencimento da ${k + 1}ª parcela (dias após a venda)</label><input class="input" name="prazo${k}" type="number" min="1" max="365" value="${prazoDe(k)}"></div>`).join('')}
        </div>
        ${sw('Aceitar PIX', 'Forma de pagamento disponível ao receber', true)}
        ${sw('Aceitar cartão', 'Débito e crédito na maquininha', true)}
        ${sw('Imprimir comprovante ao lançar a venda', 'Abre a impressão logo após salvar', false)}
      </div>
      <div class="card" id="cfg-notif"><div class="card-head"><h3>Notificações</h3></div>
        ${sw('Parcelas vencidas', 'Resumo diário às 9h', true)}
        ${sw('Parcelas que vencem hoje', 'Aviso no início do dia', true)}
        ${sw('Estoque abaixo do mínimo', 'Alerta quando um insumo precisar de reposição', true)}
        ${sw('Relatório semanal por e-mail', 'Toda segunda-feira', false)}
      </div>
      <div class="card" id="cfg-seg"><div class="card-head"><h3>Acesso e segurança</h3></div>
        <div class="setting-row"><div><strong>Contas com acesso total</strong><span>${DB.equipe.filter(x => x.acesso).map(x => esc(x.nome)).join(' e ')}, cada um com seu login</span></div><button class="btn btn-soft btn-sm" data-action="goto" data-to="equipe">${icon('badge')} Ver equipe</button></div>
        <div class="setting-row"><div><strong>Trocar minha senha</strong><span>Conta de ${esc(DB.user.nome)} (${esc(DB.user.email)})</span></div><button class="btn btn-soft btn-sm" data-action="trocarSenha">${icon('lock')} Trocar senha</button></div>
        <div class="setting-row"><div><strong>Restaurar dados de demonstração</strong><span>Descarta tudo que foi feito nesta sessão</span></div><button class="btn btn-danger btn-sm" data-action="resetDemo">${icon('refresh')} Restaurar</button></div>
      </div>
    </div>
  </div>`;
};
AFTER.configuracoes = () => {
  const form = $('#cfgForm');
  const upd = () => {
    const n = +$('[name=parcelas]', form).value, v = parseMoney($('[name=valorCesta]', form).value);
    $$('.prazo-field', form).forEach(el => { el.hidden = +el.dataset.k >= n; });
    const partes = dividir(v, n);
    $('#cfgResumo').textContent = `${brl(v)} ${n === 1 ? 'em 1 parcela' : `em ${n}× de ${brl(partes[0])}`} · ${Array.from({ length: n }, (_, k) => `${k + 1}ª em ${$(`[name=prazo${k}]`, form).value || prazoDe(k)} dias`).join(', ')}`;
  };
  form.addEventListener('input', upd);
  form.addEventListener('change', upd);
  upd();
};

/* =========================================================
   HISTÓRICO
   ========================================================= */
const HIST_ICON = { venda: 'cart', pagamento: 'dollar', cliente: 'users', caixa: 'register', estoque: 'warehouse', sistema: 'settings' };
VIEWS.historico = () => {
  const tipos = [['todos', 'Tudo'], ['venda', 'Vendas'], ['pagamento', 'Pagamentos'], ['cliente', 'Clientes'], ['caixa', 'Caixa'], ['estoque', 'Estoque'], ['sistema', 'Sistema']];
  const list = DB.historico.filter(h => state.histFilter === 'todos' || h.tipo === state.histFilter);
  const days = [...new Set(list.map(h => h.dia))].sort((a, b) => b - a);
  return `
  ${pageHead('Histórico', 'Registro de todas as ações feitas no sistema')}
  <div class="card">
    <div class="toolbar">${chips(tipos, state.histFilter, 'histFilter')}</div>
    <div class="timeline">${list.length ? days.map(d => `
      <div class="tl-day">${d === 0 ? 'Hoje' : d === -1 ? 'Ontem' : fmtDate(isoDay(d))}</div>
      ${list.filter(h => h.dia === d).map(h => `<div class="tl-item"><time>${h.hora}</time><span class="tl-ico">${icon(HIST_ICON[h.tipo] || 'history')}</span>
        <div class="tl-body"><p>${esc(h.acao)}</p><span>por ${esc(h.user)}</span></div></div>`).join('')}`).join('')
      : emptyState('history', 'Sem registros', 'Nenhuma ação deste tipo.')}</div>
  </div>`;
};

/* =========================================================
   AÇÕES (delegação de eventos via data-action)
   ========================================================= */
const ACTIONS = {
  goto: el => go(el.dataset.to),
  openSidebar: () => $('#app').classList.add('sb-open'),
  closeSidebar: () => closeSidebar(),
  toggleDD: el => { const dd = el.closest('.dropdown'); const open = !dd.classList.contains('open'); closeDropdowns(); dd.classList.toggle('open', open); },
  readAll: () => { DB.notificacoes.forEach(n => lidas.add(n.key)); renderChrome(); },
  openNotif: el => {
    const n = DB.notificacoes[+el.dataset.i];
    lidas.add(n.key);
    closeDropdowns();
    if (n.cob) state.cobFilter = n.cob;
    go(n.go);
    if (n.ficha) fichaModal(n.ficha);
  },
  scrollTo: (el, e) => { e.preventDefault(); $(el.getAttribute('href')).scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  limparFiltros: () => { state.f = FILTRO_VAZIO(); refresh(); },

  /* Fichas, vendas e pagamentos */
  novaVenda: el => fichaFormModal({ clienteId: +el.dataset.cliente || undefined }),
  editFicha: el => fichaFormModal({ fichaId: +el.dataset.id }),
  clienteNaVenda: () => {
    const draft = fichaDraft();
    clienteModal(null, c => fichaFormModal({ fichaId: draft?.fichaId, draft: draft && { ...draft, ...(c ? { clienteId: c.id, vendedorId: c.vendedorId } : {}) } }));
  },
  salvarFicha: el => {
    const form = $('#fichaForm');
    if (!validate(form, ['clienteId', 'vendedorId', 'codigo', 'valor'])) return toast('Preencha cliente, vendedor, código e valor.', 'error', 'Campos obrigatórios');
    const d = formData(form), id = +el.dataset.id || null;
    const valor = r2(parseMoney(d.valor)), codigo = d.codigo.trim(), data = d.data || hoje();
    const bad = name => $(`[name="${name}"]`, form).classList.add('invalid');
    if (valor <= 0) { bad('valor'); return toast('Informe o valor da cesta.', 'error'); }
    if (codigoExiste(codigo, id)) { bad('codigo'); return toast(`Já existe uma ficha com o código ${codigo}.`, 'error', 'Código repetido'); }
    if (data > hoje()) { bad('data'); return toast('A data da venda não pode ser futura.', 'error'); }
    const vencs = Object.keys(d).filter(k => /^venc\d+$/.test(k)).sort().map(k => d[k]);
    if (vencs.some(v => !v)) return toast('Informe o vencimento de todas as parcelas.', 'error', 'Vencimentos');
    if (vencs.some((v, k) => v < (k ? vencs[k - 1] : data))) return toast('Cada vencimento precisa vir depois da venda e da parcela anterior.', 'error', 'Vencimentos');
    const partes = dividir(valor, vencs.length);
    const parcelas = vencs.map((v, k) => ({ n: k + 1, valor: partes[k], venc: v }));
    const cli = cliente(+d.clienteId);
    if (id) {
      const f = ficha(id);
      if (valor < r2(sum(f.pagamentos.map(p => p.valor))) - EPS) { bad('valor'); return toast('O valor não pode ser menor que o total já pago.', 'error'); }
      Object.assign(f, { codigo, clienteId: cli.id, vendedorId: +d.vendedorId, data, valor, obs: d.obs, parcelas });
      log('venda', `Editou a ficha ${codigo} de ${cli.nome}`);
      closeModal(true); refresh(); fichaModal(id);
      toast(`Ficha ${codigo} atualizada.`, 'success', 'Operação realizada com sucesso!');
    } else {
      const f = { id: nextId(DB.fichas), codigo, clienteId: cli.id, vendedorId: +d.vendedorId, data, hora: data === hoje() ? nowHM() : '', valor, obs: d.obs, por: DB.user.nome, parcelas, pagamentos: [] };
      DB.fichas.push(f);
      log('venda', `Lançou a venda da ficha ${codigo} para ${cli.nome} (${brl(valor)})`);
      closeModal(true); refresh(); vendaSucesso(f);
    }
  },
  verFicha: el => fichaModal(+el.dataset.id),
  receber: el => pagamentoModal(+el.dataset.id, +el.dataset.parcela || undefined),
  confirmarPagamento: el => {
    const f = ficha(+el.dataset.id);
    const dados = { valor: parseMoney($('#pagValor').value), parcela: +$('#pagParc .active').dataset.n, data: $('#pagData').value || hoje(), forma: $('#pagForma').value };
    const res = registrarPagamento(f, dados);
    if (!res.ok) return toast(res.erro, 'error');
    pagamentoFeito(f, { valor: res.pag.valor, parcela: res.pag.parcela, noCaixa: res.noCaixa, data: res.pag.data });
  },
  quitarTudo: el => {
    const f = ficha(+el.dataset.id);
    const res = quitarFicha(f, { data: $('#pagData').value || hoje(), forma: $('#pagForma').value });
    if (!res.ok) return toast(res.erro, 'error');
    pagamentoFeito(f, { valor: res.total, parcela: res.feitos[res.feitos.length - 1].parcela, noCaixa: res.noCaixa, data: res.feitos[0].data });
  },
  estornar: el => estornoModal(+el.dataset.id, +el.dataset.pag),
  confirmEstorno: el => {
    const f = ficha(+el.dataset.id), p = estornarPagamento(f, +el.dataset.pag);
    closeModal(true); refresh(); fichaModal(f.id);
    if (p) toast(`${brl(p.valor)} voltaram a ficar em aberto na ficha ${f.codigo}.`, 'info', 'Pagamento estornado');
  },
  comprovante: el => comprovanteModal(+el.dataset.id),
  printRecibo: () => { document.body.classList.add('print-receipt'); window.print(); document.body.classList.remove('print-receipt'); },
  cobFilter: el => { state.cobFilter = el.dataset.val; renderCobrancas(); },
  exportVendas: () => {
    const rs = vendasFiltradas();
    downloadCSV(`vendas-${hoje()}.csv`, [FICHA_CSV_HEAD, ...rs.map(fichaCSV)]);
    toast(`${plural(rs.length, 'venda exportada', 'vendas exportadas')} para planilha.`, 'success');
  },
  /* "Ver todas" do Início: todas as vendas, de qualquer status e data */
  verVendas: (el, e) => { e.preventDefault(); Object.assign(state.f, { status: 'todos' }); state.vendasPer = 'tudo'; go('vendas'); },

  /* Início e relatórios */
  homeView: el => { state.home.tabela = el.dataset.val === 'tabela'; renderHome(); },
  relView: el => { state.rel.tabela = el.dataset.val === 'tabela'; renderRel(); },
  exportPDF: () => { toast('Use “Salvar como PDF” na janela de impressão.', 'info', 'Gerando PDF'); setTimeout(() => window.print(), 400); },
  exportExcel: () => {
    const d = relDados();
    downloadCSV(`relatorio-${state.rel.per}-${hoje()}.csv`, [FICHA_CSV_HEAD, ...d.rs.map(fichaCSV), [], ['Vendido', money(d.vendido)], ['Recebido', money(d.recebido)], ['Falta receber', money(d.falta)]]);
    toast('Relatório exportado para planilha.', 'success');
  },

  /* Caixa */
  movCaixa: el => movCaixaModal(el.dataset.val),
  salvarMov: el => {
    const f = $('#movForm'); if (!validate(f, ['valor', 'desc'])) return;
    const d = formData(f), valor = parseMoney(d.valor);
    if (valor <= 0) return toast('Informe um valor maior que zero.', 'error');
    const tipo = el.dataset.val;
    DB.caixa.movs.unshift({ hora: nowHM(), desc: d.desc, tipo, valor, resp: DB.user.nome, forma: d.forma });
    log('caixa', `Registrou ${tipo === 'entrada' ? 'entrada' : 'saída'} de ${brl(valor)} — ${d.desc}`);
    closeModal(); refresh();
    toast(`${tipo === 'entrada' ? 'Entrada' : 'Saída'} de ${brl(valor)} registrada.`, 'success', 'Operação realizada com sucesso!');
  },
  fecharCaixa: () => fecharCaixaModal(),
  confirmFechar: () => {
    const saldo = saldoCaixa();
    Object.assign(DB.caixa, { aberto: false, fechamento: nowHM() });
    log('caixa', `Fechou o caixa — saldo final ${brl(saldo)}`);
    closeModal(); refresh();
    toast(`Saldo final de ${brl(saldo)}.`, 'info', 'Caixa fechado com sucesso!');
  },
  abrirCaixa: () => openModal({
    title: 'Abrir caixa', subtitle: `Operador: ${DB.user.nome}`, size: 'sm',
    body: `<div class="field"><label>Fundo de troco (R$)</label><input class="input" id="fundo" inputmode="decimal" value="200,00"></div><p class="hint" style="margin-top:8px">As movimentações do caixa anterior serão arquivadas.</p>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="confirmAbrir">${icon('register')} Abrir caixa</button>`,
  }),
  confirmAbrir: () => {
    const v = parseMoney($('#fundo').value);
    Object.assign(DB.caixa, { aberto: true, abertura: nowHM(), data: hoje(), operador: DB.user.nome, saldoInicial: v, movs: [] });
    log('caixa', `Abriu o caixa com fundo de troco de ${brl(v)}`);
    closeModal(); refresh();
    toast(`Fundo de troco: ${brl(v)}.`, 'success', 'Caixa aberto!');
  },
  whats: el => toast(el.dataset.cob ? `Lembrete de pagamento enviado para ${el.dataset.val} via WhatsApp.` : `Mensagem enviada para ${el.dataset.val} via WhatsApp.`, 'info', 'WhatsApp'),

  /* Clientes */
  cliStatus: el => { state.cliStatus = el.dataset.val; $$('[data-action="cliStatus"]').forEach(b => { b.classList.toggle('active', b === el); b.setAttribute('aria-selected', b === el); }); renderClientes(); },
  verCliente: el => verClienteModal(+el.dataset.id),
  novoCliente: () => clienteModal(),
  editCliente: el => {
    const id = +el.dataset.id;
    clienteModal(id, el.closest('.modal') ? () => verClienteModal(id) : null); // aberto a partir do detalhe: volta para ele
  },
  salvarCliente: el => {
    const f = $('#cliForm');
    if (!validate(f, ['nome', 'tel', 'cidade', 'vendedorId'])) return toast('Preencha nome, telefone, cidade e vendedor.', 'error', 'Campos obrigatórios');
    const d = formData(f), id = +el.dataset.id;
    if (d.tel.replace(/\D/g, '').length < 10) { $('[name=tel]', f).classList.add('invalid'); return toast('Telefone incompleto.', 'error'); }
    const cep = (d.cep || '').replace(/\D/g, '');
    if (cep && cep.length !== 8) { $('[name=cep]', f).classList.add('invalid'); return toast('O CEP tem 8 números.', 'error', 'CEP incompleto'); }
    const cpf = d.cpf.replace(/\D/g, '');
    const dup = cpf && DB.clientes.find(c => c.id !== id && c.cpf.replace(/\D/g, '') === cpf);
    if (dup) { $('[name=cpf]', f).classList.add('invalid'); return toast(`Este CPF já é de ${dup.nome}. O cliente é cadastrado uma única vez.`, 'error', 'Cliente já cadastrado'); }
    const dados = { nome: d.nome, tel: d.tel, cpf: d.cpf, cep: cep ? maskCEP(cep) : '', cidade: cidadeCanonica(d.cidade), bairro: d.bairro || '—', end: d.end.replace(/[\s,]+$/, '') || '—', vendedorId: +d.vendedorId, obs: d.obs };
    let c;
    if (id) {
      c = cliente(id);
      Object.assign(c, dados, { status: d.ativo ? 'Ativo' : 'Inativo' });
      log('cliente', `Atualizou o cadastro de ${d.nome}`);
      toast(`Cadastro de ${d.nome} atualizado.`, 'success', 'Operação realizada com sucesso!');
    } else {
      c = { id: nextId(DB.clientes), ...dados, status: 'Ativo', desde: hoje() };
      DB.clientes.push(c);
      log('cliente', `Cadastrou o cliente ${d.nome} (${dados.cidade})`);
      toast(`${d.nome} foi adicionado à sua carteira.`, 'success', 'Cliente cadastrado!');
    }
    podarCidades();
    const done = cliDone;
    cliDone = null;
    closeModal(true); refresh();
    done?.(c);
  },

  /* Estoque */
  estLow: () => { state.estLow = !state.estLow; refresh(); },
  movEstoque: el => movEstoqueModal(+el.dataset.id, el.dataset.val),
  confirmMovEst: el => {
    const e = DB.estoque.find(x => x.id === +el.dataset.id);
    const q = parseInt($('#movQtd').value, 10);
    if (!q || q < 1) return toast('Informe uma quantidade válida.', 'error');
    const tipo = el.dataset.val;
    if (tipo === 'saida' && q > e.qtd) return toast(`Só há ${e.qtd} ${e.un} em estoque.`, 'error', 'Quantidade indisponível');
    e.qtd += tipo === 'entrada' ? q : -q;
    log('estoque', `${tipo === 'entrada' ? 'Entrada' : 'Saída'} de ${q} ${e.un} de ${e.item} — ${$('#movMotivo').value}`);
    closeModal(); refresh();
    toast(`${e.item}: ${e.qtd} ${e.un} em estoque.`, 'success', 'Estoque atualizado');
  },
  novoItem: () => itemEstoqueModal(),
  editItem: el => itemEstoqueModal(+el.dataset.id),
  salvarItem: el => {
    const form = $('#estForm');
    if (!validate(form, ['item', 'min'])) return toast('Informe o nome do item e o estoque mínimo.', 'error', 'Campos obrigatórios');
    const d = formData(form), id = +el.dataset.id || null;
    const nome = d.item.trim().replace(/\s+/g, ' '), min = parseInt(d.min, 10), custo = r2(parseMoney(d.custo));
    const bad = n => $(`[name="${n}"]`, form).classList.add('invalid');
    if (!(min >= 1)) { bad('min'); return toast('O estoque mínimo precisa ser de pelo menos 1.', 'error'); }
    if (DB.estoque.some(x => x.id !== id && norm(x.item) === norm(nome))) { bad('item'); return toast(`${nome} já está no estoque.`, 'error', 'Item repetido'); }
    if (id) {
      const e = DB.estoque.find(x => x.id === id);
      Object.assign(e, { item: nome, cat: d.cat, un: d.un, min, custo });
      log('estoque', `Editou o item ${nome}`);
      toast(`${nome} atualizado.`, 'success', 'Item salvo');
    } else {
      const qtd = Math.max(0, parseInt(d.qtd, 10) || 0);
      DB.estoque.push({ id: nextId(DB.estoque), item: nome, cat: d.cat, un: d.un, qtd, min, custo });
      log('estoque', `Cadastrou o item ${nome} (${qtd} ${d.un})`);
      toast(`${nome} entrou no estoque com ${qtd} ${d.un}.`, 'success', 'Item adicionado');
    }
    closeModal(); refresh();
  },
  exportEstoque: () => {
    const low = DB.estoque.filter(e => e.qtd < e.min);
    downloadCSV(`lista-de-compras-${hoje()}.csv`, [['Item', 'Atual', 'Mínimo', 'Comprar', 'Unidade', 'Custo estimado'],
      ...low.map(e => [e.item, e.qtd, e.min, e.min * 2 - e.qtd, e.un, money((e.min * 2 - e.qtd) * e.custo)])]);
    toast(`${plural(low.length, 'item', 'itens')} na lista de compras.`, 'success', 'Lista exportada');
  },

  /* Histórico, equipe e configurações */
  histFilter: el => { state.histFilter = el.dataset.val; refresh(); },
  novoMembro: () => openModal({
    title: 'Novo membro da equipe', subtitle: 'Vendedores são só cadastro; administradores entram no sistema',
    body: `<div class="form-grid" id="memForm">
      <div class="field full"><label>Nome *</label><input class="input" name="nome"></div>
      <div class="field"><label>Função</label><select class="input" name="cargo"><option>Vendedor</option><option>Administrador</option></select></div>
      <div class="field"><label>Telefone</label><input class="input" name="tel" data-mask="phone" inputmode="tel"></div>
      <div class="field full"><label>E-mail <span class="muted">(obrigatório para administrador)</span></label><input class="input" name="email" type="email"></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarMembro">${icon('check')} Salvar</button>`,
  }),
  salvarMembro: () => {
    const f = $('#memForm'); if (!validate(f, ['nome'])) return toast('Informe o nome.', 'error');
    const d = formData(f), admin = d.cargo === 'Administrador';
    if (admin && !/^\S+@\S+\.\S+$/.test(d.email)) { $('[name=email]', f).classList.add('invalid'); return toast('Administradores precisam de um e-mail válido para entrar.', 'error'); }
    DB.equipe.push({ id: nextId(DB.equipe), nome: d.nome, cargo: d.cargo, email: d.email, tel: d.tel, acesso: admin });
    log('sistema', `Cadastrou ${admin ? 'o administrador' : 'o vendedor'} ${d.nome}`);
    closeModal(); refresh();
    toast(admin ? `Convite enviado para ${d.email}.` : `${d.nome} já pode ser vinculado a clientes e vendas.`, 'success', admin ? 'Administrador adicionado' : 'Vendedor cadastrado');
  },
  salvarConfig: () => {
    const form = $('#cfgForm'), d = formData(form);
    const valor = r2(parseMoney(d.valorCesta)), n = +d.parcelas;
    if (valor <= 0) { $('[name=valorCesta]', form).classList.add('invalid'); return toast('Informe o valor da cesta.', 'error'); }
    const prazos = [0, 1, 2].map(k => parseInt(d[`prazo${k}`], 10) || prazoDe(k));
    if (prazos.slice(0, n).some((p, k) => p < 1 || (k && p <= prazos[k - 1]))) return toast('Cada parcela precisa vencer depois da anterior.', 'error', 'Prazos');
    const e = DB.empresa, mudouCesta = e.valorCesta !== valor || e.parcelas !== n;
    Object.assign(e, { nome: d.nome, cnpj: d.cnpj, telefone: d.telefone, whatsapp: d.whatsapp, endereco: d.endereco, valorCesta: valor, parcelas: n, prazos });
    log('sistema', mudouCesta ? `Alterou o valor da cesta para ${brl(valor)} (${n}× ${brl(dividir(valor, n)[0])})` : 'Atualizou as configurações da empresa');
    toast('As próximas vendas já usam os novos valores.', 'success', 'Configurações salvas');
  },
  trocarSenha: () => openModal({
    title: 'Trocar senha', subtitle: `${DB.user.nome} · ${DB.user.email}`, size: 'sm',
    body: `<div class="stack" id="senhaForm" style="gap:14px">
      <div class="field"><label>Senha atual</label><input class="input" type="password" name="atual" autocomplete="current-password"></div>
      <div class="field"><label>Nova senha</label><input class="input" type="password" name="nova" autocomplete="new-password"></div>
      <div class="field"><label>Repita a nova senha</label><input class="input" type="password" name="rep" autocomplete="new-password"></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarSenha">${icon('check')} Salvar</button>`,
  }),
  salvarSenha: () => {
    const f = $('#senhaForm'); if (!validate(f, ['atual', 'nova', 'rep'])) return toast('Preencha os três campos.', 'error');
    const d = formData(f);
    if (d.nova.length < 6) { $('[name=nova]', f).classList.add('invalid'); return toast('A nova senha precisa ter pelo menos 6 caracteres.', 'error'); }
    if (d.nova !== d.rep) { $('[name=rep]', f).classList.add('invalid'); return toast('As senhas não conferem.', 'error'); }
    closeModal();
    log('sistema', 'Trocou a própria senha');
    toast('Use a nova senha no próximo acesso.', 'success', 'Senha alterada');
  },
  resetDemo: () => location.reload(),
};

function closeSidebar() { $('#app').classList.remove('sb-open'); }
function closeDropdowns() { $$('.dropdown.open').forEach(d => d.classList.remove('open')); }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!e.target.closest('.dropdown')) closeDropdowns();
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) fn(el, e);
});
/* Linhas clicáveis também abrem pelo teclado (Enter ou espaço) */
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-action][tabindex]')) { e.preventDefault(); e.target.click(); }
});
window.addEventListener('hashchange', route);

/* No celular as tabelas viram cartões: cada célula recebe o nome da sua coluna (data-label),
   lido do cabeçalho. Um observador rotula qualquer tabela nova (telas, filtros, modais). */
function labelTables() {
  $$('table.tbl').forEach(t => {
    const heads = $$('thead th', t).map(th => th.textContent.trim());
    if (!heads.length) return;
    $$('tbody tr', t).forEach(tr => [...tr.children].forEach((td, i) => {
      if (!td.hasAttribute('data-label')) td.setAttribute('data-label', heads[i] || '');
    }));
  });
}
if (typeof MutationObserver !== 'undefined') {
  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    queueMicrotask(() => { pending = false; labelTables(); enhanceFields(document.body); }); // listas/datas novas ganham o visual do sistema
  }).observe(document.body, { childList: true, subtree: true });
}

renderShell();
route();
