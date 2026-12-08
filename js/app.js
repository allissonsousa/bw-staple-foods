/* =========================================================
   BW Cesta Básica — app (roteamento por hash + telas)
   ========================================================= */

const NAV = [
  { id: 'inicio', label: 'Início', icon: 'home' },
  { id: 'caixa', label: 'Caixa', icon: 'register' },
  { id: 'vendas', label: 'Vendas', icon: 'cart' },
  { id: 'pedidos', label: 'Pedidos', icon: 'clipboard' },
  { id: 'clientes', label: 'Clientes', icon: 'users' },
  { id: 'cobrancas', label: 'Cobranças', icon: 'receipt' },
  { id: 'produtos', label: 'Produtos', icon: 'package' },
  { id: 'estoque', label: 'Estoque', icon: 'warehouse' },
  { id: 'fichario', label: 'Fichário', icon: 'folder' },
  { id: 'relatorios', label: 'Relatórios', icon: 'chart' },
  { id: 'equipe', label: 'Equipe', icon: 'badge' },
  { id: 'configuracoes', label: 'Configurações', icon: 'settings' },
  { id: 'historico', label: 'Histórico', icon: 'history' },
];
/* Barra inferior do celular; o item do meio (BOTTOM_FEATURED) vira um botão de destaque.
   O restante do menu abre pelo ☰ do topo. */
const BOTTOM_NAV = ['inicio', 'caixa', 'clientes', 'vendas', 'pedidos'];
const BOTTOM_FEATURED = 'clientes';

const PAYS = ['Dinheiro', 'PIX', 'Cartão', 'Fiado'];
const PAY_COLOR = { PIX: '#736A5E', Dinheiro: '#3F3A35', 'Cartão': '#C4BDB3', Fiado: '#B98C4F' };
const PAY_ICON = { PIX: 'pix', Dinheiro: 'cash', 'Cartão': 'creditCard', Fiado: 'handshake' };
const PED_COLS = [
  { id: 'novo', label: 'Novos', icon: 'inbox' },
  { id: 'montagem', label: 'Em Montagem', icon: 'package' },
  { id: 'pronto', label: 'Prontos / Em rota', icon: 'truck' },
  { id: 'finalizado', label: 'Finalizados', icon: 'checkCircle' },
];

const state = {
  route: 'inicio',
  cart: [], pay: 'PIX', cat: 'Todas', q: '', cliente: '', entrega: 'Retirada', recebido: '',
  vendasTab: 'pdv', vendasPay: 'Todas', vendasQ: '',
  cliQ: '', cliStatus: 'Todos', cliPage: 1,
  cobFilter: 'todas', prodCat: 'Todas', estQ: '', estLow: false,
  fichaQ: '', fichaBairro: '', relPeriodo: '30d', histFilter: 'todos',
};

/* ---------- Helpers de domínio ---------- */
const prod = id => DB.produtos.find(p => p.id === id);
const CAT_EMOJI = { Cestas: '🧺', Kits: '🎁', Avulsos: '🛒' };
/* Foto do produto. O emoji fica por baixo e aparece se não houver foto ou se ela falhar ao carregar. */
const prodImg = (p, cls = '') => `<span class="pimg ${cls}">${p.emoji || CAT_EMOJI[p.cat] || '🛒'}${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
const itensDesc = itens => itens.map(i => `${i.q}x ${prod(i.p).nome}`).join(' · ');
const cobStatus = c => c.status === 'pago' ? 'pago' : (c.venc < isoDay(0) ? 'vencido' : 'aberto');
const saldoCaixa = () => DB.caixa.saldoInicial + sum(DB.caixa.movs.map(m => m.tipo === 'entrada' ? m.valor : -m.valor));
const nextId = arr => Math.max(...arr.map(x => x.id)) + 1;
const log = (tipo, acao) => DB.historico.unshift({ dia: 0, hora: nowHM(), user: DB.user.nome, tipo, acao });
const firstName = n => String(n).split(' ')[0];

function stats() {
  const v = DB.vendas;
  const total = sum(v.map(x => x.total));
  const cobPagasHoje = DB.cobrancas.filter(c => c.status === 'pago' && c.pagoEm === isoDay(0));
  const abertas = DB.cobrancas.filter(c => c.status !== 'pago');
  return {
    total,
    n: v.length,
    mes: DB.mesBase + total,
    recebido: sum(v.filter(x => x.pag !== 'Fiado').map(x => x.total)) + sum(cobPagasHoje.map(c => c.valor)),
    pend: sum(abertas.map(c => c.valor)),
    nPend: abertas.length,
    nVencidas: abertas.filter(c => cobStatus(c) === 'vencido').length,
    cestas: sum(v.flatMap(x => x.itens).filter(i => prod(i.p).cat !== 'Avulsos').map(i => i.q)),
    ticket: v.length ? total / v.length : 0,
    despesas: sum(DB.caixa.movs.filter(m => m.tipo === 'saida').map(m => m.valor)),
  };
}

/* =========================================================
   SHELL
   ========================================================= */
function renderShell() {
  $('#sbBrand').innerHTML = brandHTML();
  $('#topLogo').innerHTML = logoHTML('compact');
  $('#sbUser').innerHTML = `
    <span class="avatar">${initials(DB.user.nome)}</span>
    <div><strong>${esc(DB.user.nome)}</strong><span>${DB.user.cargo}</span></div>
    <a class="icon-btn" href="index.html" title="Sair" aria-label="Sair">${icon('logout')}</a>`;
  $('#greetName').textContent = `Olá, ${DB.user.nome}!`;
  $('#greetDate').textContent = longDate();
  $('#avatarBtn').textContent = initials(DB.user.nome);
  $('#ddProfile').innerHTML = `<span class="avatar">${initials(DB.user.nome)}</span><div><strong>${esc(DB.user.nome)}</strong><span>${DB.user.email}</span></div>`;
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
  const s = stats();
  const badges = {
    pedidos: DB.pedidos.filter(p => p.status !== 'finalizado').length,
    cobrancas: s.nVencidas,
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
  const id = location.hash.replace(/^#\/?/, '') || 'inicio';
  state.route = VIEWS[id] ? id : 'inicio';
  const view = $('#view');
  view.innerHTML = VIEWS[state.route]();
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
  $('#view').innerHTML = VIEWS[state.route]();
  AFTER[state.route]?.();
  renderChrome();
  window.scrollTo(0, y);
}
const go = r => { if (location.hash === `#/${r}`) route(); else location.hash = `#/${r}`; };

/* ---------- Pequenos componentes ---------- */
function kpi({ dark, icon: ic, label, value, delta, trend = 'up', compact }) {
  const dIcon = trend === 'up' ? icon('arrowUp') : trend === 'down' ? icon('arrowDown') : '';
  return `<div class="kpi ${dark ? 'dark' : ''} ${compact ? 'compact' : ''}">
    <span class="kpi-ico">${icon(ic)}</span>
    <div style="min-width:0">
      <div class="kpi-label">${label}</div>
      <div class="kpi-value">${value}</div>
      ${delta ? `<div class="kpi-delta ${trend === 'neutral' ? 'neutral' : trend === 'down' ? 'down' : ''}">${dIcon}${delta}</div>` : ''}
    </div>
  </div>`;
}
const payTag = p => `<span class="pay"><i style="background:${PAY_COLOR[p]}"></i>${p}</span>`;
const pageHead = (title, sub, actions = '') => `<div class="page-head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;
const emptyState = (ic, title, text) => `<div class="empty">${icon(ic)}<strong>${title}</strong>${text}</div>`;
const chips = (items, active, action, extra = '') => `<div class="chips" role="tablist">${items.map(it => {
  const [val, label, n] = Array.isArray(it) ? it : [it, it];
  return `<button class="chip ${active === val ? 'active' : ''}" data-action="${action}" data-val="${val}" ${extra}>${label}${n !== undefined ? ` <span class="n">${n}</span>` : ''}</button>`;
}).join('')}</div>`;

/* =========================================================
   INÍCIO (dashboard)
   ========================================================= */
VIEWS.inicio = () => {
  const s = stats();
  const ultimas = DB.vendas.slice(0, 5);
  const emAt = DB.pedidos.filter(p => p.status !== 'finalizado').sort((a, b) => b.min - a.min).slice(0, 5);
  const vsOntem = Math.round((s.total / DB.serie6[5] - 1) * 100);
  const trendOntem = vsOntem >= 0 ? 'up' : 'down';
  return `
  <div class="mobile-only mobile-greet" style="justify-content:space-between;align-items:center;margin-bottom:14px;gap:12px">
    <div><h2>Olá, ${esc(DB.user.nome)}!</h2><p>${shortDate()}</p></div>
    <button class="pill-caixa ${DB.caixa.aberto ? '' : 'closed'}" data-action="goto" data-to="caixa"><span class="dot"></span>${DB.caixa.aberto ? 'Caixa Aberto' : 'Caixa Fechado'}</button>
  </div>
  <section class="kpis kpis-4">
    ${kpi({ dark: true, icon: 'dollar', label: 'Vendas Hoje', value: brl(s.total), delta: `${Math.abs(vsOntem)}% vs. ontem`, trend: trendOntem })}
    ${kpi({ icon: 'cart', label: 'Vendas no Mês', value: brl(s.mes), delta: '8% vs. nov' })}
    ${kpi({ dark: true, icon: 'checkCircle', label: 'Recebido Hoje', value: brl(s.recebido), delta: `${Math.round(s.recebido / Math.max(s.total, 1) * 100)}% do vendido`, trend: 'neutral' })}
    ${kpi({ icon: 'clock', label: 'Pendências', value: brl(s.pend), delta: `${s.nPend} cobranças · ${s.nVencidas} vencidas`, trend: s.nVencidas ? 'down' : 'neutral' })}
  </section>
  <button class="mobile-only btn btn-primary btn-lg btn-block" style="margin-bottom:12px" data-action="goto" data-to="vendas">${icon('cart')} Nova Venda</button>
  <section class="kpis kpis-3">
    ${kpi({ icon: 'basket', label: 'Cestas e Kits Vendidos', value: num(s.cestas), delta: '10% vs. ontem' })}
    ${kpi({ icon: 'star', label: 'Ticket Médio', value: brl(s.ticket), delta: '4% vs. semana', })}
    ${kpi({ icon: 'wallet', label: 'Despesas Hoje', value: brl(s.despesas), delta: `${DB.caixa.movs.filter(m => m.tipo === 'saida').length} saídas no caixa`, trend: 'neutral' })}
  </section>
  <section class="grid-main">
    <div class="card">
      <div class="card-head"><h3>Evolução das Vendas <span class="muted">(Últimos 7 dias)</span></h3>
        <span class="badge ${vsOntem >= 0 ? 'success' : 'danger'}">${icon(vsOntem >= 0 ? 'arrowUp' : 'arrowDown')} ${Math.abs(vsOntem)}% vs. ontem</span></div>
      <div class="chart" id="lineChart"></div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Formas de Pagamento</h3><span class="muted sm">Hoje</span></div>
      ${donutHTML()}
    </div>
  </section>
  <section class="grid-main" style="margin-bottom:0">
    <div class="card">
      <div class="card-head"><h3>Últimas Vendas</h3><a class="link" href="#/vendas" data-action="vendasLista">Ver todas ${icon('arrowRight')}</a></div>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>#Venda</th><th>Cliente</th><th class="num">Valor</th><th>Pagamento</th><th class="num">Horário</th></tr></thead>
        <tbody>${ultimas.map(v => `<tr class="clickable" data-action="verVenda" data-id="${v.id}">
          <td class="strong">#${v.id}</td><td>${esc(v.cliente)}</td><td class="num strong">${brl(v.total)}</td><td>${payTag(v.pag)}</td><td class="num muted">${v.hora}</td></tr>`).join('')}
        </tbody></table></div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Pedidos em Atendimento</h3><a class="link" href="#/pedidos">Ver todos ${icon('arrowRight')}</a></div>
      <div class="order-list">${emAt.length ? emAt.map(p => `
        <a class="order-row" href="#/pedidos">
          <span class="o-ico">${icon(p.tipo === 'Entrega' ? 'truck' : 'store')}</span>
          <strong>#${p.id}</strong>
          <span class="o-desc">${esc(p.itens)}<br><span class="muted sm">${esc(p.cliente)}</span></span>
          <span class="o-time ${p.min > 45 ? 'late' : p.min > 20 ? 'ok' : ''}">${pad(Math.floor(p.min / 60))}:${pad(p.min % 60)}</span>
        </a>`).join('') : emptyState('checkCircle', 'Nenhum pedido pendente', 'Tudo entregue por aqui.')}
      </div>
    </div>
  </section>`;
};
AFTER.inicio = () => {
  const labels = [], vals = [...DB.serie6, stats().total];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    labels.push([d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''), `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`]);
  }
  lineChart($('#lineChart'), labels, vals);
};

function niceMax(m) {
  const step = Math.pow(10, Math.floor(Math.log10(m || 1)));
  return Math.ceil(m / (step / 2)) * (step / 2);
}

/* Desenha o gráfico na largura real do cartão (textos sempre em tamanho legível)
   e redesenha quando a largura muda. */
function lineChart(el, labels, values) {
  let lastW = 0;
  const draw = () => {
    const w = Math.round(el.clientWidth) || 640;
    if (Math.abs(w - lastW) < 4) return;
    lastW = w;
    drawLineChart(el, labels, values, w);
  };
  draw();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(draw).observe(el);
}
function drawLineChart(el, labels, values, cw) {
  const W = Math.max(cw, 280), compact = W < 480;
  const H = compact ? 220 : 250, P = { l: compact ? 40 : 52, r: 18, t: 24, b: 44 };
  const max = niceMax(Math.max(...values) * 1.1);
  const n = values.length;
  const x = i => P.l + i * (W - P.l - P.r) / (n - 1);
  const y = v => H - P.b - v / max * (H - P.t - P.b);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(n - 1)},${H - P.b} L${x(0)},${H - P.b} Z`;
  const grid = [0, 1, 2, 3, 4].map(k => {
    const v = max * k / 4;
    return `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" ${k ? 'stroke-dasharray="3 4"' : ''}/>
      <text x="${P.l - 10}" y="${y(v) + 4}" text-anchor="end">${v >= 1000 ? (v / 1000).toLocaleString('pt-BR') + 'k' : v}</text>`;
  }).join('');
  const colW = (W - P.l - P.r) / (n - 1);
  el.innerHTML = `<svg class="svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de vendas dos últimos 7 dias">
    <defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#736A5E" stop-opacity=".22"/><stop offset="1" stop-color="#736A5E" stop-opacity="0"/></linearGradient></defs>
    ${grid}
    <path d="${area}" fill="url(#lg)"/>
    <path class="line" d="${line}"/>
    ${values.map((v, i) => `<circle class="pt" data-i="${i}" cx="${x(i)}" cy="${y(v)}" r="4.5"/>`).join('')}
    ${labels.map((l, i) => `<text x="${x(i)}" y="${H - P.b + 18}" text-anchor="middle" style="text-transform:capitalize">${l[0]}<tspan x="${x(i)}" dy="14">${l[1]}</tspan></text>`).join('')}
    ${values.map((v, i) => `<rect class="hit" data-i="${i}" x="${x(i) - colW / 2}" y="${P.t}" width="${colW}" height="${H - P.t - P.b}"/>`).join('')}
  </svg><div class="chart-tip"></div>`;
  const tip = $('.chart-tip', el);
  const show = i => {
    $$('.pt', el).forEach(p => p.classList.toggle('on', +p.dataset.i === i));
    tip.innerHTML = `${brl(values[i])}<small>${i === n - 1 ? 'Hoje' : labels[i][1]}</small>`;
    // mantém o balão dentro do cartão; --ax desloca a setinha para continuar apontando o ponto
    const boxW = el.clientWidth || W, px = x(i) / W * boxW, half = tip.offsetWidth / 2;
    const left = Math.min(Math.max(px, half + 2), boxW - half - 2);
    tip.style.left = `${left}px`;
    tip.style.setProperty('--ax', `${px - left}px`);
    tip.style.top = `${y(values[i]) / H * 100}%`;
  };
  $$('.hit', el).forEach(r => { r.addEventListener('mouseenter', () => show(+r.dataset.i)); r.addEventListener('click', () => show(+r.dataset.i)); });
  el.onmouseleave = () => show(n - 1); // propriedade (não addEventListener) para não acumular a cada redesenho
  show(n - 1);
}

