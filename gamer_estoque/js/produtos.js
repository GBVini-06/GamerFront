// Esse arquivo controla a página de Produtos, fazendo requisições seguras para o backend Node.js + MySQL.
// Resolve o problema de banco offline com tratamentos visuais e bloqueia ações de escrita para Funcionários.

const API_URL = 'http://localhost:3000/api';

const modal          = document.querySelector('#modalProduto');
const modalMov       = document.querySelector('#modalMovimentacao');
const btnNovoProduto = document.querySelector('#btnNovoProduto');
const btnFecharModal = document.querySelector('#closeModal');
const formProduto    = document.querySelector('#formProduto');
const formMovimentacao = document.querySelector('#formMovimentacao');
const tabelaBody     = document.querySelector('#tabela-produtos');

// ID do produto sendo editado; null quando estamos criando um novo
let idProdutoEdicao = null;

// Recupera o nível de acesso para aplicar as travas de segurança na tela
const nivelAcessoUsuario = localStorage.getItem('vortex_nivel_acesso');

//Ordena a lista de objetos alfabeticamente pelo campo nome (Bubble Sort).

function ordenarAlfabeticamente(array) {
    let n = array.length;
    let trocou;
    do {
        trocou = false;
        for (let i = 0; i < n - 1; i++) {
            if (array[i].nome.toLowerCase() > array[i + 1].nome.toLowerCase()) {
                let temp     = array[i];
                array[i]     = array[i + 1];
                array[i + 1] = temp;
                trocou       = true;
            }
        }
        n--;
    } while (trocou);
    return array;
}

// Busca em tempo real
document.querySelector('#inputBusca')?.addEventListener('input', (e) => {
    carregarProdutos(e.target.value);
});

function setStatusTabela(mensagem, isErro = false) {
    if (!tabelaBody) return;
    tabelaBody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan   = 6;
    td.textContent = mensagem;
    td.className   = isErro ? 'status-tabela erro-tabela' : 'status-tabela';
    tr.appendChild(td);
    tabelaBody.appendChild(tr);
}

async function carregarProdutos(termoBusca = '') {
    if (!tabelaBody) return;

    setStatusTabela('Carregando produtos...');

    try {
        // Puxa os dados da API local
        const resposta = await fetch(`${API_URL}/produtos`);
        
        if (!resposta.ok) {
            throw new Error('O servidor respondeu com erro.');
        }

        const produtosBanco = await resposta.json();
        let produtosParaExibir = produtosBanco;

        // Aplica o filtro de busca
        if (termoBusca.trim() !== '') {
            const termoMin = termoBusca.toLowerCase();
            produtosParaExibir = produtosParaExibir.filter(p =>
                p.nome.toLowerCase().includes(termoMin) ||
                (p.categoria && p.categoria.toLowerCase().includes(termoMin))
            );
        }

        produtosParaExibir = ordenarAlfabeticamente(produtosParaExibir);
        tabelaBody.innerHTML = '';

        if (produtosParaExibir.length === 0) {
            setStatusTabela('Nenhum produto encontrado.');
            return;
        }

        const templateLinha = document.querySelector('#tpl-linha-produto');

        produtosParaExibir.forEach(produto => {
            const clone = templateLinha.content.cloneNode(true);
            const tr    = clone.querySelector('tr');

            // Exibe o ID inteiro numérico direto
            tr.querySelector('.td-id').textContent       = `#${produto.id}`;
            tr.querySelector('.td-nome').textContent     = produto.nome;
            tr.querySelector('.td-categoria').textContent = produto.categoria || '-';
            tr.querySelector('.td-preco').textContent    = `R$ ${parseFloat(produto.preco).toFixed(2).replace('.', ',')}`;

            // Badge de estoque
            const badge = tr.querySelector('.td-estoque');
            badge.textContent = produto.estoque_atual;
            const min = produto.estoque_minimo || 5;

            if (produto.estoque_atual === 0)         badge.classList.add('badge-danger');
            else if (produto.estoque_atual <= min)   badge.classList.add('badge-warning');
            else                                     badge.classList.add('badge-success');

            // Captura os botões de ação da linha atual
            const btnEdit = tr.querySelector('.btn-edit');
            const btnDel  = tr.querySelector('.btn-del');

            // Se for funcionário comum, removemos os botões de Editar e Excluir antes de renderizar a linha
            if (nivelAcessoUsuario === 'funcionario') {
                if (btnEdit) btnEdit.remove();
                if (btnDel) btnDel.remove();
            } else {
                // Se for Admin, ativa os eventos normais
                btnEdit.addEventListener('click', () => prepararEdicao(produto));
                btnDel.addEventListener('click',  () => excluirProduto(produto.id));
            }

            // A movimentação rápida (Entrada/Saída) continua liberada para todos
            tr.querySelector('.btn-mov').addEventListener('click', () => abrirMovimentacaoRapida(produto.id, produto.nome));

            tabelaBody.appendChild(tr);
        });

        if (window.lucide) lucide.createIcons();

    } catch (err) {
        // Se a API Node estiver desligada ou o MySQL cair, cai neste catch instantaneamente
        console.error(err);
        setStatusTabela('Erro de conexão: O servidor de banco de dados está offline!', true);
    }
}

