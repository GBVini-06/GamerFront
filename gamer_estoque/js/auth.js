// Esse arquivo é responsável por controlar a autenticação do usuário e os níveis de acesso (Admin/Funcionário).
// Garante proteção de páginas, exibe o nome do usuário e esconde recursos administrativos para funcionários.

document.addEventListener('DOMContentLoaded', () => {

    // Recupera o nome e o nível de acesso do usuário salvos no navegador após o login
    const nomeLogado = localStorage.getItem('vortex_nome_utilizador');
    const nivelAcesso = localStorage.getItem('vortex_nivel_acesso'); 

    // Descobre se o usuário está na tela de login (index.html ou raiz do projeto)
    const naPaginaLogin = window.location.href.includes('index.html')
                        || window.location.pathname === '/'
                        || window.location.pathname === '';

    // Se não tem ninguém logado e não está no login, redireciona para o login.
    if (!nomeLogado && !naPaginaLogin) {
        window.location.href = 'index.html';
        return;
    }

    // Encontra o elemento de exibição do nome e preenche.
    const spanNome = document.querySelector('#nomeUtilizador');
    if (spanNome) {
        // Exibe o nome do usuário e o seu perfil entre parênteses
        spanNome.innerText = `${nomeLogado} (${nivelAcesso === 'admin' ? 'Admin' : 'Estoquista'})`;
    }
    // Se o usuário for um FUNCIONÁRIO, vamos esconder todos os elementos que tenham a classe 'admin-only'
    if (nivelAcesso === 'funcionario') {
        // Procura na página atual por botões ou menus que só o admin pode ver
        const elementosExclusivosAdmin = document.querySelectorAll('.admin-only');
        elementosExclusivosAdmin.forEach(elemento => {
            elemento.style.display = 'none';
        });
    }

    // Configura o botão "Sair" que aparece em todas as páginas internas
    const btnSair = document.getElementById('btnSair');
    if (btnSair) {
        btnSair.addEventListener('click', (e) => {
            e.preventDefault();

            // Limpa todos os dados da sessão do navegador — isso "desloga" o usuário por completo
            localStorage.removeItem('vortex_nome_utilizador');
            localStorage.removeItem('vortex_nivel_acesso');

            // Redireciona para a tela de login
            window.location.href = 'index.html';
        });
    }
});