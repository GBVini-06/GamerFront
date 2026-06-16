document.addEventListener('DOMContentLoaded', () => {

    const API_URL = 'http://localhost:3000/api';

    if (window.lucide) lucide.createIcons();

    // ── Lógica das Abas ──────────────────────────────────────────────────────
    const tabBtns   = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;

            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanels.forEach(p => p.classList.remove('active'));

            btn.classList.add('active');
            document.getElementById(`form-${target}`).classList.add('active');

            // Limpa feedbacks ao trocar de aba
            document.querySelectorAll('.msg-feedback').forEach(el => {
                el.classList.add('hidden');
                el.textContent = '';
            });

            if (window.lucide) lucide.createIcons();
        });
    });

    // ── Helper: mostrar mensagem ─────────────────────────────────────────────
    function mostrarMsg(el, texto, tipo) {
        el.textContent = texto;
        el.className = `msg-feedback msg-${tipo}`;
    }

    // ── Login ────────────────────────────────────────────────────────────────
    const formLogin    = document.getElementById('form-login');
    const msgErroLogin = document.getElementById('mensagemErro');

    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();

        const email  = document.getElementById('usuario').value.trim();
        const senha  = document.getElementById('senha').value;
        const btn    = formLogin.querySelector('.btn-login');
        const textoOriginal = btn.innerHTML;

        msgErroLogin.classList.add('hidden');
        btn.innerHTML = '<span>Entrando...</span>';
        btn.disabled  = true;

        try {
            const resp = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, senha })
            });

            const dados = await resp.json();

            if (!resp.ok) throw new Error(dados.mensagem || 'Credenciais inválidas.');

            localStorage.setItem('vortex_nome_utilizador', dados.usuario.nome);
            localStorage.setItem('vortex_nivel_acesso',    dados.usuario.nivel_acesso);

            window.location.href = dados.usuario.nivel_acesso === 'admin'
                ? 'dashboard.html'
                : 'movimentacoes.html';

        } catch (err) {
            mostrarMsg(msgErroLogin, err.message, 'erro');
            btn.innerHTML = textoOriginal;
            btn.disabled  = false;
            if (window.lucide) lucide.createIcons();
        }
    });

    // ── Cadastro ─────────────────────────────────────────────────────────────
    const formCadastro = document.getElementById('form-cadastro');
    const msgCadastro  = document.getElementById('mensagemCadastro');

    formCadastro.addEventListener('submit', async (e) => {
        e.preventDefault();

        const nome     = document.getElementById('cad-nome').value.trim();
        const email    = document.getElementById('cad-email').value.trim();
        const senha    = document.getElementById('cad-senha').value;
        const confirma = document.getElementById('cad-confirma').value;
        const btn      = formCadastro.querySelector('.btn-login');
        const textoOriginal = btn.innerHTML;

        msgCadastro.classList.add('hidden');

        // Validações no cliente
        if (!nome || !email || !senha || !confirma) {
            mostrarMsg(msgCadastro, 'Preencha todos os campos.', 'erro');
            return;
        }

        if (senha.length < 6) {
            mostrarMsg(msgCadastro, 'A senha deve ter pelo menos 6 caracteres.', 'erro');
            return;
        }

        if (senha !== confirma) {
            mostrarMsg(msgCadastro, 'As senhas não coincidem.', 'erro');
            return;
        }

        btn.innerHTML = '<span>Criando conta...</span>';
        btn.disabled  = true;

        try {
            const resp = await fetch(`${API_URL}/cadastro`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nome, email, senha })
            });

            const dados = await resp.json();

            if (!resp.ok) throw new Error(dados.mensagem || 'Erro ao criar conta.');

            // Sucesso: mostra mensagem e volta para aba de login após 2s
            mostrarMsg(msgCadastro, '✓ Conta criada com sucesso! Faça seu login.', 'sucesso');
            formCadastro.reset();

            setTimeout(() => {
                document.querySelector('[data-tab="login"]').click();
            }, 2000);

        } catch (err) {
            mostrarMsg(msgCadastro, err.message, 'erro');
        } finally {
            btn.innerHTML = textoOriginal;
            btn.disabled  = false;
            if (window.lucide) lucide.createIcons();
        }
    });
});