formProduto?.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Bloqueio extra de segurança no frontend
    if (nivelAcessoUsuario === 'funcionario') {
        alert('Acesso negado: Funcionários não podem cadastrar ou editar produtos.');
        return;
    }

    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;

    const dados = {
        nome:          document.querySelector('#nome').value,
        categoria:     document.querySelector('#categoria').value,
        preco:         parseFloat(document.querySelector('#preco').value),
        estoque_atual: parseInt(document.querySelector('#estoque').value),
        estoque_minimo: parseInt(document.querySelector('#estoque_minimo')?.value || 5)
    };

    try {
        let url = `${API_URL}/produtos`;
        let metodo = 'POST';

        // Se tiver ID carregado, muda a rota e o método HTTP para a edição
        if (idProdutoEdicao) {
            url = `${API_URL}/produtos/${idProdutoEdicao}`;
            metodo = 'PUT';
        }

        const resposta = await fetch(url, {
            method: metodo,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dados)
        });

        if (!resposta.ok) throw new Error('Não foi possível salvar o produto. Banco offline?');

        fecharTodosModais();
        carregarProdutos();

    } catch (err) {
        alert(`❌ Falha na operação: ${err.message}`);
    } finally {
        btn.disabled = false;
    }
});

window.prepararEdicao = function(produto) {
    if (nivelAcessoUsuario === 'funcionario') return;

    idProdutoEdicao = produto.id;
    document.querySelector('#nome').value      = produto.nome;
    document.querySelector('#categoria').value = produto.categoria || '';
    document.querySelector('#preco').value     = produto.preco;
    document.querySelector('#estoque').value   = produto.estoque_atual;
    
    const inputMinimo = document.querySelector('#estoque_minimo');
    if (inputMinimo) inputMinimo.value = produto.estoque_minimo || 5;

    document.querySelector('#modalTitle').textContent = 'Editar Produto';
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
};

window.abrirMovimentacaoRapida = function(id, nome) {
    document.querySelector('#mov_produto_id').value    = id;
    document.querySelector('#mov_nome_produto').textContent = nome;

    if (modalMov) {
        modalMov.classList.remove('hidden');
        modalMov.style.display = 'flex';
    }
};

formMovimentacao?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id  = document.querySelector('#mov_produto_id').value;
    const tipo = document.querySelector('#mov_tipo').value;
    const qtd  = parseInt(document.querySelector('#mov_quantidade').value);

    try {
        const resposta = await fetch(`${API_URL}/movimentacoes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ produto_id: id, tipo, quantidade: qtd })
        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            throw new Error(resultado.mensagem || 'Falha ao registrar movimentação.');
        }

        fecharTodosModais();
        carregarProdutos();

    } catch (err) {
        alert(`Erro: ${err.message}`);
    }
});

window.excluirProduto = async function(id) {
    if (nivelAcessoUsuario === 'funcionario') return;

    if (confirm('Deseja realmente excluir este produto?')) {
        try {
            const resposta = await fetch(`${API_URL}/produtos/${id}`, { method: 'DELETE' });
            if (!resposta.ok) throw new Error('Erro ao deletar do banco.');
            carregarProdutos();
        } catch (err) {
            alert('Não foi possível excluir o produto. O sistema pode estar offline.');
        }
    }
};

window.fecharTodosModais = function() {
    if (modal)    { modal.classList.add('hidden');    modal.style.display = ''; }
    if (modalMov) { modalMov.classList.add('hidden'); modalMov.style.display = ''; }
    if (formProduto)      formProduto.reset();
    if (formMovimentacao) formMovimentacao.reset();
    idProdutoEdicao = null;
};

// Abre modal de novo produto (Só para Admins)
btnNovoProduto?.addEventListener('click', () => {
    if (nivelAcessoUsuario === 'funcionario') {
        alert('Acesso negado.');
        return;
    }
    fecharTodosModais();
    document.querySelector('#modalTitle').textContent = 'Cadastrar Produto';
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
});

btnFecharModal?.addEventListener('click', fecharTodosModais);
document.querySelector('#btnCancelar')?.addEventListener('click', fecharTodosModais);

document.addEventListener('DOMContentLoaded', () => {
    const nivel = localStorage.getItem('vortex_nivel_acesso');
    const menuDash = document.getElementById('menu-dashboard');
    
    // Se não for admin e o botão existir na tela, ele é ocultado
    if (nivel !== 'admin' && menuDash) {
        menuDash.style.display = 'none';
    }
});

// Inicialização da Página
document.addEventListener('DOMContentLoaded', () => {
    // Esconde o botão superior "Novo Produto" se for funcionário
    if (nivelAcessoUsuario === 'funcionario' && btnNovoProduto) {
        btnNovoProduto.remove();
    }
    
    carregarProdutos();
});