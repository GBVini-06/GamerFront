// Este arquivo controla a tela de movimentações, fazendo a ponte com o backend Node.js + MySQL.
// Ele corrige o bug do fuso horário e centraliza as operações de stock em chamadas transacionais únicas.

const API_URL = 'http://localhost:3000/api';

// Guarda todas as movimentações em memória para poder filtrar localmente de forma instantânea
let todasMovimentacoes = [];

document.addEventListener('DOMContentLoaded', () => {
    // Inicializa os ícones do Lucide
    if (window.lucide) lucide.createIcons();

    // Recupera o nome do usuário logado no cabeçalho
    const nomeLogado = localStorage.getItem('vortex_nome_utilizador') || 'Usuário';
    const nivelAcesso = localStorage.getItem('vortex_nivel_acesso') === 'admin' ? 'Admin' : 'Estoquista';
    const spanNome   = document.querySelector('#nomeUtilizador');
    if (spanNome) spanNome.innerText = `${nomeLogado} (${nivelAcesso})`;

    // Carrega as movimentações do banco ao abrir a página
    carregarMovimentacoes();

    // Configura todos os eventos do modal
    configurarModal();

    // Escuta a digitação no campo de busca e filtra a tabela localmente
    document.querySelector('#inputFiltro')?.addEventListener('input', (e) => {
        filtrarTabela(e.target.value);
    });
});

async function carregarMovimentacoes() {
    const tbody = document.getElementById('tabela-movimentacoes');
    if (!tbody) return;

    try {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">Carregando histórico...</td></tr>';

        // Consome a rota que faz o JOIN entre movimentações e produtos
        const resposta = await fetch(`${API_URL}/movimentacoes`);
        
        if (!resposta.ok) throw new Error('Servidor indisponível');

        const movs = await resposta.json();

        // Salva em memória para uso do filtro local
        todasMovimentacoes = movs;

        renderizarTabela(movs, tbody);

    } catch (error) {
        console.error("Erro ao carregar movimentações:", error);
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--danger-color); font-weight: bold;">⚠️ Erro de conexão: O servidor de banco de dados está offline!</td></tr>';
    }
}

