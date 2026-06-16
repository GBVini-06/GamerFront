// Este arquivo contém a lógica principal para o Dashboard, integrado ao backend Node.js + MySQL.
// Ele resolve falhas de fuso horário nos cálculos diários e trata a queda do servidor de forma amigável.

const API_URL = 'http://localhost:3000/api';

document.addEventListener('DOMContentLoaded', () => {
    // Inicializa os ícones do Lucide
    if (window.lucide) {
        lucide.createIcons();
    }

    // Configura o botão de sair
    const btnSair = document.getElementById('btnSair');
    if (btnSair) {
        btnSair.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('vortex_nome_utilizador');
            localStorage.removeItem('vortex_nivel_acesso');
            window.location.href = 'index.html';
        });
    }

    // Dispara o carregamento principal dos dados
    carregarDashboard();
});

// BUSCA DE DADOS
async function carregarDashboard() {
    try {
        // Busca produtos e movimentações ao mesmo tempo (Promise.all) para ser mais rápido
        const [resProdutos, resMovs] = await Promise.all([
            fetch(`${API_URL}/produtos`),
            fetch(`${API_URL}/movimentacoes`)
        ]);

        if (!resProdutos.ok || !resMovs.ok) {
            throw new Error('Falha ao comunicar com o servidor MySQL.');
        }

        const produtos = await resProdutos.json();
        const movs = await resMovs.json();

        // Com os dados em mãos, atualiza cada parte da interface
        atualizarCards(produtos, movs);
        atualizarTabela(movs, produtos);
        renderizarGraficos(produtos, movs);
        verificarEstoqueBaixo(produtos);

    } catch (error) {
        console.error("Erro ao carregar o Dashboard:", error);
        
        // Zera os cards e avisa na tabela
        document.getElementById('card-total').innerText = '---';
        document.getElementById('card-valor').innerText = '---';
        document.getElementById('card-baixo').innerText = '---';
        document.getElementById('card-entradas').innerText = '---';

        const tbody = document.getElementById('tabela-movimentacoes');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--danger-color); font-weight: bold;">⚠️ Erro de conexão: O banco de dados está offline!</td></tr>';
        }
    }
}

// ATUALIZA OS CARDS INFORMATIVOS DO DASHBOARD
function atualizarCards(produtos, movs) {
    // Card 1: Total de produtos 
    document.getElementById('card-total').innerText = produtos.length;

    // Card 2: Valor total em estoque 
    const valorEstoque = produtos.reduce((acc, p) => {
        const preco   = parseFloat(p.preco) || 0;
        const estoque = parseInt(p.estoque_atual) || 0;
        return acc + (preco * estoque);
    }, 0);

    document.getElementById('card-valor').innerText = valorEstoque.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });

    // Card 3: Produtos em estoque baixo 
    const estoqueBaixo = produtos.filter(p => {
        const min = p.estoque_minimo || 5;
        return p.estoque_atual <= min;
    }).length;

    document.getElementById('card-baixo').innerText = estoqueBaixo;

    // Card 4: Entradas de hoje - 
    // Compara a data formatada localmente, evitando que o UTC jogue a entrada para o dia anterior
    const hojeFormatado = new Date().toLocaleDateString('pt-BR');
    const entradasHoje = movs.filter(m => {
        const dataMovFormatada = new Date(m.data).toLocaleDateString('pt-BR');
        return m.tipo === 'entrada' && dataMovFormatada === hojeFormatado;
    }).length;

    document.getElementById('card-entradas').innerText = entradasHoje;
}

// ATUALIZA A TABELA DE MOVIMENTAÇÕES (ÚLTIMAS 5)
function atualizarTabela(movs, produtos) {
    const tbody = document.getElementById('tabela-movimentacoes');
    if (!tbody) return;

    tbody.innerHTML = '';

    // Pega apenas as 5 primeiras
    const ultimasMovs = movs.slice(0, 5);

    if (ultimasMovs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">Nenhuma movimentação.</td></tr>';
        return;
    }

    ultimasMovs.forEach(m => {
        const tr = document.createElement('tr');
        const isEntrada = m.tipo === 'entrada';

        // Formatação correta da data local
        const dataOriginal  = new Date(m.data);
        const dataFormatada = dataOriginal.toLocaleDateString('pt-BR') + ' ' +
                              dataOriginal.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        // Coleta a categoria vinda do banco ou faz o fallback seguro no cruzamento local
        const produtoReferencia = produtos.find(p => p.id === m.produto_id) || {};
        const categoriaExibicao = m.produto_categoria || produtoReferencia.categoria || '-';

        tr.innerHTML = `
            <td>${m.produto_name || 'Produto Removido'}</td>
            <td>${categoriaExibicao}</td>
            <td><span class="badge ${isEntrada ? 'badge-in' : 'badge-out'}">${isEntrada ? 'Entrada' : 'Saída'}</span></td>
            <td class="${isEntrada ? 'text-green' : 'text-red'} font-bold">${isEntrada ? '+' : '-'}${m.quantidade}</td>
            <td>${dataFormatada}</td>
        `;
        tbody.appendChild(tr);
    });
}