function donutHTML() {
  const tot = sum(DB.vendas.map(v => v.total)) || 1;
  let acc = 0;
  const parts = PAYS.map(p => {
    const v = sum(DB.vendas.filter(x => x.pag === p).map(x => x.total));
    return { p, v, pct: v / tot * 100 };
  }).filter(x => x.v > 0);
  const segs = parts.map(x => {
    const seg = `<circle cx="21" cy="21" r="15.9155" fill="none" stroke="${PAY_COLOR[x.p]}" stroke-width="6" stroke-dasharray="${Math.max(x.pct - .6, 0)} ${100 - x.pct + .6}" stroke-dashoffset="${-acc}"/>`;
    acc += x.pct;
    return seg;
  }).join('');
  return `<div class="donut-wrap">
    <div class="donut"><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--surface-2)" stroke-width="6"/>${segs}</svg>
      <div class="donut-center"><div><strong>${brl(tot)}</strong><span>${DB.vendas.length} vendas</span></div></div></div>
    <div class="legend">${parts.map(x => `<div class="legend-row"><i style="background:${PAY_COLOR[x.p]}"></i><span>${x.p}</span><b>${Math.round(x.pct)}%</b><small>${brl(x.v)}</small></div>`).join('')}</div>
  </div>`;
}

/* =========================================================
   VENDAS (PDV + lista)
   ========================================================= */
VIEWS.vendas = () => `
  ${pageHead('Vendas', 'Registre novas vendas e acompanhe o movimento do dia', `
    <div class="tabs" role="tablist">
      <button class="tab ${state.vendasTab === 'pdv' ? 'active' : ''}" data-action="vendasTab" data-val="pdv">${icon('cart')} Nova venda</button>
      <button class="tab ${state.vendasTab === 'lista' ? 'active' : ''}" data-action="vendasTab" data-val="lista">${icon('list')} Vendas de hoje <span class="tab-count">${DB.vendas.length}</span></button>
    </div>`)}
  ${state.vendasTab === 'pdv' ? pdvHTML() : vendasListaHTML()}`;

function pdvHTML() {
  const cats = ['Todas', 'Cestas', 'Kits', 'Avulsos'];
  return `<div class="pdv">
    <div class="card pdv-catalog">
      <div class="input-icon">${icon('search')}<input class="input" id="pdvSearch" placeholder="Buscar produto..." value="${esc(state.q)}" aria-label="Buscar produto"></div>
      ${chips(cats.map(c => [c, c]), state.cat, 'pdvCat')}
      <div class="prod-grid" id="prodGrid"></div>
    </div>
    <aside class="card pdv-cart" id="pdvCart" aria-label="Pedido atual"></aside>
  </div>
  <button class="cart-bar" id="cartBar" data-action="scrollCart" hidden></button>`;
}

/* Celular: barra flutuante com o resumo do pedido enquanto o carrinho está fora da tela */
function updateCartBar() {
  const bar = $('#cartBar');
  if (!bar) return;
  const n = sum(state.cart.map(c => c.q));
  const taxa = state.entrega === 'Entrega' && n ? DB.empresa.taxaEntrega : 0;
  bar.hidden = !n || state.cartInView;
  bar.innerHTML = `<span class="cb-count">${n} ${n === 1 ? 'item' : 'itens'}</span><span>Ver pedido</span><span class="cb-total">${brl(cartTotal() + taxa)}</span>${icon('arrowRight')}`;
}
let cartObserver = null;

function renderProdGrid() {
  const q = state.q.toLowerCase();
  const list = DB.produtos.filter(p => p.ativo && (state.cat === 'Todas' || p.cat === state.cat) && (!q || p.nome.toLowerCase().includes(q)));
  $('#prodGrid').innerHTML = list.length ? list.map(p => {
    const inCart = state.cart.find(c => c.id === p.id);
    return `<button class="prod-card ${inCart ? 'in-cart' : ''}" data-action="addCart" data-id="${p.id}" aria-label="Adicionar ${esc(p.nome)}">
      ${prodImg(p, 'prod-thumb')}
      <div class="prod-name">${esc(p.nome)}</div>
      <div class="prod-desc">${esc(p.desc)}</div>
      <div class="prod-price">${brl(p.preco)}</div>
      <span class="prod-plus">${icon('plus')}</span>
      ${inCart ? `<span class="prod-qty">${inCart.q}</span>` : ''}
    </button>`;
  }).join('') : `<div style="grid-column:1/-1">${emptyState('search', 'Nenhum produto encontrado', 'Tente outro termo ou categoria.')}</div>`;
}

function cartTotal() { return sum(state.cart.map(c => prod(c.id).preco * c.q)); }