// RENDERIZA A TABELA DE MOVIMENTAÇÕES
function renderizarTabela(movs, tbody) {
    if (!tbody) tbody = document.getElementById('tabela-movimentacoes');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (movs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">Nenhuma movimentação registrada.</td></tr>';
        return;
    }

    movs.forEach(m => {

        const dataObj       = new Date(m.data);
        const dataFormatada = dataObj.toLocaleDateString('pt-BR') + ' às ' +
                              dataObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        const isEntrada  = m.tipo === 'entrada';
        const badgeClass = isEntrada ? 'badge-in'  : 'badge-out';
        const tipoTexto  = isEntrada ? 'Entrada'   : 'Saída';
        const qtdClass   = isEntrada ? 'text-green font-bold' : 'text-red font-bold';
        const qtdSinal   = isEntrada ? '+' : '-';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${dataFormatada}</td>
            <td>${m.produto_name || 'Produto Removido'}</td>
            <td><span class="badge ${badgeClass}">${tipoTexto}</span></td>
            <td class="${qtdClass}">${qtdSinal}${m.quantidade}</td>
            <td>${m.usuario_nome || 'Sistema'}</td>
        `;
        tbody.appendChild(tr);
    });
}

function filtrarTabela(termo) {
    if (!termo.trim()) {
        renderizarTabela(todasMovimentacoes);
        return;
    }

    const termoMin = termo.toLowerCase();
    const filtradas = todasMovimentacoes.filter(m =>
        (m.produto_name || '').toLowerCase().includes(termoMin)
    );

    renderizarTabela(filtradas);
}

// CONFIGURAÇÃO DO MODAL DE NOVA MOVIMENTAÇÃO
function configurarModal() {
    const modal      = document.getElementById('modalMovimentacao');
    const btnNovo    = document.getElementById('btnNovaMovimentacao');
    const btnClose   = document.getElementById('closeModal');
    const btnCancelar = document.getElementById('btnCancelar');
    const form       = document.getElementById('formMovimentacao');

    if (!modal || !btnNovo || !form) return;

    // Abre o modal e carrega os produtos no select dinamicamente
    btnNovo.addEventListener('click', async () => {
        modal.classList.remove('hidden');
        await carregarProdutosNoSelect();
    });

    const fecharModal = () => {
        modal.classList.add('hidden');
        form.reset();
    };

    btnClose?.addEventListener('click', fecharModal);
    btnCancelar?.addEventListener('click', fecharModal);

    // Envio do formulário de nova movimentação
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const selectProduto = document.getElementById('produtoSelect');
        const produtoId = selectProduto.value;
        const tipo      = document.getElementById('tipoMovimentacao').value;
        const quantidade = parseInt(document.getElementById('quantidadeInput').value);
        const btnSalvar = document.getElementById('btnSalvar');

        if (!produtoId || !tipo || isNaN(quantidade) || quantidade <= 0) {
            alert("Preencha todos os campos com valores válidos!");
            return;
        }

        // Pegamos o stock atual que guardamos estrategicamente no atributo 'data-estoque' do select
        const estoqueAtualDoProduto = parseInt(selectProduto.options[selectProduto.selectedIndex].dataset.estoque || 0);
        
        if (tipo === 'saida' && quantidade > estoqueAtualDoProduto) {
            alert(`Atenção: Stock insuficiente! Você está tentando dar saída em ${quantidade} unidades, mas só existem ${estoqueAtualDoProduto} disponíveis.`);
            return;
        }

        // Feedback visual de salvamento
        const textoOriginal  = btnSalvar.innerText;
        btnSalvar.innerText  = "Salvando...";
        btnSalvar.disabled   = true;

        try {
            // Enviamos uma única requisição POST. O Node cuida da transação SQL inteira.
            const resposta = await fetch(`${API_URL}/movimentacoes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    produto_id: produtoId,
                    tipo: tipo,
                    quantidade: quantidade
                })
            });

            const resultado = await resposta.json();

            if (!resposta.ok) throw new Error(resultado.mensagem || 'Erro ao processar no servidor.');

            fecharModal();
            // Recarrega a tabela de histórico atualizada
            carregarMovimentacoes();

        } catch (error) {
            console.error("Erro ao salvar movimentação:", error);
            alert(`Não foi possível salvar a movimentação: ${error.message}. O banco pode estar offline.`);
        } finally {
            btnSalvar.innerText = textoOriginal;
            btnSalvar.disabled   = false;
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const nivel = localStorage.getItem('vortex_nivel_acesso');
    const menuDash = document.getElementById('menu-dashboard');
    
    // Se não for admin e o botão existir na tela, ele é ocultado
    if (nivel !== 'admin' && menuDash) {
        menuDash.style.display = 'none';
    }
});

// CARREGA OS PRODUTOS NO SELECT DO MODAL
async function carregarProdutosNoSelect() {
    const select = document.getElementById('produtoSelect');
    if (!select) return;
    
    select.innerHTML = '<option value="">Carregando produtos...</option>';

    try {
        const resposta = await fetch(`${API_URL}/produtos`);
        if (!resposta.ok) throw new Error();

        const produtos = await resposta.json();

        select.innerHTML = '<option value="">Selecione o produto...</option>';
        produtos.forEach(p => {
            const option       = document.createElement('option');
            option.value       = p.id;
            // Guardamos o stock atual aqui para fazermos a validação sem precisar de uma nova consulta de rede
            option.dataset.estoque = p.estoque_atual;
            option.textContent = `${p.nome} (Disponível: ${p.estoque_atual})`;
            select.appendChild(option);
        });

    } catch (error) {
        console.error("Erro ao carregar produtos:", error);
        select.innerHTML = '<option value="">Erro: O banco de dados está offline!</option>';
    }
}