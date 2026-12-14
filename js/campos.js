/* =========================================================
   Campos de formulário com o visual do sistema
   - Lista suspensa: substitui a lista do <select> nativo, que o navegador desenha
     sozinho (azul, fonte do sistema) e não aceita estilo.
   - Lista com várias escolhas (cidades, vendedores): nenhuma marcada = todas.
   - Texto com sugestões (cidade do cliente): texto livre, com as opções já usadas numa lista.
   - Calendário: substitui o do <input type="date">. A data continua digitável (dd/mm/aaaa).
   O <select>/<input> original continua na página, escondido: guarda o valor e o name e
   recebe os eventos input/change, então formulários e filtros funcionam como antes.
   Os painéis abrem em posição fixa na tela (não são cortados pela rolagem das janelas)
   e abrem para cima quando não há espaço embaixo.
   ========================================================= */

/* ---------- Painel flutuante (um aberto por vez) ---------- */
let painel = null; // { box, el, anchor, onClose }
function abrirPainel(box, el, anchor, onClose) {
  fecharPainel();
  painel = { box, el, anchor, onClose };
  el.hidden = false;
  box.classList.add('open');
  posicionarPainel();
}
function fecharPainel(exceto) {
  if (!painel || painel.box === exceto) return;
  const p = painel;
  painel = null;
  p.el.hidden = true;
  p.box.classList.remove('open');
  p.onClose?.();
}
/* O campo saiu de vista? (rolou para fora do corpo da janela, para baixo da barra do topo ou para fora da tela) */
function campoEscondido(anchor, r) {
  let topo = 0, base = window.innerHeight;
  const corpo = anchor.closest('.modal-body'), barra = document.querySelector('.topbar');
  if (corpo) { const c = corpo.getBoundingClientRect(); topo = c.top; base = c.bottom; }
  else if (barra && !barra.contains(anchor)) topo = Math.max(0, barra.getBoundingClientRect().bottom);
  return r.bottom < topo + 4 || r.top > base - 4;
}
function posicionarPainel() {
  if (!painel) return;
  const { el, anchor } = painel;
  if (!anchor.isConnected) return fecharPainel();
  const r = anchor.getBoundingClientRect();
  const vw = document.documentElement.clientWidth, vh = window.innerHeight, m = 8, gap = 6;
  if (campoEscondido(anchor, r)) return fecharPainel();
  el.style.maxHeight = '';
  if (!el.classList.contains('dp-pop')) el.style.minWidth = `${Math.min(r.width, vw - 2 * m)}px`; // listas: no mínimo a largura do campo
  const h = el.offsetHeight, w = el.offsetWidth;
  const baixo = vh - r.bottom - gap - m, cima = r.top - gap - m;
  const sobe = h > baixo && cima > baixo;
  const cabe = Math.max(140, sobe ? cima : baixo);
  if (h > cabe) el.style.maxHeight = `${cabe}px`;
  el.style.top = `${sobe ? r.top - gap - Math.min(h, cabe) : r.bottom + gap}px`;
  el.style.left = `${Math.max(m, Math.min(r.left, vw - m - w))}px`;
}
window.addEventListener('resize', () => posicionarPainel());
window.addEventListener('scroll', e => { if (painel && !painel.el.contains(e.target)) posicionarPainel(); }, true);
/* clique fora fecha (composedPath: o alvo pode ter sido redesenhado, como as setas do calendário) */
document.addEventListener('click', e => { if (painel && !e.composedPath().includes(painel.box)) fecharPainel(); });
/* saiu com Tab: fecha */
function fechaAoSair(box) {
  box.addEventListener('focusout', e => { if (painel?.box === box && e.relatedTarget && !box.contains(e.relatedTarget)) fecharPainel(); });
}

