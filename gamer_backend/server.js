const express = require('express');
const mysql =  require('mysql2/promise');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Configuração da conexão com o MySQL
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

async function testarConexao() {
    try{
        const conexao = await pool.getConnection();
        console.log('Conexão om o banco de dados realizada com sucesso');
        conexao.release();
    } catch (error) {
        console.error('Erro ao conectar com o banco de dados');
        console.error('Motivo do erro:', error.message);
        console.log('O sistema continuará rodndo, mas as requisições retornarão erros de banco offline');
    }
}
testarConexao();

// Rota para listar produtos
app.get('/api/produtos', async (req, res) => {
    try {
        const [linhas] = await pool.query('SELECT * FROM produtos');
        res.json(linhas);
    } catch (error) {
        console.error('Erro ao obter produtos:', error.message);
        res.status(500).json({
            status: 'erro',
            mensagem: 'Banco de dados indisponível ou offline. Tente novamente mais tarde'
        });
    }
});

// Rota de Login 
app.post('/api/login', async (req, res) => {
    const { email, senha } = req.body;
    try {
        const [usuarios] = await pool.query('SELECT id, nome, email, nivel_acesso FROM usuarios WHERE email = ? AND senha = ?', [email, senha]);
        
        if (usuarios.length > 0) {
            res.json({ status: "sucesso", usuario: usuarios[0] });
        } else {
            res.status(401).json({ status: "erro", mensagem: "E-mail ou senha incorretos." });
        }
    } catch (error) {
        res.status(500).json({ status: "erro", mensagem: "Erro no servidor/banco offline." });
    }
});

// Rota de Cadastro de Novo Usuário
app.post('/api/cadastro', async (req, res) => {
    const { nome, email, senha } = req.body;

    if (!nome || !email || !senha) {
        return res.status(400).json({ status: 'erro', mensagem: 'Preencha todos os campos.' });
    }

    if (senha.length < 6) {
        return res.status(400).json({ status: 'erro', mensagem: 'A senha deve ter pelo menos 6 caracteres.' });
    }

    try {
        // Verifica se o e-mail já está em uso
        const [existe] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email]);
        if (existe.length > 0) {
            return res.status(409).json({ status: 'erro', mensagem: 'Este e-mail já está cadastrado.' });
        }

        // Insere o novo usuário — nível padrão: funcionário
        await pool.query(
            'INSERT INTO usuarios (nome, email, senha, nivel_acesso) VALUES (?, ?, ?, ?)',
            [nome, email, senha, 'funcionario']
        );

        res.json({ status: 'sucesso', mensagem: 'Conta criada com sucesso!' });
    } catch (error) {
        console.error('Erro ao cadastrar usuário:', error.message);
        res.status(500).json({ status: 'erro', mensagem: 'Erro no servidor ao criar conta.' });
    }
});

// Rota para listar movimentações
app.get('/api/movimentacoes', async (req, res) => {
    try {
        const querySQL = `SELECT m.id, p.nome AS produto_name, p.categoria AS produto_categoria, m.tipo, m.quantidade, m.data 
            FROM movimentacoes m
            JOIN produtos p ON m.produto_id = p.id
            ORDER BY m.data DESC`;
        const [linhas] = await pool.query(querySQL);
        res.json(linhas);
    } catch (error) {
        console.error('Erro ao buscar movimentações', error.message);
        res.status(500).json({ status: "erro", mensagem: "Erro ao carregar histórico de movimentações." });
    }
});

// Rota para criar uma movimentação (Entrada/Saída) e atualizar o estoque
app.post('/api/movimentacoes', async (req, res) => {
    const { produto_id, tipo, quantidade } = req.body;

    // Validação simples
    if (!produto_id || !tipo || !quantidade) {
        return res.status(400).json({ status: "erro", mensagem: "Dados incompletos." });
    }

    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        // 1Inserir Movimentação
        await conexao.query(
            'INSERT INTO movimentacoes (produto_id, tipo, quantidade) VALUES (?, ?, ?)',
            [produto_id, tipo, quantidade]
        );

        // Calcular o novo estoque do produto, se for entrada soma se for saida subtrai

        const sinal = tipo === 'entrada' ? '+' : '-';
        const queryUpdateStock = `UPDATE produtos SET estoque_atual = estoque_atual ${sinal} ? WHERE id = ?`;
        
        await conexao.query(queryUpdateStock, [quantidade, produto_id]);

        await conexao.commit();
        res.json({ status: "sucesso", mensagem: "Movimentação registrada e stock atualizado!" });

    } catch (error) {
        await conexao.rollback();
        console.error('Erro ao registrar movimentação:', error.message);
        res.status(500).json({ status: "erro", mensagem: "Não foi possível registrar a movimentação. Banco indisponível." });
    } finally {
        conexao.release();
    }
});

// Rota para Criar um Novo Produto (Admin Only no Frontend)
app.post('/api/produtos', async (req, res) => {
    const { nome, categoria, preco, estoque_atual, estoque_minimo } = req.body;
    try {
        const [result] = await pool.query(
            'INSERT INTO produtos (nome, categoria, preco, estoque_atual, estoque_minimo) VALUES (?, ?, ?, ?, ?)',
            [nome, categoria, preco, estoque_atual, estoque_minimo]
        );
        
        // Se já foi criado com estoque inicial, gera um registro no histórico de movimentações
        if (estoque_atual > 0) {
            await pool.query('INSERT INTO movimentacoes (produto_id, tipo, quantidade) VALUES (?, ?, ?)', [result.insertId, 'entrada', estoque_atual]);
        }

        res.json({ status: "sucesso", id: result.insertId });
    } catch (error) {
        res.status(500).json({ status: "erro", mensagem: "Erro ao salvar produto no MySQL." });
    }
});

// Rota para Editar um Produto (Admin Only no Frontend)
app.put('/api/produtos/:id', async (req, res) => {
    const { id } = req.params;
    const { nome, categoria, preco, estoque_atual, estoque_minimo } = req.body;

    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        // Puxa o estoque antigo para ver se o admin alterou a quantidade manualmente pelo modal
        const [pAntigo] = await conexao.query('SELECT estoque_atual FROM produtos WHERE id = ?', [id]);
        const diff = estoque_atual - (pAntigo[0]?.estoque_atual || 0);

        // Atualiza os dados cadastrais
        await conexao.query(
            'UPDATE produtos SET nome = ?, categoria = ?, preco = ?, estoque_atual = ?, estoque_minimo = ? WHERE id = ?',
            [nome, categoria, preco, estoque_atual, estoque_minimo, id]
        );

        // Se houve alteração direta no número do estoque, salva no histórico
        if (diff !== 0) {
            await conexao.query('INSERT INTO movimentacoes (produto_id, tipo, quantidade) VALUES (?, ?, ?)', [id, diff > 0 ? 'entrada' : 'saida', Math.abs(diff)]);
        }

        await conexao.commit();
        res.json({ status: "sucesso" });
    } catch (error) {
        await conexao.rollback();
        res.status(500).json({ status: "erro", mensagem: "Erro ao atualizar produto no MySQL." });
    } finally {
        conexao.release();
    }
});

// Rota para Deletar um Produto (Admin Only no Frontend)
app.delete('/api/produtos/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await pool.query('DELETE FROM produtos WHERE id = ?', [id]);
        res.json({ status: "sucesso", mensagem: "Produto removido com sucesso." });
    } catch (error) {
        res.status(500).json({ status: "erro", mensagem: "Erro ao excluir produto do banco." });
    }
});


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});