function renderCart() {
  const items = state.cart.map(c => ({ ...c, p: prod(c.id) }));
  const total = cartTotal();
  const count = sum(items.map(i => i.q));
  const taxa = state.entrega === 'Entrega' && items.length ? DB.empresa.taxaEntrega : 0;
  const final = total + taxa;
  const recebido = parseMoney(state.recebido);
  $('#pdvCart').innerHTML = `
    <div class="card-head"><h3>Seu pedido</h3><span class="muted sm">${count} ${count === 1 ? 'item' : 'itens'}</span></div>
    <div class="field"><label for="pdvCliente">Cliente</label>
      <select class="input" id="pdvCliente"><option value="">Consumidor final</option>
        ${DB.clientes.filter(c => c.status === 'Ativo').map(c => `<option ${state.cliente === c.nome ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}
      </select></div>
    <div class="cart-lines">${items.length ? items.map(i => `
      <div class="cart-line">
        ${prodImg(i.p, 'cl-emoji')}
        <span class="cl-name">${esc(i.p.nome)}</span>
        <span class="cl-price">${brl(i.p.preco * i.q)}</span>
        <div class="cl-ctrl">
          <div class="qty"><button data-action="qtyDec" data-id="${i.id}" aria-label="Diminuir">${icon('minus')}</button><span>${i.q}</span><button data-action="qtyInc" data-id="${i.id}" aria-label="Aumentar">${icon('plus')}</button></div>
          <span class="muted sm">${brl(i.p.preco)} un.</span>
          <button class="btn-icon danger" data-action="rmCart" data-id="${i.id}" aria-label="Remover">${icon('trash')}</button>
        </div>
      </div>`).join('') : `<div class="cart-empty">${icon('basket')}Toque em um produto para adicionar</div>`}
    </div>
    <div class="field"><span class="label">Entrega</span>
      <div class="seg">${['Retirada', 'Entrega'].map(t => `<button class="${state.entrega === t ? 'active' : ''}" data-action="setEntrega" data-val="${t}">${icon(t === 'Entrega' ? 'truck' : 'store')}${t}</button>`).join('')}</div></div>
    <div class="cart-sum">
      <div class="r"><span>Subtotal</span><span>${brl(total)}</span></div>
      ${taxa ? `<div class="r"><span>Taxa de entrega</span><span>${brl(taxa)}</span></div>` : ''}
      <div class="r total"><span>Total</span><span>${brl(final)}</span></div>
    </div>
    <div class="field"><span class="label">Forma de pagamento</span>
      <div class="seg" style="grid-template-columns:repeat(2,1fr);grid-auto-flow:row">${PAYS.map(p => `<button class="${state.pay === p ? 'active' : ''}" data-action="setPay" data-val="${p}">${icon(PAY_ICON[p])}${p === 'Fiado' ? 'Fiado (a prazo)' : p}</button>`).join('')}</div></div>
    ${state.pay === 'Dinheiro' ? `<div class="field"><label for="pdvRecebido">Valor recebido</label>
        <div class="input-icon">${icon('cash')}<input class="input" id="pdvRecebido" inputmode="decimal" placeholder="0,00" value="${esc(state.recebido)}"></div></div>
        <div class="troco ${recebido && recebido < final ? 'neg' : ''}" id="trocoBox" ${recebido ? '' : 'hidden'}><span>${recebido < final ? 'Falta' : 'Troco'}</span><strong>${brl(Math.abs(recebido - final))}</strong></div>` : ''}
    ${state.pay === 'Fiado' ? `<div class="alert ${state.cliente ? '' : 'danger'}">${icon('info')}<span>${state.cliente ? `Será gerada uma cobrança para <b>${esc(state.cliente)}</b> com vencimento em ${DB.empresa.prazoFiado} dias.` : 'Selecione um cliente cadastrado para vender a prazo.'}</span></div>` : ''}
    ${!DB.caixa.aberto ? `<div class="alert danger">${icon('lock')}<span>O caixa está fechado. <a href="#/caixa" class="strong">Abrir caixa</a></span></div>` : ''}
    <button class="btn btn-primary btn-lg btn-block" data-action="finalizar" ${items.length ? '' : 'disabled'}>${icon('cart')} Finalizar Venda</button>`;

  updateCartBar();
  $('#pdvCliente').onchange = e => { state.cliente = e.target.value; renderCart(); };
  const rec = $('#pdvRecebido');
  if (rec) rec.oninput = e => {
    state.recebido = e.target.value;
    const r = parseMoney(state.recebido), box = $('#trocoBox');
    box.hidden = !r;
    box.classList.toggle('neg', r < final);
    box.innerHTML = `<span>${r < final ? 'Falta' : 'Troco'}</span><strong>${brl(Math.abs(r - final))}</strong>`;
  };
}

AFTER.vendas = () => {
  if (state.vendasTab === 'pdv') {
    state.cartInView = false;
    renderProdGrid(); renderCart();
    $('#pdvSearch').addEventListener('input', e => { state.q = e.target.value; renderProdGrid(); });
    cartObserver?.disconnect();
    if (typeof IntersectionObserver !== 'undefined') {
      cartObserver = new IntersectionObserver(([en]) => { state.cartInView = en.isIntersecting; updateCartBar(); }, { threshold: 0.1 });
      cartObserver.observe($('#pdvCart'));
    }
  } else {
    renderVendasTable();
    $('#vendasSearch').addEventListener('input', e => { state.vendasQ = e.target.value; renderVendasTable(); });
  }
};

function finalizarVenda() {
  if (!state.cart.length) return toast('Adicione ao menos um produto ao pedido.', 'error', 'Pedido vazio');
  if (!DB.caixa.aberto) return toast('Abra o caixa antes de registrar vendas.', 'error', 'Caixa fechado');
  if (state.pay === 'Fiado' && !state.cliente) return toast('Vendas a prazo precisam de um cliente cadastrado.', 'error', 'Selecione o cliente');
  const taxa = state.entrega === 'Entrega' ? DB.empresa.taxaEntrega : 0;
  const total = +(cartTotal() + taxa).toFixed(2);
  const rec = parseMoney(state.recebido);
  if (state.pay === 'Dinheiro' && rec && rec < total) return toast(`Faltam ${brl(total - rec)} para completar o pagamento.`, 'error', 'Valor insuficiente');

  const venda = {
    id: nextId(DB.vendas), cliente: state.cliente || 'Consumidor final', itens: state.cart.map(c => ({ p: c.id, q: c.q })),
    pag: state.pay, hora: nowHM(), resp: DB.user.nome, total, taxa, troco: state.pay === 'Dinheiro' && rec ? rec - total : 0,
  };
  DB.vendas.unshift(venda);
  if (venda.pag !== 'Fiado') DB.caixa.movs.unshift({ hora: venda.hora, desc: `Venda #${venda.id}`, tipo: 'entrada', valor: total, resp: DB.user.nome, forma: venda.pag });
  else DB.cobrancas.unshift({ id: nextId(DB.cobrancas), cliente: venda.cliente, desc: `Venda #${venda.id} — ${itensDesc(venda.itens)}`, valor: total, emissao: isoDay(0), venc: isoDay(DB.empresa.prazoFiado), status: 'aberto' });
  DB.pedidos.unshift({ id: nextId(DB.pedidos), cliente: venda.cliente, itens: itensDesc(venda.itens), status: 'novo', tipo: state.entrega, hora: venda.hora, min: 0, bairro: DB.clientes.find(c => c.nome === venda.cliente)?.bairro || '—', obs: '' });
  const cli = DB.clientes.find(c => c.nome === venda.cliente);
  if (cli) { cli.compras++; cli.total += total; cli.ultima = isoDay(0); }
  venda.itens.forEach(i => { prod(i.p).vendidos += i.q; });
  log('venda', `Registrou a venda #${venda.id} para ${venda.cliente} (${brl(total)})`);

  Object.assign(state, { cart: [], cliente: '', recebido: '', entrega: 'Retirada' });
  renderProdGrid(); renderCart(); renderChrome();
  vendaSucesso(venda);
}

function vendaSucesso(v) {
  openModal({
    size: 'sm', bare: true, title: 'Venda realizada',
    body: `<div class="sale-done">
      <div class="success-mark">${icon('check')}</div>
      <h3>Venda realizada com sucesso!</h3>
      <dl>
        <dt>Nº da Venda:</dt><dd>#${v.id}</dd>
        <dt>Valor Total:</dt><dd>${brl(v.total)}</dd>
        <dt>Pagamento:</dt><dd>${v.pag}</dd>
        ${v.troco ? `<dt>Troco:</dt><dd>${brl(v.troco)}</dd>` : ''}
        <dt>Data:</dt><dd>${new Date().toLocaleDateString('pt-BR')} - ${v.hora}</dd>
      </dl></div>`,
    footer: `<button class="btn btn-soft" data-action="recibo" data-id="${v.id}">${icon('printer')} Imprimir Comprovante</button>
             <button class="btn btn-primary" data-close>${icon('plus')} Nova Venda</button>`,
  });
}

function reciboHTML(v) {
  return `<div class="receipt">
    <div class="c"><b>BW CESTA BÁSICA</b><br>CNPJ ${DB.empresa.cnpj}<br>${DB.empresa.telefone}</div><hr>
    <div class="r"><span>Venda #${v.id}</span><span>${new Date().toLocaleDateString('pt-BR')} ${v.hora}</span></div>
    <div>Cliente: ${esc(v.cliente)}</div><div>Atendente: ${esc(v.resp)}</div><hr>
    ${v.itens.map(i => `<div class="r"><span>${i.q}x ${esc(prod(i.p).nome)}</span><span>${brl(prod(i.p).preco * i.q)}</span></div>`).join('')}
    ${v.taxa ? `<div class="r"><span>Taxa de entrega</span><span>${brl(v.taxa)}</span></div>` : ''}<hr>
    <div class="r big"><span>TOTAL</span><span>${brl(v.total)}</span></div>
    <div class="r"><span>Pagamento</span><span>${v.pag}</span></div>
    ${v.troco ? `<div class="r"><span>Troco</span><span>${brl(v.troco)}</span></div>` : ''}<hr>
    <div class="c">Obrigado pela preferência!<br>Documento sem valor fiscal</div>
  </div>`;
}

function vendasListaHTML() {
  const counts = Object.fromEntries(PAYS.map(p => [p, DB.vendas.filter(v => v.pag === p).length]));
  return `<div class="card">
    <div class="toolbar">
      <div class="input-icon grow" style="min-width:220px">${icon('search')}<input class="input" id="vendasSearch" aria-label="Buscar vendas" placeholder="Cliente ou nº da venda" value="${esc(state.vendasQ)}"></div>
      ${chips([['Todas', 'Todas', DB.vendas.length], ...PAYS.map(p => [p, p, counts[p]])], state.vendasPay, 'vendasPay')}
      <button class="btn btn-soft" data-action="exportVendas">${icon('download')} Exportar</button>
    </div>
    <div id="vendasTable"></div>
  </div>`;
}

function renderVendasTable() {
  const q = state.vendasQ.toLowerCase();
  const list = DB.vendas.filter(v => (state.vendasPay === 'Todas' || v.pag === state.vendasPay) && (!q || v.cliente.toLowerCase().includes(q) || String(v.id).includes(q)));
  $('#vendasTable').innerHTML = list.length ? `<div class="table-wrap"><table class="tbl">
    <thead><tr><th>#Venda</th><th>Cliente</th><th>Itens</th><th>Pagamento</th><th class="hide-md">Atendente</th><th class="num">Total</th><th></th></tr></thead>
    <tbody>${list.map(v => `<tr class="clickable" data-action="verVenda" data-id="${v.id}">
      <td><div><strong>#${v.id}</strong><span class="cell-sub">${v.hora}</span></div></td><td>${esc(v.cliente)}</td>
      <td style="white-space:normal;min-width:180px" class="sm">${esc(itensDesc(v.itens))}</td>
      <td>${payTag(v.pag)}</td><td class="hide-md">${esc(v.resp)}</td><td class="num strong">${brl(v.total)}</td>
      <td class="actions"><button class="btn-icon" data-action="recibo" data-id="${v.id}" title="Comprovante" aria-label="Comprovante">${icon('printer')}</button></td></tr>`).join('')}
    </tbody></table></div>
    <div class="tbl-foot"><span class="muted sm">${list.length} vendas</span><strong>Total: ${brl(sum(list.map(v => v.total)))}</strong></div>`
    : emptyState('search', 'Nenhuma venda encontrada', 'Ajuste os filtros de busca.');
}

/* =========================================================
   CAIXA
   ========================================================= */
VIEWS.caixa = () => {
  const c = DB.caixa;
  const ent = sum(c.movs.filter(m => m.tipo === 'entrada').map(m => m.valor));
  const sai = sum(c.movs.filter(m => m.tipo === 'saida').map(m => m.valor));
  const porForma = PAYS.filter(p => p !== 'Fiado').map(p => [p, sum(c.movs.filter(m => m.tipo === 'entrada' && m.forma === p).map(m => m.valor))]);
  const dinheiroGaveta = c.saldoInicial + (porForma.find(x => x[0] === 'Dinheiro')[1]) - sai;
  return `
  ${pageHead('Caixa', 'Controle de entradas, saídas e fechamento do dia', c.aberto ? `
    <button class="btn btn-soft" data-action="movCaixa" data-val="entrada">${icon('arrowDownCircle')} Registrar Entrada</button>
    <button class="btn btn-soft" data-action="movCaixa" data-val="saida">${icon('arrowUpCircle')} Registrar Saída</button>
    <button class="btn btn-primary" data-action="fecharCaixa">${icon('lock')} Fechar Caixa</button>` :
    `<button class="btn btn-primary" data-action="abrirCaixa">${icon('register')} Abrir Caixa</button>`)}
  <section class="kpis kpis-4">
    <div class="kpi kpi-wide"><div class="caixa-status ${c.aberto ? '' : 'closed'}"><span class="big-ico">${icon(c.aberto ? 'register' : 'lock')}</span>
      <div><h3>${c.aberto ? 'Caixa Aberto' : 'Caixa Fechado'}</h3><span class="muted sm">${c.aberto ? `Desde ${fmtShort(c.data)} às ${c.abertura}` : `Fechado às ${c.fechamento}`} · ${esc(c.operador)}</span></div></div></div>
    ${kpi({ dark: true, icon: 'wallet', label: 'Saldo Atual', value: brl(saldoCaixa()), delta: `Fundo de troco ${brl(c.saldoInicial)}`, trend: 'neutral' })}
    ${kpi({ icon: 'arrowDownCircle', label: 'Entradas', value: brl(ent), delta: `${c.movs.filter(m => m.tipo === 'entrada').length} lançamentos`, trend: 'neutral' })}
    ${kpi({ icon: 'arrowUpCircle', label: 'Saídas', value: brl(sai), delta: `${c.movs.filter(m => m.tipo === 'saida').length} lançamentos`, trend: 'neutral' })}
  </section>
  <section class="grid-main" style="margin-bottom:0">
    <div class="card">
      <div class="card-head"><h3>Movimentações Recentes</h3><span class="muted sm">${c.movs.length} registros</span></div>
      ${c.movs.length ? `<div class="table-wrap"><table class="tbl">
        <thead><tr><th>Horário</th><th>Descrição</th><th>Tipo</th><th class="num">Valor</th></tr></thead>
        <tbody>${c.movs.map(m => `<tr>
          <td class="muted">${m.hora}</td>
          <td class="wrap"><div>${esc(m.desc)}<span class="cell-sub">${m.forma ? `${m.forma} · ` : ''}por ${esc(m.resp)}</span></div></td>
          <td><span class="badge ${m.tipo === 'entrada' ? 'success' : 'danger'}">${m.tipo === 'entrada' ? 'Entrada' : 'Saída'}</span></td>
          <td class="num strong ${m.tipo === 'saida' ? 'text-danger' : ''}">${m.tipo === 'saida' ? '− ' : ''}${brl(m.valor)}</td></tr>`).join('')}
        </tbody></table></div>` : emptyState('register', 'Sem movimentações', 'As vendas e lançamentos aparecerão aqui.')}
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
        <div class="kpi-value">${brl(dinheiroGaveta)}</div>
        <p class="hint">Fundo de troco + vendas em dinheiro − saídas. Use este valor para conferir no fechamento.</p>
      </div>
    </div>
  </section>`;
};

