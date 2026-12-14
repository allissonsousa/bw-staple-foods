/* Tela de login — duas contas com acesso total (protótipo: qualquer senha não vazia é aceita) */
const CONTAS = [
  { usuario: 'bruno', nome: 'Bruno', email: 'bruno@bwcestabasica.com.br', cargo: 'Administrador' },
  { usuario: 'stefany', nome: 'Stefany', email: 'stefany@bwcestabasica.com.br', cargo: 'Administradora' },
];
const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const contaDe = v => { const k = semAcento(v); return CONTAS.find(c => c.usuario === k || c.email === k); };

$('#loginBrand').innerHTML = brandHTML();

const passInput = $('#pass');
const toggle = $('#togglePass');
const setEye = () => {
  const hidden = passInput.type === 'password';
  toggle.innerHTML = icon(hidden ? 'eyeOff' : 'eye');
  toggle.setAttribute('aria-label', hidden ? 'Mostrar senha' : 'Ocultar senha');
};
toggle.onclick = () => { passInput.type = passInput.type === 'password' ? 'text' : 'password'; setEye(); passInput.focus(); };
setEye();

$('#forgot').onclick = e => {
  e.preventDefault();
  const sugestao = contaDe($('#user').value)?.email || '';
  openModal({
    title: 'Recuperar senha', subtitle: 'Enviaremos um link para redefinir sua senha', size: 'sm',
    body: `<div class="field"><label for="recEmail">E-mail cadastrado</label><input class="input" id="recEmail" type="email" placeholder="voce@bwcestabasica.com.br" value="${esc(sugestao)}"></div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="recSend">Enviar link</button>`,
    onOpen: bd => {
      $('#recSend', bd).onclick = () => {
        const v = $('#recEmail', bd).value.trim();
        if (!/^\S+@\S+\.\S+$/.test(v)) { $('#recEmail', bd).classList.add('invalid'); return toast('Informe um e-mail válido.', 'error'); }
        closeModal();
        // Mensagem neutra: não revela se o e-mail tem conta
        toast(`Se ${v} estiver cadastrado, você receberá um link em instantes.`, 'success', 'Link enviado');
      };
    },
  });
};

$('#loginForm').addEventListener('submit', e => {
  e.preventDefault();
  const user = $('#user'), btn = $('#loginBtn');
  [user, passInput].forEach(i => i.classList.toggle('invalid', !i.value.trim()));
  if (!user.value.trim() || !passInput.value.trim()) {
    (user.value.trim() ? passInput : user).focus();
    return toast('Preencha usuário e senha para continuar.', 'error', 'Erro ao processar a solicitação');
  }
  const conta = contaDe(user.value);
  if (!conta) {
    user.classList.add('invalid');
    user.focus();
    return toast('Usuário não encontrado. Entre como bruno ou stefany.', 'error', 'Acesso negado');
  }
  const { nome, email, cargo } = conta;
  sessionStorage.setItem('bw_user', JSON.stringify({ nome, email, cargo }));
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Entrando…';
  setTimeout(() => { location.href = 'app.html'; }, 700);
});
['#user', '#pass'].forEach(s => $(s).addEventListener('input', e => e.target.classList.remove('invalid')));
