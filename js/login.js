/* Tela de login — qualquer usuário/senha é aceito (protótipo) */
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
  openModal({
    title: 'Recuperar senha', subtitle: 'Enviaremos um link para redefinir sua senha', size: 'sm',
    body: `<div class="field"><label>E-mail cadastrado</label><input class="input" id="recEmail" type="email" placeholder="voce@empresa.com.br"></div>`,
    footer: `<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="recSend">Enviar link</button>`,
    onOpen: bd => {
      $('#recSend', bd).onclick = () => {
        const v = $('#recEmail', bd).value.trim();
        if (!/^\S+@\S+\.\S+$/.test(v)) { $('#recEmail', bd).classList.add('invalid'); return toast('Informe um e-mail válido.', 'error'); }
        closeModal();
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
  // Nome para a saudação: parte antes do @, capitalizada
  const raw = user.value.trim().split('@')[0].split(/[.\s_]/)[0];
  sessionStorage.setItem('bw_user', raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase());
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Entrando…';
  setTimeout(() => { location.href = 'app.html'; }, 700);
});
['#user', '#pass'].forEach(s => $(s).addEventListener('input', e => e.target.classList.remove('invalid')));