function movCaixaModal(tipo) {
  const ent = tipo === 'entrada';
  openModal({
    title: ent ? 'Registrar entrada' : 'Registrar saída', subtitle: ent ? 'Suprimento, recebimentos avulsos…' : 'Sangria, despesas, pagamentos a fornecedores…', size: 'sm',
    body: `<div class="stack" id="movForm" style="gap:14px">
      <div class="field"><label>Valor (R$)</label><input class="input" name="valor" inputmode="decimal" placeholder="0,00"></div>
      <div class="field"><label>Descrição</label><input class="input" name="desc" placeholder="${ent ? 'Ex.: Reforço de troco' : 'Ex.: Compra de sacolas'}"></div>
      <div class="field"><label>Forma</label><select class="input" name="forma"><option>Dinheiro</option><option>PIX</option><option>Cartão</option></select></div>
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
      <div class="field" style="margin-top:14px"><label>Valor conferido (R$)</label><input class="input" id="valorContado" inputmode="decimal" placeholder="${brl(saldo).replace('R$', '').trim()}"></div>
      <div class="diff" id="diffBox" style="margin-top:10px"><span>Diferença</span><span>—</span></div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="confirmFechar">${icon('lock')} Confirmar fechamento</button>`,
    onOpen: bd => {
      $('#valorContado', bd).addEventListener('input', e => {
        const d = parseMoney(e.target.value) - saldo;
        $('#diffBox', bd).innerHTML = `<span>Diferença</span><span class="${Math.abs(d) < .01 ? 'text-success' : 'text-danger'}">${d > 0 ? '+' : ''}${brl(d)}</span>`;
      });
    },
  });
}

/* =========================================================
   PEDIDOS (kanban)
   ========================================================= */
VIEWS.pedidos = () => `
  ${pageHead('Pedidos', 'Arraste os cartões entre as colunas ou use “Avançar” para mudar o status', `
    <button class="btn btn-primary" data-action="goto" data-to="vendas">${icon('plus')} Novo pedido</button>`)}
  <div class="kanban">${PED_COLS.map(col => {
    const list = DB.pedidos.filter(p => p.status === col.id);
    return `<div class="kcol" data-col="${col.id}">
      <div class="kcol-head">${icon(col.icon)} ${col.label}<span class="badge">${list.length}</span></div>
      ${list.length ? list.map(pedidoCard).join('') : `<div class="kcol-empty">Solte um pedido aqui</div>`}
    </div>`;
  }).join('')}</div>`;

function pedidoCard(p) {
  const last = p.status === 'finalizado';
  return `<div class="kcard" draggable="true" data-id="${p.id}" data-action="verPedido" tabindex="0">
    <div class="kc-top"><strong>#${p.id}</strong><span class="badge ${p.tipo === 'Entrega' ? 'info' : ''}">${icon(p.tipo === 'Entrega' ? 'truck' : 'store')}${p.tipo}</span></div>
    <div class="kc-client">${esc(p.cliente)}</div>
    <div class="kc-items">${esc(p.itens)}</div>
    <div class="kc-foot">
      <span class="kc-time ${!last && p.min > 45 ? 'late' : ''}">${icon('clock')}${p.hora}${!last && p.min ? ` · ${p.min} min` : ''}</span>
      ${last ? `<span class="badge success">${icon('check')}Concluído</span>` : `<button class="btn btn-sm btn-soft" data-action="pedNext" data-id="${p.id}">Avançar ${icon('arrowRight')}</button>`}
    </div>
  </div>`;
}

AFTER.pedidos = () => {
  $$('.kcard').forEach(card => {
    card.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', card.dataset.id); card.classList.add('dragging'); });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
  });
  $$('.kcol').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
    col.addEventListener('dragleave', e => { if (!col.contains(e.relatedTarget)) col.classList.remove('drag-over'); });
    col.addEventListener('drop', e => {
      e.preventDefault(); col.classList.remove('drag-over');
      setPedidoStatus(+e.dataTransfer.getData('text/plain'), col.dataset.col);
    });
  });
};

function setPedidoStatus(id, status) {
  const p = DB.pedidos.find(x => x.id === id);
  if (!p || p.status === status) return;
  p.status = status;
  const label = PED_COLS.find(c => c.id === status).label;
  log('pedido', `Moveu o pedido #${id} para ${label}`);
  toast(`Pedido #${id} movido para ${label}.`, 'success');
  refresh();
}

function pedidoModal(id) {
  const p = DB.pedidos.find(x => x.id === id);
  const idx = PED_COLS.findIndex(c => c.id === p.status);
  const cli = DB.clientes.find(c => c.nome === p.cliente);
  openModal({
    title: `Pedido #${p.id}`, subtitle: `Recebido às ${p.hora} · ${p.tipo}`,
    body: `<span class="label">Status</span>
      <div class="status-steps" style="margin:8px 0 18px">${PED_COLS.map((c, i) => `<button class="${i === idx ? 'active' : i < idx ? 'done' : ''}" data-action="pedStatus" data-id="${p.id}" data-val="${c.id}">${icon(c.icon)}${c.label}</button>`).join('')}</div>
      <dl class="info-grid">
        <div><dt>Cliente</dt><dd>${esc(p.cliente)}</dd></div>
        <div><dt>Telefone</dt><dd>${cli ? cli.tel : '—'}</dd></div>
        <div class="full"><dt>Itens</dt><dd>${esc(p.itens)}</dd></div>
        <div class="full"><dt>${p.tipo === 'Entrega' ? 'Endereço de entrega' : 'Retirada'}</dt><dd>${p.tipo === 'Entrega' ? (cli ? `${esc(cli.end)} — ${esc(cli.bairro)}` : esc(p.bairro)) : 'Retirada na loja'}</dd></div>
        ${p.obs ? `<div class="full"><dt>Observações</dt><dd>${esc(p.obs)}</dd></div>` : ''}
      </dl>`,
    footer: `<button class="btn btn-ghost" data-close>Fechar</button>
      ${cli ? `<button class="btn btn-soft" data-action="whats" data-val="${esc(p.cliente)}">${icon('message')} Avisar cliente</button>` : ''}
      ${p.status !== 'finalizado' ? `<button class="btn btn-primary" data-action="pedNext" data-id="${p.id}">Avançar status ${icon('arrowRight')}</button>` : ''}`,
  });
}

/* =========================================================
   CLIENTES
   ========================================================= */
const CLI_PER_PAGE = 8;
VIEWS.clientes = () => {
  const ativos = DB.clientes.filter(c => c.status === 'Ativo').length;
  return `
  ${pageHead('Clientes', `${DB.clientes.length} clientes cadastrados · ${ativos} ativos`, `
    <button class="btn btn-primary" data-action="novoCliente">${icon('userPlus')} Novo Cliente</button>`)}
  <div class="card">
    <div class="toolbar">
      <div class="input-icon grow" style="min-width:220px">${icon('search')}<input class="input" id="cliSearch" aria-label="Buscar clientes" placeholder="Nome, telefone ou bairro" value="${esc(state.cliQ)}"></div>
      ${chips(['Todos', 'Ativo', 'Inativo'].map(s => [s, s === 'Todos' ? 'Todos' : s + 's']), state.cliStatus, 'cliStatus')}
    </div>
    <div id="cliTable"></div>
  </div>`;
};
AFTER.clientes = () => {
  renderCliTable();
  $('#cliSearch').addEventListener('input', e => { state.cliQ = e.target.value; state.cliPage = 1; renderCliTable(); });
};
function renderCliTable() {
  const q = state.cliQ.toLowerCase();
  const list = DB.clientes.filter(c => (state.cliStatus === 'Todos' || c.status === state.cliStatus) &&
    (!q || [c.nome, c.tel, c.bairro].some(f => f.toLowerCase().includes(q))));
  const pages = Math.max(1, Math.ceil(list.length / CLI_PER_PAGE));
  state.cliPage = Math.min(state.cliPage, pages);
  const page = list.slice((state.cliPage - 1) * CLI_PER_PAGE, state.cliPage * CLI_PER_PAGE);
  $('#cliTable').innerHTML = list.length ? `<div class="table-wrap"><table class="tbl">
    <thead><tr><th>Nome</th><th>Telefone</th><th class="hide-md">Bairro</th><th class="num">Compras</th><th class="num">Total</th><th class="hide-md">Plano</th><th>Status</th><th></th></tr></thead>
    <tbody>${page.map(c => `<tr class="clickable" data-action="verCliente" data-id="${c.id}">
      <td><div class="cell-user"><span class="avatar sm soft">${initials(c.nome)}</span><div><strong>${esc(c.nome)}</strong><span>${c.cpf}</span></div></div></td>
      <td>${c.tel}</td><td class="hide-md">${esc(c.bairro)}</td><td class="num">${c.compras}</td><td class="num strong">${brl(c.total)}</td>
      <td class="hide-md"><span class="badge ${c.plano === 'Mensal' ? 'dark' : 'outline'}">${c.plano}</span></td>
      <td><span class="badge ${c.status === 'Ativo' ? 'success' : ''}">${c.status}</span></td>
      <td class="actions"><button class="btn-icon" data-action="editCliente" data-id="${c.id}" title="Editar" aria-label="Editar">${icon('edit')}</button></td></tr>`).join('')}
    </tbody></table></div>
    <div class="tbl-foot"><span class="muted sm">Mostrando ${page.length} de ${list.length}</span>
      <div class="pager">
        <button data-action="cliPage" data-val="${state.cliPage - 1}" ${state.cliPage === 1 ? 'disabled' : ''} aria-label="Anterior">${icon('chevronLeft')}</button>
        ${Array.from({ length: pages }, (_, i) => `<button class="${state.cliPage === i + 1 ? 'active' : ''}" data-action="cliPage" data-val="${i + 1}">${i + 1}</button>`).join('')}
        <button data-action="cliPage" data-val="${state.cliPage + 1}" ${state.cliPage === pages ? 'disabled' : ''} aria-label="Próxima">${icon('chevronRight')}</button>
      </div></div>`
    : emptyState('users', 'Nenhum cliente encontrado', 'Tente outro termo de busca ou cadastre um novo cliente.');
}