// VERIFICA ESTOQUE BAIXO E DISPARA NOTIFICAÇÃO
function verificarEstoqueBaixo(produtos) {
    const criticos = produtos.filter(p => {
        const min = p.estoque_minimo || 5;
        return p.estoque_atual <= min;
    });

    if (criticos.length === 0) return;

    // Dispara com delay para não sobrepor
    criticos.forEach((p, index) => {
        setTimeout(() => {
            mostrarNotificacao(p.nome, p.estoque_atual, p.estoque_minimo || 5);
        }, index * 400);
    });
}

// RENDERIZA A NOTIFICAÇÃO FLUTUANTE
function mostrarNotificacao(nomeProduto, qtdAtual, min) {
    let container = document.getElementById('container-notificacoes');
    if (!container) {
        container = document.createElement('div');
        container.id = 'container-notificacoes';
        document.body.appendChild(container);
    }

    const notif = document.createElement('div');
    notif.className = 'notificacao';
    notif.innerHTML = `
        <button class="notificacao-fechar">&times;</button>
        <div class="notificacao-titulo">⚠️ Estoque Baixo!</div>
        <div class="notificacao-texto">
            O produto <strong>${nomeProduto}</strong> atingiu níveis críticos.<br>
            Restam apenas <strong>${qtdAtual}</strong> unidades (Mínimo: ${min}).
        </div>
    `;

    notif.querySelector('.notificacao-fechar').addEventListener('click', () => notif.remove());
    container.appendChild(notif);

    setTimeout(() => {
        if (notif.parentElement) {
            notif.style.opacity    = '0';
            notif.style.transform  = 'translateX(100%)';
            notif.style.transition = 'all 0.4s ease';
            setTimeout(() => notif.remove(), 400);
        }
    }, 7000);
}

// GRÁFICO COM CHART.JS
let chartPizza = null;
let chartBarras = null;

function renderizarGraficos(produtos, movs) {
    Chart.defaults.color       = '#64748b';
    Chart.defaults.font.family = "'Inter', sans-serif";

    // Gráfico 1: Produtos por Categoria (Pizza)
    const ctxCat = document.getElementById('categoriaChart');
    if (ctxCat) {
        const categoriasMap = {};
        produtos.forEach(p => {
            const cat = p.categoria || 'Outros';
            categoriasMap[cat] = (categoriasMap[cat] || 0) + parseInt(p.estoque_atual || 0);
        });

        // Se já existir um gráfico, destrói antes de criar o novo (evita bug de redimensionamento ao navegar)
        if (chartPizza) chartPizza.destroy();

        chartPizza = new Chart(ctxCat, {
            type: 'doughnut',
            data: {
                labels: Object.keys(categoriasMap),
                datasets: [{
                    data: Object.values(categoriasMap),
                    backgroundColor: ['#FF6B00', '#f28cff', '#3B82F6', '#10B981', '#F59E0B'],
                    borderWidth: 0,
                    hoverOffset: 10 
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }

    // Gráfico 2: Movimentação Geral (Barras)
    const ctxMov = document.getElementById('movimentacaoChart');
    if (ctxMov) {
        let totalEntradas = 0;
        let totalSaidas   = 0;

        movs.forEach(m => {
            if (m.tipo === 'entrada') totalEntradas += m.quantidade;
            else totalSaidas += m.quantidade;
        });

        if (chartBarras) chartBarras.destroy();

        chartBarras = new Chart(ctxMov, {
            type: 'bar',
            data: {
                labels: ['Entradas', 'Saídas'],
                datasets: [{
                    label: 'Quantidade Total',
                    data: [totalEntradas, totalSaidas],
                    backgroundColor: ['#10B981', '#EF4444'],
                    borderRadius: 8,
                    barThickness: 40
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, grid: { display: false } },
                    x: { grid: { display: false } }
                },
                plugins: { legend: { display: false } }
            }
        });
    }
}