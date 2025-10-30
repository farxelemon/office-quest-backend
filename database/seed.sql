-- Dados iniciais para a base de dados OfficeQuest

-- Inserir utilizador demo
INSERT OR REPLACE INTO users (id, name, email, total_points, level, join_date, last_visit_date) 
VALUES (1, 'Utilizador Demo', 'demo@officequest.com', 1250, 7, '2024-01-15', '2024-10-27');

-- Inserir categorias de desafios
INSERT OR REPLACE INTO challenge_categories (id, name, description) VALUES
(1, 'attendance', 'Desafios relacionados com assiduidade'),
(2, 'social', 'Desafios de interação social'),
(3, 'exploration', 'Desafios de exploração do escritório'),
(4, 'health', 'Desafios de bem-estar e saúde'),
(5, 'sustainability', 'Desafios de sustentabilidade'),
(6, 'innovation', 'Desafios de inovação e criatividade');

-- Inserir desafios passados
INSERT OR REPLACE INTO challenges (id, title, description, category_id, reward_points, icon, status, start_date, end_date) VALUES
(1, 'Semana do Café', 'Visita o escritório 3 vezes numa semana', 1, 150, '☕', 'past', '2024-10-08', '2024-10-15'),
(2, 'Colaboração Ativa', 'Trabalha em equipa durante 2 dias consecutivos', 2, 200, '🤝', 'past', '2024-10-13', '2024-10-20'),
(8, 'Mentor Semanal', 'Ajuda 3 colegas durante a semana', 2, 180, '🎓', 'past', '2024-10-03', '2024-10-10');

-- Inserir desafios atuais
INSERT OR REPLACE INTO challenges (id, title, description, category_id, reward_points, icon, status, start_date, end_date) VALUES
(3, 'Explorador do Escritório', 'Visita diferentes andares do edifício', 3, 100, '🗺️', 'current', '2024-10-25', '2024-11-01'),
(4, 'Social Butterfly', 'Conversa com 5 colegas diferentes', 2, 80, '🦋', 'current', '2024-10-27', '2024-11-03'),
(5, 'Presença Consistente', 'Vem ao escritório 4 dias esta semana', 1, 250, '📊', 'current', '2024-10-28', '2024-11-01'),
(9, 'Wellness Warrior', 'Usa as escadas em vez do elevador por 5 dias', 4, 120, '🏃‍♂️', 'current', '2024-10-26', '2024-11-02');

-- Inserir desafios futuros
INSERT OR REPLACE INTO challenges (id, title, description, category_id, reward_points, icon, status, start_date, end_date) VALUES
(6, 'Mestre da Networking', 'Participa em 3 eventos sociais do escritório', 2, 300, '🌟', 'future', '2024-11-06', '2024-11-13'),
(7, 'Eco Warrior', 'Usa transportes sustentáveis por uma semana', 5, 120, '🌱', 'future', '2024-11-09', '2024-11-16'),
(10, 'Innovation Champion', 'Submete 2 ideias de melhoria para o escritório', 6, 200, '💡', 'future', '2024-11-13', '2024-11-20');

-- Inserir progresso do utilizador nos desafios passados
INSERT OR REPLACE INTO user_challenges (user_id, challenge_id, progress, completed, completed_date, points_earned) VALUES
(1, 1, 100, 1, '2024-10-15', 150),
(1, 2, 100, 1, '2024-10-20', 200),
(1, 8, 100, 1, '2024-10-10', 180);

-- Inserir progresso do utilizador nos desafios atuais
INSERT OR REPLACE INTO user_challenges (user_id, challenge_id, progress, completed) VALUES
(1, 3, 60, 0),
(1, 4, 40, 0),
(1, 5, 75, 0),
(1, 9, 20, 0);

-- Inserir configurações do sistema
INSERT OR REPLACE INTO system_settings (setting_key, setting_value, description) VALUES
('points_per_attendance', '20', 'Pontos ganhos por dia de presença no escritório'),
('points_per_remote', '10', 'Pontos ganhos por dia de trabalho remoto'),
('level_points_multiplier', '200', 'Pontos necessários por nível (nível * 200)'),
('max_future_year', '1', 'Anos máximos no futuro para consulta de dados'),
('app_version', '1.0.0', 'Versão atual da aplicação');