let campoSeq = 0;
const campoId = (el, pre) => el.id || `${pre}${++campoSeq}`;
const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/* Rótulo do campo: <label for="id"> ou o rótulo do mesmo .field */
function rotuloDo(el) {
  if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return l; }
  const f = el.closest('.field');
  return (f && [...f.children].find(c => c.matches('label, .label'))) || null;
}
/* Mantém a parte visível em dia quando o código muda o valor do campo escondido (el.value = …) */
function vigiarValor(el, proto, props, fn) {
  props.forEach(p => {
    const d = Object.getOwnPropertyDescriptor(proto, p);
    Object.defineProperty(el, p, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); fn(); } });
  });
}
const avisar = el => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
/* Marca a opção ativa de uma lista (o foco fica no campo, que anuncia a opção) e rola até ela */
function ativarOpcao(panel, ctrl, el, rolar = true) {
  $('.pick-opt.act', panel)?.classList.remove('act');
  if (!el) { ctrl.removeAttribute('aria-activedescendant'); return; }
  el.classList.add('act');
  ctrl.setAttribute('aria-activedescendant', el.id);
  if (!rolar) return;
  const pr = panel.getBoundingClientRect(), er = el.getBoundingClientRect();
  if (er.top < pr.top + 6) panel.scrollTop -= pr.top + 6 - er.top;
  else if (er.bottom > pr.bottom - 6) panel.scrollTop += er.bottom - pr.bottom + 6;
}

/* =========================================================
   LISTA COM VÁRIAS ESCOLHAS
   cfg: { icon, titulo, escolha, todos, varios, fala, opts() → [{ v, l }] }
   O botão resume a escolha; o painel tem uma caixa de seleção por opção.
   Fecha com Esc, Enter, clique fora ou ao sair com Tab; as setas ↑↓ andam pelas opções.
   ========================================================= */
