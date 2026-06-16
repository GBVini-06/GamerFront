CREATE DATABASE gamerdb;

USE gamerdb;


CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    senha VARCHAR(255) NOT NULL,
    nivel_acesso ENUM('admin', 'funcionario') DEFAULT 'funcionario'
);

-- Tabela de Produtos
CREATE TABLE produtos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    categoria VARCHAR(100) NOT NULL,
    preco DECIMAL(10,2) NOT NULL,
    estoque_atual INT NOT NULL DEFAULT 0,
    estoque_minimo INT NOT NULL DEFAULT 5
);

-- Tabela de Movimentações
CREATE TABLE movimentacoes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    produto_id INT NOT NULL,
    tipo ENUM('entrada', 'saida') NOT NULL,
    quantidade INT NOT NULL,
    data DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE
);

-- Inserindo os dados

INSERT INTO usuarios (nome, email, senha, nivel_acesso) VALUES
('Lucas', 'lucas@front.com', '123456', 'funcionario'),
('Maria Silva', 'maria@front.com', '654321', 'funcionario'),
('Administrador', 'admin@front.com', 'admin', 'admin');

-- Inserindo os 20 Produtos Gamers
INSERT INTO produtos (nome, categoria, preco, estoque_atual, estoque_minimo) VALUES
('Mouse Logitech G Pro X Superlight 2', 'Periféricos', 699.90, 18, 5),
('Teclado Mecânico HyperX Alloy Origins', 'Periféricos', 499.90, 6, 3),
('Headset Razer BlackShark V2 Pro', 'Periféricos', 799.90, 25, 8),
('Monitor LG UltraGear 27" 144Hz', 'Hardware', 1899.00, 4, 5),
('Placa de Vídeo RTX 4060 8GB', 'Hardware', 2599.00, 3, 2),
('Cadeira Gamer DXRacer Formula', 'Acessórios Gamer', 1299.00, 40, 10),
('SSD NVMe Kingston 1TB', 'Hardware', 299.00, 2, 5),
('PlayStation 5 Slim Disc Edition', 'Consoles', 3499.00, 5, 2),
('Controle Xbox Series X Sem Fio', 'Consoles', 399.90, 12, 4),
('Nintendo Switch OLED', 'Consoles', 2699.00, 0, 3),
('Mousepad XL Razer Gigantus V2', 'Periféricos', 149.90, 60, 15),
('Memória RAM Corsair Vengeance 16GB DDR5', 'Hardware', 399.90, 22, 6),
('Webcam Logitech C920 HD Pro', 'Periféricos', 349.90, 35, 10),
('Microfone Blue Yeti USB', 'Periféricos', 799.00, 15, 5),
('Suporte para Headset com USB Hub', 'Acessórios Gamer', 159.90, 14, 5),
('Gabinete Gamer NZXT H510 ATX', 'Hardware', 599.90, 19, 5),
('Jogo Spider-Man 2 PS5', 'Consoles', 299.90, 1, 2),
('LED Strip RGB para PC 2m', 'Acessórios Gamer', 79.90, 28, 5),
('Controle DualSense PS5 Midnight Black', 'Consoles', 449.00, 7, 3),
('Hub USB-C 7 em 1 para Gaming', 'Acessórios Gamer', 199.90, 30, 10);

-- Inserindo as 10 Movimentações Retroativas e Atuais
INSERT INTO movimentacoes (produto_id, tipo, quantidade, data) VALUES
-- Movimentações de 3 dias atrás
((SELECT id FROM produtos WHERE nome = 'Mouse Logitech G Pro X Superlight 2' LIMIT 1), 'entrada', 12, DATE_SUB(NOW(), INTERVAL 3 DAY)),
((SELECT id FROM produtos WHERE nome = 'Mousepad XL Razer Gigantus V2' LIMIT 1), 'entrada', 30, DATE_SUB(NOW(), INTERVAL 3 DAY)),

-- Movimentações de 2 dias atrás
((SELECT id FROM produtos WHERE nome = 'Teclado Mecânico HyperX Alloy Origins' LIMIT 1), 'saida', 2, DATE_SUB(NOW(), INTERVAL 2 DAY)),
((SELECT id FROM produtos WHERE nome = 'Monitor LG UltraGear 27" 144Hz' LIMIT 1), 'saida', 3, DATE_SUB(NOW(), INTERVAL 2 DAY)),

-- Movimentações de Ontem
((SELECT id FROM produtos WHERE nome = 'Nintendo Switch OLED' LIMIT 1), 'saida', 4, DATE_SUB(NOW(), INTERVAL 1 DAY)),
((SELECT id FROM produtos WHERE nome = 'SSD NVMe Kingston 1TB' LIMIT 1), 'saida', 5, DATE_SUB(NOW(), INTERVAL 1 DAY)),
((SELECT id FROM produtos WHERE nome = 'Memória RAM Corsair Vengeance 16GB DDR5' LIMIT 1), 'entrada', 10, DATE_SUB(NOW(), INTERVAL 1 DAY)),

-- Movimentações de Hoje
((SELECT id FROM produtos WHERE nome = 'Controle Xbox Series X Sem Fio' LIMIT 1), 'saida', 4, NOW()),
((SELECT id FROM produtos WHERE nome = 'Jogo Spider-Man 2 PS5' LIMIT 1), 'saida', 1, NOW()),
((SELECT id FROM produtos WHERE nome = 'Webcam Logitech C920 HD Pro' LIMIT 1), 'entrada', 15, NOW());