function clienteForm(c = {}) {
  return `<div class="form-grid" id="cliForm">
    <div class="field full"><label>Nome completo *</label><input class="input" name="nome" value="${esc(c.nome)}" placeholder="Ex.: Maria da Silva"></div>
    <div class="field"><label>Telefone / WhatsApp *</label><input class="input" name="tel" data-mask="phone" value="${esc(c.tel)}" placeholder="(35) 99999-9999"></div>
    <div class="field"><label>CPF / CNPJ</label><input class="input" name="cpf" value="${esc(c.cpf)}" placeholder="000.000.000-00"></div>
    <div class="field full"><label>Endereço</label><input class="input" name="end" value="${esc(c.end)}" placeholder="Rua, número"></div>
    <div class="field"><label>Bairro</label><input class="input" name="bairro" value="${esc(c.bairro)}" placeholder="Centro"></div>
    <div class="field"><label>Plano</label><select class="input" name="plano">${['Avulso', 'Mensal'].map(p => `<option ${c.plano === p ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
    <div class="field full"><label>Observações</label><textarea class="input" name="obs" placeholder="Preferências de entrega, referências…">${esc(c.obs)}</textarea></div>
    ${c.id ? `<label class="switch full"><input type="checkbox" name="ativo" ${c.status === 'Ativo' ? 'checked' : ''}><span class="track"></span> Cliente ativo</label>` : ''}
  </div>`;
}
function clienteModal(id) {
  const c = id ? DB.clientes.find(x => x.id === id) : null;
  openModal({
    title: c ? 'Editar cliente' : 'Novo cliente', size: '',
    body: clienteForm(c || {}),
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarCliente" data-id="${c?.id || ''}">${icon('check')} Salvar cliente</button>`,
  });
}
function verClienteModal(id) {
  const c = DB.clientes.find(x => x.id === id);
  const compras = DB.vendas.filter(v => v.cliente === c.nome);
  const cobs = DB.cobrancas.filter(x => x.cliente === c.nome && x.status !== 'pago');
  openModal({
    title: c.nome, subtitle: `Cliente desde ${fmtDate(c.desde)} · Plano ${c.plano}`, size: 'lg',
    body: `<section class="kpis kpis-3" style="margin-bottom:6px">
        ${kpi({ compact: true, icon: 'cart', label: 'Compras', value: c.compras })}
        ${kpi({ compact: true, icon: 'dollar', label: 'Total gasto', value: brl(c.total) })}
        ${kpi({ compact: true, icon: 'clock', label: 'Em aberto', value: brl(sum(cobs.map(x => x.valor))) })}
      </section>
      <div class="section-title">Dados</div>
      <dl class="info-grid">
        <div><dt>Telefone</dt><dd>${c.tel}</dd></div><div><dt>CPF / CNPJ</dt><dd>${c.cpf || '—'}</dd></div>
        <div class="full"><dt>Endereço</dt><dd>${esc(c.end)} — ${esc(c.bairro)}</dd></div>
        ${c.obs ? `<div class="full"><dt>Observações</dt><dd>${esc(c.obs)}</dd></div>` : ''}
      </dl>
      <div class="section-title">Compras de hoje</div>
      ${compras.length ? `<div class="table-wrap"><table class="tbl"><tbody>${compras.map(v => `<tr><td class="strong">#${v.id}</td><td>${v.hora}</td><td class="sm" style="white-space:normal">${esc(itensDesc(v.itens))}</td><td>${payTag(v.pag)}</td><td class="num strong">${brl(v.total)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted sm">Nenhuma compra hoje.</p>'}
      ${cobs.length ? `<div class="section-title">Cobranças em aberto</div><div class="table-wrap"><table class="tbl"><tbody>${cobs.map(x => `<tr><td>${esc(x.desc)}</td><td>Vence ${fmtDate(x.venc)}</td><td>${cobBadge(x)}</td><td class="num strong">${brl(x.valor)}</td></tr>`).join('')}</tbody></table></div>` : ''}`,
    footer: `<button class="btn btn-ghost" data-action="editCliente" data-id="${c.id}">${icon('edit')} Editar</button>
      <button class="btn btn-soft" data-action="whats" data-val="${esc(c.nome)}">${icon('message')} WhatsApp</button>
      <button class="btn btn-primary" data-action="vendaPara" data-val="${esc(c.nome)}">${icon('cart')} Nova venda</button>`,
  });
}

/* =========================================================
   COBRANÇAS
   ========================================================= */
const cobBadge = c => {
  const s = cobStatus(c);
  return `<span class="badge ${s === 'pago' ? 'success' : s === 'vencido' ? 'danger' : 'warn'}">${s === 'pago' ? 'Pago' : s === 'vencido' ? 'Vencido' : 'Em aberto'}</span>`;
};
VIEWS.cobrancas = () => {
  const by = s => DB.cobrancas.filter(c => cobStatus(c) === s);
  const list = DB.cobrancas.filter(c => state.cobFilter === 'todas' || cobStatus(c) === state.cobFilter)
    .sort((a, b) => (cobStatus(a) === 'pago') - (cobStatus(b) === 'pago') || a.venc.localeCompare(b.venc));
  return `
  ${pageHead('Cobranças', 'Vendas a prazo (fiado) e recebimentos pendentes', `<button class="btn btn-primary" data-action="novaCobranca">${icon('plus')} Nova cobrança</button>`)}
  <section class="kpis kpis-3">
    ${kpi({ icon: 'clock', label: 'A receber', value: brl(sum(by('aberto').map(c => c.valor))), delta: `${by('aberto').length} cobranças no prazo`, trend: 'neutral' })}
    ${kpi({ dark: true, icon: 'alert', label: 'Vencidas', value: brl(sum(by('vencido').map(c => c.valor))), delta: `${by('vencido').length} clientes em atraso`, trend: 'neutral' })}
    ${kpi({ icon: 'checkCircle', label: 'Recebido (30 dias)', value: brl(sum(by('pago').map(c => c.valor))), delta: `${by('pago').length} quitadas` })}
  </section>
  <div class="card">
    <div class="toolbar">${chips([['todas', 'Todas', DB.cobrancas.length], ['aberto', 'Em aberto', by('aberto').length], ['vencido', 'Vencidas', by('vencido').length], ['pago', 'Pagas', by('pago').length]], state.cobFilter, 'cobFilter')}</div>
    ${list.length ? `<div class="table-wrap"><table class="tbl">
      <thead><tr><th>Cliente / descrição</th><th class="hide-md">Emissão</th><th>Vencimento</th><th class="num">Valor</th><th>Status</th><th class="actions">Ações</th></tr></thead>
      <tbody>${list.map(c => {
        const s = cobStatus(c);
        const dias = Math.round((new Date(isoDay(0)) - new Date(c.venc)) / 864e5);
        return `<tr>
        <td class="wrap" style="min-width:170px"><div class="cell-user"><span class="avatar sm soft">${initials(c.cliente)}</span><div><strong>${esc(c.cliente)}</strong><span>${esc(c.desc)}</span></div></div></td>
        <td class="muted hide-md">${fmtDate(c.emissao)}</td>
        <td>${fmtDate(c.venc)}${s === 'vencido' ? `<br><span class="text-danger sm">${dias} dia${dias > 1 ? 's' : ''} de atraso</span>` : ''}${s === 'pago' ? `<br><span class="muted sm">Pago em ${fmtDate(c.pagoEm)}</span>` : ''}</td>
        <td class="num strong">${brl(c.valor)}</td><td>${cobBadge(c)}</td>
        <td class="actions">${s === 'pago' ? `<span class="muted sm">—</span>` : `
          <button class="btn btn-sm btn-ghost" data-action="whats" data-val="${esc(c.cliente)}" data-cob="1" aria-label="Cobrar via WhatsApp" title="Cobrar via WhatsApp">${icon('message')}<span class="hide-md">Cobrar</span></button>
          <button class="btn btn-sm btn-primary" data-action="receber" data-id="${c.id}">${icon('check')} Receber</button>`}</td></tr>`;
      }).join('')}</tbody></table></div>` : emptyState('receipt', 'Nada por aqui', 'Nenhuma cobrança neste filtro.')}
  </div>`;
};

function receberModal(id) {
  const c = DB.cobrancas.find(x => x.id === id);
  openModal({
    title: 'Registrar recebimento', subtitle: `${c.cliente} · ${brl(c.valor)}`, size: 'sm',
    body: `<p class="sm" style="margin-bottom:14px">${esc(c.desc)}</p>
      <div class="field"><span class="label">Forma de pagamento</span>
        <div class="seg" id="recForma">${PAYS.filter(p => p !== 'Fiado').map((p, i) => `<button class="${i === 1 ? 'active' : ''}" data-val="${p}" type="button">${icon(PAY_ICON[p])}${p}</button>`).join('')}</div></div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-success" data-action="confirmReceber" data-id="${c.id}">${icon('check')} Confirmar recebimento</button>`,
    onOpen: bd => $$('#recForma button', bd).forEach(b => b.onclick = () => { $$('#recForma button', bd).forEach(x => x.classList.remove('active')); b.classList.add('active'); }),
  });
}

/* =========================================================
   PRODUTOS
   ========================================================= */
VIEWS.produtos = () => {
  const list = DB.produtos.filter(p => state.prodCat === 'Todas' || p.cat === state.prodCat);
  return `
  ${pageHead('Produtos', 'Cestas, kits e itens avulsos vendidos na loja', `<button class="btn btn-primary" data-action="novoProduto">${icon('plus')} Novo produto</button>`)}
  <div class="card">
    <div class="toolbar">${chips(['Todas', 'Cestas', 'Kits', 'Avulsos'].map(c => [c, c, c === 'Todas' ? DB.produtos.length : DB.produtos.filter(p => p.cat === c).length]), state.prodCat, 'prodCat')}</div>
    <div class="table-wrap"><table class="tbl">
      <thead><tr><th>Produto</th><th class="hide-md">Categoria</th><th class="num hide-md">Custo</th><th class="num">Preço</th><th class="num">Margem</th><th class="num hide-md">Vendidos</th><th>Ativo</th><th></th></tr></thead>
      <tbody>${list.map(p => {
        const m = (p.preco - p.custo) / p.preco * 100;
        return `<tr>
        <td><div class="cell-user">${prodImg(p, 'thumb-md')}<div><strong>${esc(p.nome)}</strong><span>${esc(p.desc)}${p.itens ? ` · ${p.itens.length} itens` : ''}</span></div></div></td>
        <td class="hide-md"><span class="badge outline">${p.cat}</span></td>
        <td class="num muted hide-md">${brl(p.custo)}</td><td class="num strong">${brl(p.preco)}</td>
        <td class="num"><span class="${m < 22 ? 'text-warn' : 'text-success'} strong">${m.toFixed(0)}%</span></td>
        <td class="num hide-md">${num(p.vendidos)}</td>
        <td><label class="switch" title="Disponível no PDV"><input type="checkbox" data-action="toggleProd" data-id="${p.id}" ${p.ativo ? 'checked' : ''}><span class="track"></span></label></td>
        <td class="actions"><button class="btn-icon" data-action="editProduto" data-id="${p.id}" aria-label="Editar">${icon('edit')}</button></td></tr>`;
      }).join('')}</tbody></table></div>
  </div>`;
};
function produtoModal(id) {
  const p = id ? prod(id) : { cat: 'Cestas', itens: [] };
  openModal({
    title: id ? 'Editar produto' : 'Novo produto',
    body: `<div class="form-grid" id="prodForm">
      <div class="field full"><span class="label">Imagem do produto</span>
        <div class="img-upload" id="imgUpload">
          <div class="img-preview" id="imgPreview">${prodImg(p)}</div>
          <div class="img-upload-body">
            <strong>Arraste uma foto aqui</strong>
            <span class="hint">ou escolha um arquivo do computador. JPG, PNG ou WebP, até 5 MB.</span>
            <div class="img-upload-actions">
              <button type="button" class="btn btn-sm btn-soft" id="prodImgPick">${icon('upload')} Escolher imagem</button>
              <button type="button" class="btn btn-sm btn-ghost" id="prodImgRemove" ${p.img ? '' : 'hidden'}>${icon('trash')} Remover</button>
            </div>
          </div>
          <input type="file" id="prodImgFile" accept="image/jpeg,image/png,image/webp" hidden>
          <input type="hidden" name="img" value="${esc(p.img)}">
        </div>
      </div>
      <div class="field full"><label>Nome *</label><input class="input" name="nome" value="${esc(p.nome)}" placeholder="Ex.: Cesta Básica M"></div>
      <div class="field"><label>Categoria</label><select class="input" name="cat">${['Cestas', 'Kits', 'Avulsos'].map(c => `<option ${p.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="field"><label>Preço de venda (R$) *</label><input class="input" name="preco" inputmode="decimal" value="${p.preco ? p.preco.toFixed(2).replace('.', ',') : ''}" placeholder="0,00"></div>
      <div class="field"><label>Custo (R$)</label><input class="input" name="custo" inputmode="decimal" value="${p.custo ? p.custo.toFixed(2).replace('.', ',') : ''}" placeholder="0,00"></div>
      <div class="field"><label>Descrição curta</label><input class="input" name="desc" value="${esc(p.desc)}" placeholder="Ex.: 18 itens · 3 a 4 pessoas"></div>
      <div class="field full"><label>Composição (um item por linha)</label><textarea class="input" name="itens" rows="5">${esc((p.itens || []).join('\n'))}</textarea></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarProduto" data-id="${id || ''}">${icon('check')} Salvar</button>`,
    onOpen: bd => bindImageUpload(bd, p),
  });
}

/* Upload da foto do produto: clique, arrastar e soltar, pré-visualização e remoção */
function bindImageUpload(bd, p) {
  const box = $('#imgUpload', bd), file = $('#prodImgFile', bd), hidden = $('[name=img]', bd);
  const preview = $('#imgPreview', bd), remove = $('#prodImgRemove', bd), cat = $('[name=cat]', bd);
  const show = src => {
    hidden.value = src || '';
    preview.innerHTML = prodImg({ emoji: p.emoji, cat: cat.value, img: src });
    remove.hidden = !src;
  };
  const load = f => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('Use uma imagem JPG, PNG ou WebP.', 'error', 'Formato não suportado');
    if (f.size > 5 * 1024 * 1024) return toast('A imagem deve ter no máximo 5 MB.', 'error', 'Arquivo muito grande');
    resizeImage(f, 800).then(show).catch(() => toast('Não foi possível ler esta imagem.', 'error'));
  };
  $('#prodImgPick', bd).onclick = () => file.click();
  file.onchange = () => { load(file.files[0]); file.value = ''; };
  remove.onclick = () => show('');
  cat.onchange = () => { if (!hidden.value) show(''); };
  ['dragenter', 'dragover'].forEach(ev => box.addEventListener(ev, e => { e.preventDefault(); box.classList.add('drag'); }));
  box.addEventListener('dragleave', e => { if (!box.contains(e.relatedTarget)) box.classList.remove('drag'); });
  box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('drag'); load(e.dataTransfer.files[0]); });
}