const multiTodos = (cfg, sel) => !sel.length || cfg.opts().every(o => sel.includes(o.v));
const multiNome = (cfg, v) => cfg.opts().find(o => o.v === v)?.l ?? String(v);
const multiTexto = (cfg, sel) => (multiTodos(cfg, sel) ? cfg.todos : sel.length === 1 ? multiNome(cfg, sel[0]) : `${sel.length} ${cfg.varios}`);
function multiFala(cfg, sel) {
  if (multiTodos(cfg, sel)) return cfg.fala;
  const n = sel.map(v => multiNome(cfg, v));
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`;
}
function multiHTML(id, cfg, sel, { cls = '', sm = false } = {}) {
  const todos = multiTodos(cfg, sel);
  return `<div class="ms ${cls} ${todos ? '' : 'on'}" data-ms="${id}">
    <button type="button" class="input ${sm ? 'input-sm' : ''} ms-btn" aria-haspopup="true" aria-expanded="false" aria-controls="${id}Opcoes"
      aria-label="${esc(cfg.titulo)}: ${esc(multiFala(cfg, sel))}" ${sel.length > 1 && !todos ? `title="${esc(sel.map(v => multiNome(cfg, v)).join(', '))}"` : ''}>
      ${icon(cfg.icon)}<span class="ms-txt">${esc(multiTexto(cfg, sel))}</span>${icon('chevronDown')}
    </button>
    <div class="ms-panel" id="${id}Opcoes" role="group" aria-label="${esc(cfg.escolha)}" hidden>
      <label class="ms-opt ms-all"><input type="checkbox" value="" data-i="" ${todos ? 'checked' : ''}><span>${esc(cfg.todos)}</span></label>
      ${cfg.opts().map((o, i) => `<label class="ms-opt"><input type="checkbox" value="${esc(o.v)}" data-i="${i}" ${sel.includes(o.v) ? 'checked' : ''}><span>${esc(o.l)}</span></label>`).join('')}
    </div>
  </div>`;
}
/* get() devolve a escolha atual; set(lista) aplica a nova escolha (o painel continua aberto) */
function bindMulti(box, cfg, get, set) {
  if (!box) return;
  const btn = $('.ms-btn', box), panel = $('.ms-panel', box);
  const caixas = () => $$('input', panel);
  const sync = () => {
    const sel = get(), todos = multiTodos(cfg, sel), opts = cfg.opts();
    caixas().forEach(b => { b.checked = b.dataset.i === '' ? todos : sel.includes(opts[+b.dataset.i]?.v); });
    $('.ms-txt', btn).textContent = multiTexto(cfg, sel);
    btn.setAttribute('aria-label', `${cfg.titulo}: ${multiFala(cfg, sel)}`);
    if (sel.length > 1 && !todos) btn.title = sel.map(v => multiNome(cfg, v)).join(', '); else btn.removeAttribute('title');
    box.classList.toggle('on', !todos);
  };
  const abrir = () => { abrirPainel(box, panel, btn, () => btn.setAttribute('aria-expanded', 'false')); btn.setAttribute('aria-expanded', 'true'); };
  btn.onclick = () => (panel.hidden ? abrir() : fecharPainel());
  panel.onchange = e => {
    const i = e.target.dataset.i, sel = get();
    if (i === '') set([]);
    else { const v = cfg.opts()[+i].v; set(e.target.checked ? [...sel.filter(x => x !== v), v] : sel.filter(x => x !== v)); }
    sync();
  };
  box.onkeydown = e => {
    if ((e.key === 'Escape' || (e.key === 'Enter' && e.target.matches('input'))) && !panel.hidden) {
      e.preventDefault(); e.stopPropagation(); fecharPainel(); btn.focus(); return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = caixas(), down = e.key === 'ArrowDown';
    if (panel.hidden) { abrir(); list[0].focus(); return; }
    const i = list.indexOf(document.activeElement);
    list[i < 0 ? (down ? 0 : list.length - 1) : (i + (down ? 1 : -1) + list.length) % list.length].focus();
  };
  fechaAoSair(box);
}

/* =========================================================
   LISTA SUSPENSA (uma escolha)
   Botão com papel de combobox: o foco fica nele e a opção ativa é anunciada
   (aria-activedescendant). ↑↓ Home End PgUp PgDn andam, Enter/espaço escolhe,
   Esc fecha e digitar letras procura a opção.
   ========================================================= */
function enhanceSelect(sel) {
  if (sel.dataset.pick || sel.multiple) return;
  sel.dataset.pick = '1';
  const id = campoId(sel, 'lista');
  const sm = sel.classList.contains('input-sm');
  const box = document.createElement('div');
  box.className = 'pick';
  // classes de layout do campo (ex.: grow) passam para a caixa, que fica no lugar dele
  [...sel.classList].filter(c => !['input', 'input-sm', 'invalid'].includes(c)).forEach(c => box.classList.add(c));
  sel.before(box);
  box.innerHTML = `<button type="button" class="input ${sm ? 'input-sm' : ''} pick-btn" id="${id}Btn" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}Lista"><span class="pick-txt"></span>${icon('chevronDown')}</button>
    <div class="pick-panel" id="${id}Lista" role="listbox" hidden></div>`;
  box.prepend(sel);
  sel.hidden = true;
  sel.tabIndex = -1;
  const btn = $('.pick-btn', box), panel = $('.pick-panel', box), txt = $('.pick-txt', btn);
  sel._ui = btn;

  // nome acessível: o aria-label do select ou o rótulo do campo (que passa a apontar para o botão)
  const lab = rotuloDo(sel);
  if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
  else if (sel.getAttribute('aria-labelledby')) btn.setAttribute('aria-labelledby', sel.getAttribute('aria-labelledby'));
  else if (lab) {
    lab.id ||= `${id}Rot`;
    btn.setAttribute('aria-labelledby', lab.id);
    if (lab.tagName === 'LABEL') lab.htmlFor = btn.id;
  }
  ['aria-label', 'aria-labelledby'].forEach(a => { if (btn.hasAttribute(a)) panel.setAttribute(a, btn.getAttribute(a)); });

  const sync = () => {
    const o = sel.options[sel.selectedIndex];
    txt.textContent = o ? o.text : '';
    btn.classList.toggle('ph', !o || o.value === '');
    btn.disabled = sel.disabled;
  };
  // valor posto pelo código (ex.: vendedor puxado do cliente): se ficou preenchido, sai a marca de obrigatório
  vigiarValor(sel, HTMLSelectElement.prototype, ['value', 'selectedIndex'], () => { if (sel.value) sel.classList.remove('invalid'); sync(); });
  sync();

  const opcaoHTML = o => `<div class="pick-opt${o.value === '' ? ' ph' : ''}" role="option" id="${id}O${o.index}" data-i="${o.index}" aria-selected="${o.selected}"${o.disabled ? ' aria-disabled="true"' : ''}><span>${esc(o.text)}</span>${icon('check')}</div>`;
  const montar = () => {
    panel.innerHTML = [...sel.children].map(n => (n.tagName === 'OPTGROUP'
      ? `<div class="pick-grp" role="group" aria-label="${esc(n.label)}"><div class="pick-grp-t" aria-hidden="true">${esc(n.label)}</div>${[...n.children].map(opcaoHTML).join('')}</div>`
      : opcaoHTML(n))).join('');
  };
  const opcoes = () => $$('.pick-opt:not([aria-disabled])', panel);
  const ativa = () => $('.pick-opt.act', panel);
  const ativar = (el, rolar) => ativarOpcao(panel, btn, el, rolar);
  const abrir = () => {
    montar();
    abrirPainel(box, panel, btn, () => { btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant'); });
    btn.setAttribute('aria-expanded', 'true');
    ativar($('.pick-opt[aria-selected="true"]:not([aria-disabled])', panel) || opcoes()[0]);
  };
  const escolher = el => {
    const o = sel.options[+el.dataset.i];
    fecharPainel();
    btn.focus();
    if (!o || o.disabled || o.selected) return;
    sel.selectedIndex = o.index;
    sel.classList.remove('invalid');
    avisar(sel);
  };
  // digitar letras procura a próxima opção que começa com elas
  let busca = '', buscaEm = 0;
  const procurar = ch => {
    const agora = Date.now();
    busca = agora - buscaEm > 700 ? ch : busca + ch;
    buscaEm = agora;
    const list = opcoes(), q = semAcento(busca), i = list.indexOf(ativa());
    const desde = busca.length === 1 ? i + 1 : Math.max(i, 0);
    return [...list.slice(desde), ...list.slice(0, desde)].find(o => semAcento(o.textContent).trim().startsWith(q));
  };

  btn.addEventListener('click', () => (panel.hidden ? abrir() : fecharPainel()));
  panel.addEventListener('mousedown', e => e.preventDefault()); // o foco fica no botão
  panel.addEventListener('click', e => { const el = e.target.closest('.pick-opt'); if (el && !el.hasAttribute('aria-disabled')) escolher(el); });
  panel.addEventListener('mousemove', e => { const el = e.target.closest('.pick-opt'); if (el && el !== ativa() && !el.hasAttribute('aria-disabled')) ativar(el, false); });
  btn.addEventListener('keydown', e => {
    const k = e.key, letra = k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (panel.hidden) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Home', 'End'].includes(k)) {
        e.preventDefault(); abrir();
        if (k === 'Home') ativar(opcoes()[0]);
        if (k === 'End') ativar(opcoes().at(-1));
      } else if (letra) { e.preventDefault(); abrir(); const o = procurar(k); if (o) ativar(o); }
      return;
    }
    const list = opcoes(), i = list.indexOf(ativa());
    const ir = n => { e.preventDefault(); ativar(list[Math.max(0, Math.min(list.length - 1, n))]); };
    if (k === 'ArrowDown') ir(i + 1);
    else if (k === 'ArrowUp') { if (e.altKey && ativa()) { e.preventDefault(); escolher(ativa()); } else ir(i - 1); }
    else if (k === 'Home') ir(0);
    else if (k === 'End') ir(list.length - 1);
    else if (k === 'PageDown') ir(i + 8);
    else if (k === 'PageUp') ir(i - 8);
    else if (k === 'Enter' || (k === ' ' && !(busca && Date.now() - buscaEm < 700))) { e.preventDefault(); if (ativa()) escolher(ativa()); }
    else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharPainel(); }
    else if (k === 'Tab') fecharPainel();
    else if (letra) { e.preventDefault(); const o = procurar(k); if (o) ativar(o); }
  });
  fechaAoSair(box);
}

/* =========================================================
   TEXTO COM SUGESTÕES (ex.: cidade do cliente)
   O texto é livre. Ao digitar (ou clicar no campo, ou ↓), mostra as opções que já existem e
   combinam com o texto: primeiro as que começam com ele. ↑↓ andam, Enter escolhe, Esc fecha.
   fonte() → lista de textos.
   ========================================================= */
function enhanceSuggest(inp, fonte) {
  if (!inp || inp.dataset.sug) return;
  inp.dataset.sug = '1';
  const id = campoId(inp, 'sug');
  const box = document.createElement('div');
  box.className = 'sug';
  inp.before(box);
  box.append(inp);
  box.insertAdjacentHTML('beforeend', `<div class="pick-panel" id="${id}Sug" role="listbox" hidden></div>`);
  const panel = box.lastElementChild;
  Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': panel.id }).forEach(([k, v]) => inp.setAttribute(k, v));
  const lab = rotuloDo(inp);
  if (lab) panel.setAttribute('aria-label', `Sugestões: ${lab.textContent.replace(/[\s*]+$/, '').trim()}`);
  const opcoes = () => $$('.pick-opt', panel);
  const ativa = () => $('.pick-opt.act', panel);
  const ativar = (el, rolar) => ativarOpcao(panel, inp, el, rolar);
  const filtrar = () => {
    const q = semAcento(inp.value.trim()), comeca = [], contem = [];
    fonte().forEach(t => { const s = semAcento(t); if (s.startsWith(q)) comeca.push(t); else if (s.includes(q)) contem.push(t); });
    return [...comeca, ...contem];
  };
  const montar = () => {
    const q = semAcento(inp.value.trim()), l = filtrar();
    panel.innerHTML = l.map((t, i) => `<div class="pick-opt" role="option" id="${id}S${i}" data-v="${esc(t)}" aria-selected="${semAcento(t) === q}"><span>${esc(t)}</span>${icon('check')}</div>`).join('');
    return l.length;
  };
  const abrir = () => {
    if (!montar()) { if (painel?.box === box) fecharPainel(); return; } // nada combina: é um texto novo
    if (painel?.box !== box) {
      abrirPainel(box, panel, inp, () => { inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); });
      inp.setAttribute('aria-expanded', 'true');
    } else posicionarPainel();
    ativar(null);
  };
  const escolher = el => {
    fecharPainel();
    inp.focus();
    if (inp.value !== el.dataset.v) {
      inp.value = el.dataset.v;
      inp.classList.remove('invalid');
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }
    inp.setSelectionRange(inp.value.length, inp.value.length);
  };
  inp.addEventListener('input', abrir);
  inp.addEventListener('click', () => { if (panel.hidden) abrir(); });
  inp.addEventListener('keydown', e => {
    const aberto = !panel.hidden;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!aberto) { abrir(); if (panel.hidden) return; }
      const l = opcoes(), i = l.indexOf(ativa()), desce = e.key === 'ArrowDown';
      ativar(l[i < 0 ? (desce ? 0 : l.length - 1) : Math.max(0, Math.min(l.length - 1, i + (desce ? 1 : -1)))]);
    } else if (e.key === 'Enter' && aberto && ativa()) { e.preventDefault(); escolher(ativa()); }
    else if (e.key === 'Escape' && aberto) { e.preventDefault(); e.stopPropagation(); fecharPainel(); }
    else if (e.key === 'Tab' && aberto) fecharPainel();
  });
  panel.addEventListener('mousedown', e => e.preventDefault()); // o foco fica no texto
  panel.addEventListener('click', e => { const el = e.target.closest('.pick-opt'); if (el) escolher(el); });
  panel.addEventListener('mousemove', e => { const el = e.target.closest('.pick-opt'); if (el && el !== ativa()) ativar(el, false); });
  fechaAoSair(box);
}

/* =========================================================
   CALENDÁRIO (data digitável)
   O texto aceita dd/mm/aaaa (as barras entram sozinhas) ou dd/mm/aa ao sair do campo.
   Datas fora do limite (min/max) vão para o limite; data incompleta volta à anterior.
   No calendário: ←→↑↓ andam pelos dias, PgUp/PgDn trocam o mês (com Shift, o ano),
   Home/End vão ao começo/fim da semana, Enter escolhe e Esc fecha.
   data-ini / data-fim (seletor do outro campo) pintam o intervalo entre "De" e "Até".
   ========================================================= */
const DP_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DP_SEMANA = [['D', 'domingo'], ['S', 'segunda-feira'], ['T', 'terça-feira'], ['Q', 'quarta-feira'], ['Q', 'quinta-feira'], ['S', 'sexta-feira'], ['S', 'sábado']];
const dpIso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dpData = iso => new Date(`${iso}T12:00:00`);
const dpSoma = (iso, n) => { const d = dpData(iso); d.setDate(d.getDate() + n); return dpIso(d); };
const dpMes = (iso, n) => {
  const d = dpData(iso), dia = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return dpIso(d);
};
/* "dd/mm/aaaa" ou "dd/mm/aa" → "aaaa-mm-dd"; null se não for uma data de verdade (ex.: 31/02) */
function lerData(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4}|\d{2})$/.exec(String(s).trim());
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], mo = +m[2], d = +m[1];
  const dt = new Date(y, mo - 1, d, 12);
  if (y < 1900 || dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dpIso(dt);
}
const mascaraData = v => {
  const d = String(v).replace(/\D/g, '').slice(0, 8);
  return d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

function enhanceDate(inp) {
  if (inp.dataset.dp) return;
  inp.dataset.dp = '1';
  const id = campoId(inp, 'data');
  const sm = inp.classList.contains('input-sm');
  const lab = rotuloDo(inp);
  const nome = (lab || inp.closest('label'))?.textContent.replace(/\s+/g, ' ').trim() || '';
  const box = document.createElement('div');
  box.className = `dp${sm ? ' sm' : ''}`;
  [...inp.classList].filter(c => !['input', 'input-sm', 'invalid'].includes(c)).forEach(c => box.classList.add(c));
  inp.before(box);
  box.innerHTML = `<input type="text" class="${[...inp.classList].join(' ')} dp-txt" id="${id}Txt" inputmode="numeric" autocomplete="off" placeholder="dd/mm/aaaa" maxlength="10">
    <button type="button" class="dp-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="${id}Cal" aria-label="Abrir calendário${nome ? ` (${esc(nome)})` : ''}" title="Abrir calendário">${icon('calendar')}</button>
    <div class="dp-pop" id="${id}Cal" role="dialog" aria-label="Calendário${nome ? `: ${esc(nome)}` : ''}" hidden></div>`;
  const txt = $('.dp-txt', box), btn = $('.dp-btn', box), pop = $('.dp-pop', box);
  txt.after(inp); // o campo escondido vem depois do texto: um <label> em volta rotula o texto
  inp.hidden = true;
  inp.tabIndex = -1;
  inp._ui = txt;
  if (inp.getAttribute('aria-label')) txt.setAttribute('aria-label', inp.getAttribute('aria-label'));
  else if (lab?.tagName === 'LABEL') lab.htmlFor = txt.id;
  else if (lab) txt.setAttribute('aria-labelledby', lab.id ||= `${id}Rot`);

  const limites = () => [inp.min || '1900-01-01', inp.max || '2999-12-31'];
  const noLimite = iso => { const [a, b] = limites(); return iso < a ? a : iso > b ? b : iso; };
  let vis = '', foco = '', modo = 'dias'; // mês visível (aaaa-mm), dia com foco e tela (dias ou meses)

  const mostrar = () => { txt.value = inp.value ? fmtDate(inp.value) : ''; txt.classList.remove('invalid'); if (!pop.hidden) desenhar(); };
  vigiarValor(inp, HTMLInputElement.prototype, ['value'], mostrar);
  mostrar();

  const aplicar = iso => {
    iso = noLimite(iso);
    inp.classList.remove('invalid');
    if (iso === inp.value) return mostrar();
    inp.value = iso;
    avisar(inp);
  };
  const confirmar = () => { const iso = lerData(txt.value); if (iso) aplicar(iso); else mostrar(); };

  txt.addEventListener('input', () => {
    txt.value = mascaraData(txt.value);
    const completo = txt.value.length === 10, iso = completo && lerData(txt.value);
    txt.classList.toggle('invalid', completo && !iso);
    if (iso) aplicar(iso);
  });
  txt.addEventListener('blur', confirmar);
  txt.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); confirmar(); }
    else if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); abrir(); }
  });

  // intervalo entre "De" e "Até" (só quando o campo indica o outro)
  const faixa = () => {
    const ini = inp.dataset.ini && document.querySelector(inp.dataset.ini), fim = inp.dataset.fim && document.querySelector(inp.dataset.fim);
    return ini || fim ? [ini ? ini.value : inp.value, fim ? fim.value : inp.value] : [null, null];
  };
  const tituloMes = ym => firstUp(`${DP_MESES[+ym.slice(5, 7) - 1]} de ${ym.slice(0, 4)}`);
  const diasHTML = () => {
    const [a, b] = limites(), t = isoDay(0), sel = inp.value, [ra, rb] = faixa();
    const [y, m] = vis.split('-').map(Number);
    const primeiro = dpIso(new Date(y, m - 1, 1 - new Date(y, m - 1, 1, 12).getDay(), 12));
    const tit = tituloMes(vis);
    let linhas = '';
    for (let w = 0; w < 6; w++) {
      linhas += '<tr>';
      for (let k = 0; k < 7; k++) {
        const iso = dpSoma(primeiro, w * 7 + k), dt = dpData(iso);
        const cls = ['dp-day', iso.slice(0, 7) !== vis && 'out', iso === t && 'hoje', iso === sel && 'sel',
          ra && rb && iso > ra && iso < rb && 'in', iso !== sel && (iso === ra || iso === rb) && 'ponta'].filter(Boolean).join(' ');
        linhas += `<td${iso === sel ? ' aria-selected="true"' : ''}><button type="button" class="${cls}" data-iso="${iso}" tabindex="${iso === foco ? 0 : -1}"${iso < a || iso > b ? ' aria-disabled="true"' : ''}${iso === t ? ' aria-current="date"' : ''} aria-label="${dt.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}">${dt.getDate()}</button></td>`;
      }
      linhas += '</tr>';
    }
    return `<div class="dp-head">
        <button type="button" class="dp-nav" data-mes="-1" aria-label="Mês anterior" ${`${vis}-01` <= a ? 'disabled' : ''}>${icon('chevronLeft')}</button>
        <button type="button" class="dp-title" data-modo="meses" aria-label="${tit}. Escolher outro mês ou ano">${tit}${icon('chevronDown')}</button>
        <button type="button" class="dp-nav" data-mes="1" aria-label="Próximo mês" ${dpIso(new Date(y, m, 0, 12)) >= b ? 'disabled' : ''}>${icon('chevronRight')}</button>
      </div>
      <table class="dp-grid" role="grid" aria-label="${tit}">
        <thead><tr>${DP_SEMANA.map(([l, n]) => `<th scope="col" aria-label="${n}">${l}</th>`).join('')}</tr></thead>
        <tbody>${linhas}</tbody>
      </table>
      <div class="dp-foot"><button type="button" class="btn btn-soft btn-sm" data-hoje ${t < a || t > b ? 'disabled' : ''}>${icon('calendar')} Hoje</button></div>`;
  };
  const mesesHTML = () => {
    const [a, b] = limites(), y = +vis.slice(0, 4), hojeYM = isoDay(0).slice(0, 7);
    return `<div class="dp-head">
        <button type="button" class="dp-nav" data-ano="-1" aria-label="Ano anterior" ${`${y - 1}-12-31` < a ? 'disabled' : ''}>${icon('chevronLeft')}</button>
        <button type="button" class="dp-title" data-modo="dias" aria-label="${y}. Voltar aos dias">${y}${icon('chevronDown')}</button>
        <button type="button" class="dp-nav" data-ano="1" aria-label="Próximo ano" ${`${y + 1}-01-01` > b ? 'disabled' : ''}>${icon('chevronRight')}</button>
      </div>
      <div class="dp-meses">${DP_MESES.map((n, i) => {
        const ym = `${y}-${pad(i + 1)}`;
        return `<button type="button" class="dp-mes${ym === vis ? ' sel' : ''}${ym === hojeYM ? ' hoje' : ''}" data-ym="${ym}" aria-label="${n} de ${y}" ${`${ym}-31` < a || `${ym}-01` > b ? 'disabled' : ''}>${firstUp(n.slice(0, 3))}</button>`;
      }).join('')}</div>`;
  };
  const desenhar = () => { pop.innerHTML = modo === 'meses' ? mesesHTML() : diasHTML(); };
  const focarDia = () => $(`.dp-day[data-iso="${foco}"]`, pop)?.focus();
  const redesenhar = focar => { desenhar(); posicionarPainel(); focar?.(); };

  const abrir = () => {
    foco = inp.value || noLimite(isoDay(0));
    vis = foco.slice(0, 7);
    modo = 'dias';
    desenhar();
    abrirPainel(box, pop, box, () => btn.setAttribute('aria-expanded', 'false'));
    btn.setAttribute('aria-expanded', 'true');
    focarDia();
  };
  const escolher = iso => { aplicar(iso); fecharPainel(); btn.focus(); };

  btn.addEventListener('click', () => (pop.hidden ? abrir() : fecharPainel()));
  pop.addEventListener('click', e => {
    e.preventDefault(); // dentro de um <label> (ex.: "De"), o clique no calendário não passa para o texto
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.iso) { if (!b.hasAttribute('aria-disabled')) escolher(d.iso); }
    else if (d.mes) {
      foco = noLimite(dpMes(foco, +d.mes)); vis = foco.slice(0, 7);
      redesenhar(() => { const n = $(`[data-mes="${d.mes}"]`, pop); (n && !n.disabled ? n : $('.dp-title', pop)).focus(); });
    } else if (d.modo) { modo = d.modo; redesenhar(() => (modo === 'dias' ? focarDia() : $('.dp-mes.sel, .dp-mes:not([disabled])', pop)?.focus())); }
    else if (d.ano) {
      vis = `${+vis.slice(0, 4) + +d.ano}${vis.slice(4)}`;
      redesenhar(() => { const n = $(`[data-ano="${d.ano}"]`, pop); (n && !n.disabled ? n : $('.dp-title', pop)).focus(); });
    } else if (d.ym) {
      const [yy, mm] = d.ym.split('-').map(Number), ultimo = new Date(yy, mm, 0).getDate(); // mesmo dia no mês escolhido (ou o último dia dele)
      foco = noLimite(`${d.ym}-${pad(Math.min(+foco.slice(8), ultimo))}`);
      vis = foco.slice(0, 7); modo = 'dias';
      redesenhar(focarDia);
    } else if ('hoje' in d) escolher(isoDay(0));
  });
  pop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharPainel(); btn.focus(); return; }
    const dia = e.target.closest('.dp-day');
    if (!dia) return;
    const iso = dia.dataset.iso, passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    let novo = null;
    if (passo) novo = dpSoma(iso, passo);
    else if (e.key === 'Home') novo = dpSoma(iso, -dpData(iso).getDay());
    else if (e.key === 'End') novo = dpSoma(iso, 6 - dpData(iso).getDay());
    else if (e.key === 'PageUp' || e.key === 'PageDown') novo = dpMes(iso, (e.key === 'PageUp' ? -1 : 1) * (e.shiftKey ? 12 : 1));
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!dia.hasAttribute('aria-disabled')) escolher(iso); return; }
    if (!novo) return;
    e.preventDefault();
    foco = noLimite(novo);
    if (foco.slice(0, 7) !== vis) { vis = foco.slice(0, 7); redesenhar(focarDia); return; }
    $$('.dp-day', pop).forEach(x => { x.tabIndex = x.dataset.iso === foco ? 0 : -1; });
    focarDia();
  });
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); e.stopPropagation(); fecharPainel(); btn.focus(); } });
  fechaAoSair(box);
}

/* Troca os <select class="input"> e <input type="date"> de um trecho da página pelos campos acima */
function enhanceFields(root = document) {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll('select.input:not([data-pick])').forEach(enhanceSelect);
  root.querySelectorAll('input.input[type="date"]:not([data-dp])').forEach(enhanceDate);
}