/* =========================================================
   ESTOQUE
   ========================================================= */
VIEWS.estoque = () => {
  const low = DB.estoque.filter(e => e.qtd < e.min);
  return `
  ${pageHead('Estoque', 'Insumos usados na montagem das cestas', `<button class="btn btn-soft" data-action="exportEstoque">${icon('download')} Lista de compras</button>`)}
  <section class="kpis kpis-3">
    ${kpi({ icon: 'warehouse', label: 'Itens cadastrados', value: DB.estoque.length, delta: `${num(sum(DB.estoque.map(e => e.qtd)))} unidades`, trend: 'neutral' })}
    ${kpi({ dark: true, icon: 'alert', label: 'Abaixo do mínimo', value: low.length, delta: low.length ? 'Repor com urgência' : 'Tudo certo', trend: 'neutral' })}
    ${kpi({ icon: 'dollar', label: 'Valor em estoque', value: brl(sum(DB.estoque.map(e => e.qtd * e.custo))), delta: 'a preço de custo', trend: 'neutral' })}
  </section>
  <div class="card">
    <div class="toolbar">
      <div class="input-icon grow" style="min-width:220px">${icon('search')}<input class="input" id="estSearch" aria-label="Buscar itens do estoque" placeholder="Buscar item..." value="${esc(state.estQ)}"></div>
      <button class="chip ${state.estLow ? 'active' : ''}" data-action="estLow">${icon('alert')} Só abaixo do mínimo <span class="n">${low.length}</span></button>
    </div>
    <div id="estTable"></div>
  </div>`;
};
AFTER.estoque = () => {
  renderEstTable();
  $('#estSearch').addEventListener('input', e => { state.estQ = e.target.value; renderEstTable(); });
};
function renderEstTable() {
  const q = state.estQ.toLowerCase();
  const list = DB.estoque.filter(e => (!state.estLow || e.qtd < e.min) && (!q || e.item.toLowerCase().includes(q)));
  $('#estTable').innerHTML = list.length ? `<div class="table-wrap"><table class="tbl">
    <thead><tr><th>Item</th><th class="hide-md">Categoria</th><th style="min-width:160px">Quantidade</th><th class="num">Mínimo</th><th class="num hide-md">Custo un.</th><th>Status</th><th class="actions">Movimentar</th></tr></thead>
    <tbody>${list.map(e => {
      const r = e.qtd / e.min, cls = r < .5 ? 'danger' : r < 1 ? 'warn' : 'success';
      return `<tr>
      <td class="strong">${esc(e.item)}</td><td class="hide-md"><span class="badge outline">${e.cat}</span></td>
      <td><div class="row"><div class="progress ${cls}"><span style="width:${Math.min(100, r / 2 * 100)}%"></span></div><span class="strong nowrap" style="min-width:64px">${e.qtd} ${e.un}</span></div></td>
      <td class="num muted">${e.min}</td><td class="num hide-md">${brl(e.custo)}</td>
      <td><span class="badge ${cls}">${r < .5 ? 'Crítico' : r < 1 ? 'Baixo' : 'OK'}</span></td>
      <td class="actions"><button class="btn btn-sm btn-soft" data-action="movEstoque" data-id="${e.id}" data-val="entrada">${icon('plus')} Entrada</button>
        <button class="btn-icon" data-action="movEstoque" data-id="${e.id}" data-val="saida" title="Saída" aria-label="Saída">${icon('minus')}</button></td></tr>`;
    }).join('')}</tbody></table></div>` : emptyState('warehouse', 'Nenhum item encontrado', 'Ajuste a busca ou os filtros.');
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
   FICHÁRIO
   ========================================================= */
VIEWS.fichario = () => {
  const bairros = [...new Set(DB.clientes.map(c => c.bairro))].sort();
  return `
  ${pageHead('Fichário', 'Fichas cadastrais dos clientes com dados de entrega e observações', `<button class="btn btn-primary" data-action="novoCliente">${icon('userPlus')} Nova ficha</button>`)}
  <div class="toolbar">
    <div class="input-icon grow" style="min-width:220px">${icon('search')}<input class="input" id="fichaSearch" aria-label="Buscar fichas" placeholder="Nome, CPF ou endereço" value="${esc(state.fichaQ)}"></div>
    <select class="input" id="fichaBairro" style="width:auto;min-width:180px"><option value="">Todos os bairros</option>${bairros.map(b => `<option ${state.fichaBairro === b ? 'selected' : ''}>${b}</option>`).join('')}</select>
  </div>
  <div class="fichas" id="fichas"></div>`;
};
AFTER.fichario = () => {
  renderFichas();
  $('#fichaSearch').addEventListener('input', e => { state.fichaQ = e.target.value; renderFichas(); });
  $('#fichaBairro').addEventListener('change', e => { state.fichaBairro = e.target.value; renderFichas(); });
};
function renderFichas() {
  const q = state.fichaQ.toLowerCase();
  const list = DB.clientes.filter(c => (!state.fichaBairro || c.bairro === state.fichaBairro) && (!q || [c.nome, c.cpf, c.end].some(f => f.toLowerCase().includes(q))));
  $('#fichas').innerHTML = list.length ? list.map(c => `
    <article class="ficha ${c.plano === 'Mensal' ? 'mensal' : ''}">
      <header><span class="avatar lg ${c.plano === 'Mensal' ? '' : 'soft'}">${initials(c.nome)}</span>
        <div style="min-width:0"><span class="num">FICHA Nº ${String(c.id).padStart(4, '0')}</span><h4>${esc(c.nome)}</h4></div>
        <span class="badge ${c.plano === 'Mensal' ? 'dark' : 'outline'}" style="margin-left:auto">${c.plano}</span></header>
      <dl>
        <dt>CPF/CNPJ</dt><dd>${c.cpf || '—'}</dd>
        <dt>Telefone</dt><dd>${c.tel}</dd>
        <dt>Endereço</dt><dd title="${esc(c.end)}">${esc(c.end)}</dd>
        <dt>Bairro</dt><dd>${esc(c.bairro)}</dd>
        <dt>Cliente desde</dt><dd>${fmtDate(c.desde)}</dd>
        <dt>Compras</dt><dd>${c.compras} · ${brl(c.total)}</dd>
      </dl>
      ${c.obs ? `<p class="ficha-obs">“${esc(c.obs)}”</p>` : ''}
      <footer><button class="btn btn-sm btn-soft" data-action="verCliente" data-id="${c.id}">${icon('file')} Abrir ficha</button>
        <button class="btn btn-sm btn-primary" data-action="vendaPara" data-val="${esc(c.nome)}">${icon('cart')} Vender</button></footer>
    </article>`).join('') : `<div style="grid-column:1/-1" class="card">${emptyState('folder', 'Nenhuma ficha encontrada', 'Ajuste a busca ou o bairro.')}</div>`;
}

/* =========================================================
   RELATÓRIOS
   ========================================================= */
function seeded(seed) { return () => (seed = (seed * 9301 + 49297) % 233280) / 233280; }
function relatorioData() {
  const per = state.relPeriodo;
  const rnd = seeded({ hoje: 3, '7d': 7, '30d': 30, ano: 365 }[per]);
  let labels = [], vals = [];
  if (per === 'hoje') {
    for (let h = 8; h <= 18; h++) { labels.push(`${h}h`); vals.push(h <= new Date().getHours() ? 40 + rnd() * 220 : 0); }
    vals = labels.map((_, i) => i < 3 ? sum(DB.vendas.filter(v => +v.hora.slice(0, 2) === 8 + i).map(v => v.total)) : vals[i]);
  } else if (per === '7d') {
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); labels.push(`${pad(d.getDate())}/${pad(d.getMonth() + 1)}`); }
    vals = [...DB.serie6, stats().total];
  } else if (per === '30d') {
    for (let i = 29; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); labels.push(`${pad(d.getDate())}`); vals.push(d.getDay() === 0 ? 300 + rnd() * 250 : 800 + rnd() * 700); }
    vals[29] = stats().total;
  } else {
    const m = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    labels = m; vals = m.map((_, i) => i === 11 ? stats().mes : 21000 + rnd() * 9000 + i * 400);
  }
  const total = sum(vals);
  return { labels, vals, total, cestas: Math.round(total / 118), ticket: 106.4 + rnd() * 12, lucro: total * .27 };
}
VIEWS.relatorios = () => {
  const d = relatorioData();
  const max = niceMax(Math.max(...d.vals));
  const top = [...DB.produtos].sort((a, b) => b.vendidos - a.vendidos).slice(0, 6);
  const totV = sum(DB.produtos.map(p => p.vendidos));
  const pers = [['hoje', 'Hoje'], ['7d', 'Últimos 7 dias'], ['30d', 'Últimos 30 dias'], ['ano', 'Este ano']];
  return `
  ${pageHead('Relatórios', 'Desempenho de vendas, produtos e formas de pagamento', `
    <button class="btn btn-soft" data-action="exportPDF">${icon('file')} Exportar PDF</button>
    <button class="btn btn-primary" data-action="exportExcel">${icon('sheet')} Exportar Excel</button>`)}
  <div class="card" style="margin-bottom:16px;padding:14px 20px">
    <div class="row wrap" style="gap:16px">
      <div class="row"><span class="label">Período:</span><select class="input input-sm" id="relPeriodo" style="width:auto">${pers.map(([v, l]) => `<option value="${v}" ${state.relPeriodo === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="row"><span class="label">Atendente:</span><select class="input input-sm" style="width:auto"><option>Todos</option>${DB.equipe.map(e => `<option>${esc(firstName(e.nome))}</option>`).join('')}</select></div>
      <div class="row"><span class="label">Categoria:</span><select class="input input-sm" style="width:auto"><option>Todas</option><option>Cestas</option><option>Kits</option><option>Avulsos</option></select></div>
    </div>
  </div>
  <section class="kpis kpis-4">
    ${kpi({ icon: 'dollar', label: 'Faturamento Total', value: brl(d.total), delta: '8,4% vs. período anterior' })}
    ${kpi({ icon: 'basket', label: 'Cestas Vendidas', value: num(d.cestas), delta: '5,1% vs. período anterior' })}
    ${kpi({ icon: 'star', label: 'Ticket Médio', value: brl(d.ticket), delta: '1,2% vs. período anterior', trend: 'down' })}
    ${kpi({ dark: true, icon: 'wallet', label: 'Lucro Bruto Est.', value: brl(d.lucro), delta: 'margem média de 27%', trend: 'neutral' })}
  </section>
  <section class="grid-main">
    <div class="card">
      <div class="card-head"><h3>Vendas por ${state.relPeriodo === 'hoje' ? 'hora' : state.relPeriodo === 'ano' ? 'mês' : 'dia'}</h3><span class="muted sm">${pers.find(p => p[0] === state.relPeriodo)[1]}</span></div>
      <div class="bars-wrap">
        <div class="bars-axis">${[4, 3, 2, 1, 0].map(k => `<span>${max * k / 4 >= 1000 ? (max * k / 4 / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k' : Math.round(max * k / 4)}</span>`).join('')}</div>
        <div class="bars">${d.vals.map((v, i) => `<div class="bar ${i === d.vals.length - 1 ? 'hl' : ''}" style="height:${v / max * 100}%"><span class="tip">${d.labels[i]} · ${brl(v)}</span></div>`).join('')}</div>
        <div class="bars-labels">${d.labels.map((l, i, a) => `<span class="${a.length > 15 && i % 6 ? 'opt' : ''}">${a.length > 15 && i % 3 ? '' : l}</span>`).join('')}</div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Produtos Mais Vendidos</h3></div>
      <div class="rank">${top.map(p => {
        const pct = p.vendidos / totV * 100;
        return `<div class="rank-row">${prodImg(p, 'emoji')}<span class="name">${esc(p.nome)}</span><span class="pct">${pct.toFixed(0)}%</span>
          <div class="progress"><span style="width:${pct / (top[0].vendidos / totV * 100) * 100}%;background:var(--brand)"></span></div></div>`;
      }).join('')}</div>
    </div>
  </section>
  <section class="grid-2">
    <div class="card"><div class="card-head"><h3>Formas de Pagamento</h3><span class="muted sm">Hoje</span></div>${donutHTML()}</div>
    <div class="card"><div class="card-head"><h3>Melhores Clientes</h3></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Cliente</th><th class="num">Compras</th><th class="num">Total</th></tr></thead>
      <tbody>${[...DB.clientes].sort((a, b) => b.total - a.total).slice(0, 5).map(c => `<tr class="clickable" data-action="verCliente" data-id="${c.id}"><td><div class="cell-user"><span class="avatar sm soft">${initials(c.nome)}</span><strong>${esc(c.nome)}</strong></div></td><td class="num">${c.compras}</td><td class="num strong">${brl(c.total)}</td></tr>`).join('')}</tbody></table></div>
    </div>
  </section>`;
};
AFTER.relatorios = () => { $('#relPeriodo').addEventListener('change', e => { state.relPeriodo = e.target.value; refresh(); }); };

function downloadCSV(name, rows) {
  const csv = '﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* =========================================================
   EQUIPE
   ========================================================= */
VIEWS.equipe = () => `
  ${pageHead('Equipe', `${DB.equipe.length} colaboradores · ${DB.equipe.filter(e => e.status === 'on').length} online agora`, `<button class="btn btn-primary" data-action="novoMembro">${icon('userPlus')} Novo membro</button>`)}
  <div class="team">${DB.equipe.map(e => {
    const vendas = DB.vendas.filter(v => firstName(v.resp) === firstName(e.nome));
    const hasSales = /Admin|Caixa/.test(e.cargo);
    return `<div class="card member">
      <span class="status-dot ${e.status}">${{ on: 'Online', away: 'Ausente', off: 'Offline' }[e.status]}</span>
      <span class="avatar xl ${e.id === 1 ? '' : 'soft'}">${initials(e.nome)}</span>
      <h4>${esc(e.nome)}</h4>
      <span class="badge ${e.cargo === 'Administrador' ? 'dark' : 'outline'}">${esc(e.cargo)}</span>
      <span class="contact">${esc(e.email)}<br>${e.tel}</span>
      <div class="m-stats">${hasSales
        ? `<div><strong>${vendas.length}</strong><span>vendas hoje</span></div><div><strong>${brl(sum(vendas.map(v => v.total)))}</strong><span>faturado</span></div>`
        : `<div><strong>${e.tarefas || 0}</strong><span>tarefas hoje</span></div><div><strong>${e.status === 'off' ? '—' : '08:00'}</strong><span>entrada</span></div>`}</div>
    </div>`;
  }).join('')}</div>`;

/* =========================================================
   CONFIGURAÇÕES
   ========================================================= */
VIEWS.configuracoes = () => {
  const e = DB.empresa;
  return `
  ${pageHead('Configurações', 'Dados da empresa, vendas e preferências do sistema', `<button class="btn btn-primary" data-action="salvarConfig">${icon('check')} Salvar alterações</button>`)}
  <div class="settings">
    <nav class="settings-nav">
      <a href="#cfg-empresa" data-action="scrollTo">${icon('building')} Empresa</a>
      <a href="#cfg-vendas" data-action="scrollTo">${icon('cart')} Vendas</a>
      <a href="#cfg-notif" data-action="scrollTo">${icon('bell')} Notificações</a>
      <a href="#cfg-seg" data-action="scrollTo">${icon('shield')} Segurança</a>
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
      <div class="card" id="cfg-vendas"><div class="card-head"><h3>Vendas</h3></div>
        <div class="form-grid" style="margin-bottom:8px">
          <div class="field"><label>Taxa de entrega (R$)</label><input class="input" name="taxaEntrega" inputmode="decimal" value="${e.taxaEntrega.toFixed(2).replace('.', ',')}"></div>
          <div class="field"><label>Prazo padrão do fiado (dias)</label><input class="input" name="prazoFiado" type="number" min="1" value="${e.prazoFiado}"></div>
        </div>
        ${[['Aceitar PIX', 'Exibir QR Code no comprovante', true], ['Aceitar cartão', 'Débito e crédito na maquininha', true], ['Permitir vendas fiado', 'Apenas para clientes cadastrados', true], ['Imprimir comprovante automaticamente', 'Ao finalizar cada venda', false]]
          .map(([t, s, on]) => `<div class="setting-row"><div><strong>${t}</strong><span>${s}</span></div><label class="switch"><input type="checkbox" ${on ? 'checked' : ''}><span class="track"></span></label></div>`).join('')}
      </div>
      <div class="card" id="cfg-notif"><div class="card-head"><h3>Notificações</h3></div>
        ${[['Estoque abaixo do mínimo', 'Alerta quando um insumo precisar de reposição', true], ['Cobranças vencidas', 'Resumo diário às 9h', true], ['Novos pedidos', 'Som e aviso na tela', true], ['Relatório semanal por e-mail', 'Toda segunda-feira', false]]
          .map(([t, s, on]) => `<div class="setting-row"><div><strong>${t}</strong><span>${s}</span></div><label class="switch"><input type="checkbox" ${on ? 'checked' : ''}><span class="track"></span></label></div>`).join('')}
      </div>
      <div class="card" id="cfg-seg"><div class="card-head"><h3>Segurança e dados</h3></div>
        <div class="setting-row"><div><strong>Exigir senha para fechar o caixa</strong><span>Somente administradores</span></div><label class="switch"><input type="checkbox" checked><span class="track"></span></label></div>
        <div class="setting-row"><div><strong>Restaurar dados de demonstração</strong><span>Descarta tudo que foi feito nesta sessão</span></div><button class="btn btn-danger btn-sm" data-action="resetDemo">${icon('refresh')} Restaurar</button></div>
      </div>
    </div>
  </div>`;
};

/* =========================================================
   HISTÓRICO
   ========================================================= */
const HIST_ICON = { venda: 'cart', caixa: 'register', cliente: 'users', estoque: 'warehouse', pedido: 'clipboard', cobranca: 'receipt', sistema: 'settings' };
VIEWS.historico = () => {
  const tipos = [['todos', 'Tudo'], ['venda', 'Vendas'], ['caixa', 'Caixa'], ['pedido', 'Pedidos'], ['cobranca', 'Cobranças'], ['cliente', 'Clientes'], ['estoque', 'Estoque'], ['sistema', 'Sistema']];
  const list = DB.historico.filter(h => state.histFilter === 'todos' || h.tipo === state.histFilter);
  const days = [...new Set(list.map(h => h.dia))].sort((a, b) => b - a);
  return `
  ${pageHead('Histórico', 'Registro de todas as ações feitas no sistema')}
  <div class="card">
    <div class="toolbar">${chips(tipos, state.histFilter, 'histFilter')}</div>
    <div class="timeline">${list.length ? days.map(d => `
      <div class="tl-day">${d === 0 ? 'Hoje' : d === -1 ? 'Ontem' : fmtDate(isoDay(d))}</div>
      ${list.filter(h => h.dia === d).map(h => `<div class="tl-item"><time>${h.hora}</time><span class="tl-ico">${icon(HIST_ICON[h.tipo])}</span>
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
  readAll: () => { DB.notificacoes.forEach(n => n.lida = true); renderChrome(); },
  openNotif: el => { const n = DB.notificacoes[+el.dataset.i]; n.lida = true; closeDropdowns(); go(n.go); },
  scrollTo: (el, e) => { e.preventDefault(); $(el.getAttribute('href')).scrollIntoView({ behavior: 'smooth', block: 'start' }); },

  /* Vendas */
  vendasTab: el => { state.vendasTab = el.dataset.val; refresh(); },
  vendasLista: (el, e) => { e.preventDefault(); state.vendasTab = 'lista'; go('vendas'); },
  vendasPay: el => { state.vendasPay = el.dataset.val; $$('[data-action="vendasPay"]').forEach(b => b.classList.toggle('active', b === el)); renderVendasTable(); },
  pdvCat: el => { state.cat = el.dataset.val; $$('[data-action="pdvCat"]').forEach(b => b.classList.toggle('active', b === el)); renderProdGrid(); },
  addCart: el => {
    const it = state.cart.find(c => c.id === el.dataset.id);
    it ? it.q++ : state.cart.push({ id: el.dataset.id, q: 1 });
    renderProdGrid(); renderCart();
  },
  qtyInc: el => { state.cart.find(c => c.id === el.dataset.id).q++; renderProdGrid(); renderCart(); },
  qtyDec: el => {
    const it = state.cart.find(c => c.id === el.dataset.id);
    if (--it.q <= 0) state.cart = state.cart.filter(c => c !== it);
    renderProdGrid(); renderCart();
  },
  rmCart: el => { state.cart = state.cart.filter(c => c.id !== el.dataset.id); renderProdGrid(); renderCart(); },
  setPay: el => { state.pay = el.dataset.val; renderCart(); },
  setEntrega: el => { state.entrega = el.dataset.val; renderCart(); },
  finalizar: () => finalizarVenda(),
  scrollCart: () => $('#pdvCart').scrollIntoView({ behavior: 'smooth', block: 'start' }),
  vendaPara: el => { closeModal(); state.cliente = el.dataset.val; state.vendasTab = 'pdv'; go('vendas'); toast(`Venda iniciada para ${el.dataset.val}.`, 'info'); },
  verVenda: el => {
    const v = DB.vendas.find(x => x.id === +el.dataset.id);
    openModal({ title: `Venda #${v.id}`, subtitle: `${v.hora} · ${v.pag}`, size: 'sm', body: reciboHTML(v),
      footer: `<button class="btn btn-ghost" data-close>Fechar</button><button class="btn btn-primary" data-action="printRecibo">${icon('printer')} Imprimir</button>` });
  },
  recibo: el => ACTIONS.verVenda(el),
  printRecibo: () => { document.body.classList.add('print-receipt'); window.print(); document.body.classList.remove('print-receipt'); },
  exportVendas: () => {
    downloadCSV(`vendas-${isoDay(0)}.csv`, [['Venda', 'Hora', 'Cliente', 'Itens', 'Pagamento', 'Atendente', 'Total'],
      ...DB.vendas.map(v => [v.id, v.hora, v.cliente, itensDesc(v.itens), v.pag, v.resp, v.total.toFixed(2).replace('.', ',')])]);
    toast('Planilha de vendas exportada.', 'success');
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
    Object.assign(DB.caixa, { aberto: true, abertura: nowHM(), data: isoDay(0), operador: DB.user.nome, saldoInicial: v, movs: [] });
    log('caixa', `Abriu o caixa com fundo de troco de ${brl(v)}`);
    closeModal(); refresh();
    toast(`Fundo de troco: ${brl(v)}.`, 'success', 'Caixa aberto!');
  },

  /* Pedidos */
  verPedido: (el, e) => { if (!e.target.closest('button')) pedidoModal(+el.dataset.id); },
  pedNext: el => {
    const p = DB.pedidos.find(x => x.id === +el.dataset.id);
    const i = PED_COLS.findIndex(c => c.id === p.status);
    closeModal(true);
    setPedidoStatus(p.id, PED_COLS[Math.min(i + 1, 3)].id);
  },
  pedStatus: el => { setPedidoStatus(+el.dataset.id, el.dataset.val); pedidoModal(+el.dataset.id); },
  whats: el => toast(el.dataset.cob ? `Lembrete de pagamento enviado para ${el.dataset.val} via WhatsApp.` : `Mensagem enviada para ${el.dataset.val} via WhatsApp.`, 'info', 'WhatsApp'),

  /* Clientes */
  cliStatus: el => { state.cliStatus = el.dataset.val; state.cliPage = 1; $$('[data-action="cliStatus"]').forEach(b => b.classList.toggle('active', b === el)); renderCliTable(); },
  cliPage: el => { state.cliPage = +el.dataset.val; renderCliTable(); },
  verCliente: (el, e) => { if (!e.target.closest('[data-action="editCliente"]')) verClienteModal(+el.dataset.id); },
  novoCliente: () => clienteModal(),
  editCliente: (el, e) => { e.stopPropagation(); clienteModal(+el.dataset.id); },
  salvarCliente: el => {
    const f = $('#cliForm'); if (!validate(f, ['nome', 'tel'])) return toast('Preencha nome e telefone.', 'error', 'Campos obrigatórios');
    const d = formData(f);
    if (d.tel.replace(/\D/g, '').length < 10) { $('[name=tel]', f).classList.add('invalid'); return toast('Telefone incompleto.', 'error'); }
    const id = +el.dataset.id;
    if (id) {
      const c = DB.clientes.find(x => x.id === id);
      Object.assign(c, { nome: d.nome, tel: d.tel, cpf: d.cpf, end: d.end, bairro: d.bairro || '—', plano: d.plano, obs: d.obs, status: d.ativo ? 'Ativo' : 'Inativo' });
      log('cliente', `Atualizou o cadastro de ${d.nome}`);
      toast(`Cadastro de ${d.nome} atualizado.`, 'success', 'Operação realizada com sucesso!');
    } else {
      DB.clientes.unshift({ id: nextId(DB.clientes), nome: d.nome, tel: d.tel, cpf: d.cpf, end: d.end || '—', bairro: d.bairro || '—', plano: d.plano, obs: d.obs, compras: 0, total: 0, status: 'Ativo', desde: isoDay(0) });
      log('cliente', `Cadastrou o cliente ${d.nome}`);
      toast(`${d.nome} foi adicionado à sua carteira.`, 'success', 'Cliente cadastrado!');
    }
    closeModal(); refresh();
  },

  /* Cobranças */
  cobFilter: el => { state.cobFilter = el.dataset.val; refresh(); },
  receber: el => receberModal(+el.dataset.id),
  confirmReceber: el => {
    const c = DB.cobrancas.find(x => x.id === +el.dataset.id);
    const forma = $('#recForma .active').dataset.val;
    Object.assign(c, { status: 'pago', pagoEm: isoDay(0) });
    if (DB.caixa.aberto) DB.caixa.movs.unshift({ hora: nowHM(), desc: `Recebimento — ${c.cliente}`, tipo: 'entrada', valor: c.valor, resp: DB.user.nome, forma });
    log('cobranca', `Recebeu ${brl(c.valor)} de ${c.cliente} (${forma})`);
    closeModal(); refresh();
    toast(`${brl(c.valor)} de ${c.cliente} via ${forma}.`, 'success', 'Pagamento recebido!');
  },
  novaCobranca: () => openModal({
    title: 'Nova cobrança',
    body: `<div class="form-grid" id="cobForm">
      <div class="field full"><label>Cliente *</label><select class="input" name="cliente"><option value="">Selecione…</option>${DB.clientes.map(c => `<option>${esc(c.nome)}</option>`).join('')}</select></div>
      <div class="field full"><label>Descrição *</label><input class="input" name="desc" placeholder="Ex.: Cesta M entregue em 01/12"></div>
      <div class="field"><label>Valor (R$) *</label><input class="input" name="valor" inputmode="decimal" placeholder="0,00"></div>
      <div class="field"><label>Vencimento</label><input class="input" name="venc" type="date" value="${isoDay(DB.empresa.prazoFiado)}"></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarCobranca">${icon('check')} Criar cobrança</button>`,
  }),
  salvarCobranca: () => {
    const f = $('#cobForm'); if (!validate(f, ['cliente', 'desc', 'valor'])) return toast('Preencha os campos obrigatórios.', 'error');
    const d = formData(f);
    DB.cobrancas.unshift({ id: nextId(DB.cobrancas), cliente: d.cliente, desc: d.desc, valor: parseMoney(d.valor), emissao: isoDay(0), venc: d.venc || isoDay(30), status: 'aberto' });
    log('cobranca', `Gerou cobrança de ${brl(parseMoney(d.valor))} para ${d.cliente}`);
    closeModal(); refresh();
    toast('Cobrança criada.', 'success', 'Operação realizada com sucesso!');
  },

  /* Produtos */
  prodCat: el => { state.prodCat = el.dataset.val; refresh(); },
  toggleProd: el => { const p = prod(el.dataset.id); p.ativo = el.checked; toast(`${p.nome} ${p.ativo ? 'disponível' : 'oculto'} no PDV.`, 'info'); },
  novoProduto: () => produtoModal(),
  editProduto: el => produtoModal(el.dataset.id),
  salvarProduto: el => {
    const f = $('#prodForm'); if (!validate(f, ['nome', 'preco'])) return toast('Preencha nome e preço.', 'error');
    const d = formData(f);
    const data = { nome: d.nome, cat: d.cat, img: d.img || undefined, preco: parseMoney(d.preco), custo: parseMoney(d.custo), desc: d.desc, itens: d.itens ? d.itens.split('\n').map(s => s.trim()).filter(Boolean) : undefined };
    if (el.dataset.id) { Object.assign(prod(el.dataset.id), data); log('sistema', `Editou o produto ${d.nome}`); }
    else { DB.produtos.push({ id: 'p' + (DB.produtos.length + 1) + Date.now() % 1000, ativo: true, vendidos: 0, emoji: CAT_EMOJI[d.cat], ...data }); log('sistema', `Cadastrou o produto ${d.nome}`); }
    closeModal(); refresh();
    toast(`${d.nome} salvo.`, 'success', 'Operação realizada com sucesso!');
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
  exportEstoque: () => {
    const low = DB.estoque.filter(e => e.qtd < e.min);
    downloadCSV(`lista-de-compras-${isoDay(0)}.csv`, [['Item', 'Atual', 'Mínimo', 'Comprar', 'Unidade', 'Custo estimado'],
      ...low.map(e => [e.item, e.qtd, e.min, e.min * 2 - e.qtd, e.un, ((e.min * 2 - e.qtd) * e.custo).toFixed(2).replace('.', ',')])]);
    toast(`${low.length} itens na lista de compras.`, 'success', 'Lista exportada');
  },

  /* Relatórios */
  exportPDF: () => { toast('Use "Salvar como PDF" na janela de impressão.', 'info', 'Gerando PDF'); setTimeout(() => window.print(), 400); },
  exportExcel: () => {
    const d = relatorioData();
    downloadCSV(`relatorio-${state.relPeriodo}-${isoDay(0)}.csv`, [['Período', 'Faturamento'], ...d.labels.map((l, i) => [l, d.vals[i].toFixed(2).replace('.', ',')]), [], ['Produto', 'Vendidos'], ...DB.produtos.map(p => [p.nome, p.vendidos])]);
    toast('Relatório exportado para planilha.', 'success');
  },

  /* Histórico / equipe / config */
  histFilter: el => { state.histFilter = el.dataset.val; refresh(); },
  novoMembro: () => openModal({
    title: 'Novo membro da equipe',
    body: `<div class="form-grid" id="memForm">
      <div class="field full"><label>Nome *</label><input class="input" name="nome"></div>
      <div class="field"><label>E-mail *</label><input class="input" name="email" type="email"></div>
      <div class="field"><label>Telefone</label><input class="input" name="tel" data-mask="phone"></div>
      <div class="field full"><label>Função</label><select class="input" name="cargo"><option>Caixa / Vendas</option><option>Montagem de cestas</option><option>Entregas</option><option>Estoque</option><option>Administrador</option></select></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-action="salvarMembro">${icon('send')} Enviar convite</button>`,
  }),
  salvarMembro: () => {
    const f = $('#memForm'); if (!validate(f, ['nome', 'email'])) return toast('Preencha nome e e-mail.', 'error');
    const d = formData(f);
    DB.equipe.push({ id: nextId(DB.equipe), nome: d.nome, email: d.email, tel: d.tel || '—', cargo: d.cargo, status: 'off', tarefas: 0 });
    log('sistema', `Convidou ${d.nome} para a equipe (${d.cargo})`);
    closeModal(); refresh();
    toast(`Convite enviado para ${d.email}.`, 'success', 'Membro adicionado');
  },
  salvarConfig: () => {
    const d = formData($('#cfgForm'));
    Object.assign(DB.empresa, { nome: d.nome, cnpj: d.cnpj, telefone: d.telefone, whatsapp: d.whatsapp, endereco: d.endereco, taxaEntrega: parseMoney(d.taxaEntrega), prazoFiado: parseInt(d.prazoFiado, 10) || 30 });
    log('sistema', 'Atualizou as configurações da empresa');
    toast('Suas preferências foram salvas.', 'success', 'Operação realizada com sucesso!');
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
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.kcard')) { e.preventDefault(); pedidoModal(+e.target.dataset.id); }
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
    queueMicrotask(() => { pending = false; labelTables(); });
  }).observe(document.body, { childList: true, subtree: true });
}

renderShell();
route();
