const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class DatabaseService {
    constructor() {
        this.dbPath = path.join(__dirname, '..', 'database', 'office_quest.db');
        this.db = null;
        this.init();
    }

    // Inicializar base de dados
    async init() {
        try {
            // Criar diretório database se não existir
            const dbDir = path.dirname(this.dbPath);
            if (!fs.existsSync(dbDir)) {
                fs.mkdirSync(dbDir, { recursive: true });
            }

            // Conectar à base de dados
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    console.error('❌ Erro ao conectar à base de dados:', err.message);
                } else {
                    console.log('✅ Conectado à base de dados SQLite');
                    this.setupDatabase();
                }
            });
        } catch (error) {
            console.error('❌ Erro na inicialização da base de dados:', error);
        }
    }

    // Configurar base de dados (criar tabelas e dados iniciais)
    async setupDatabase() {
        try {
            // Ler e executar schema
            const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
            const schema = fs.readFileSync(schemaPath, 'utf8');
            
            this.db.exec(schema, (err) => {
                if (err) {
                    console.error('❌ Erro ao criar schema:', err.message);
                } else {
                    console.log('✅ Schema da base de dados criado');
                    this.seedDatabase();
                }
            });
        } catch (error) {
            console.error('❌ Erro ao configurar base de dados:', error);
        }
    }

    // Popular base de dados com dados iniciais
    async seedDatabase() {
        try {
            // Verificar se já existem dados
            this.db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
                if (err) {
                    console.error('❌ Erro ao verificar dados existentes:', err.message);
                    return;
                }

                if (row.count === 0) {
                    // Ler e executar dados iniciais
                    const seedPath = path.join(__dirname, '..', 'database', 'seed.sql');
                    const seedData = fs.readFileSync(seedPath, 'utf8');
                    
                    this.db.exec(seedData, (err) => {
                        if (err) {
                            console.error('❌ Erro ao popular base de dados:', err.message);
                        } else {
                            console.log('✅ Base de dados populada com dados iniciais');
                            this.generateAttendanceData();
                        }
                    });
                } else {
                    console.log('✅ Base de dados já contém dados');
                }
            });
        } catch (error) {
            console.error('❌ Erro ao popular base de dados:', error);
        }
    }

    // Gerar dados de assiduidade realísticos
    async generateAttendanceData() {
        const startDate = new Date('2024-01-01');
        const endDate = new Date();
        const userId = 1;

        console.log('🔄 Gerando dados de assiduidade...');

        for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
            const dayOfWeek = date.getDay();
            
            // Skip weekends
            if (dayOfWeek === 0 || dayOfWeek === 6) continue;

            const dateStr = date.toISOString().split('T')[0];
            
            // Verificar se já existe registo para esta data
            await new Promise((resolve) => {
                this.db.get(
                    "SELECT id FROM attendance WHERE user_id = ? AND attendance_date = ?",
                    [userId, dateStr],
                    (err, row) => {
                        if (err || row) {
                            resolve();
                            return;
                        }

                        // Simular diferentes tipos de presença
                        const random = Math.random();
                        let status;
                        let points = 0;

                        // Diferentes padrões baseados no dia da semana
                        let presentChance = 0.7; // Base 70%
                        
                        if (dayOfWeek === 1 || dayOfWeek === 5) {
                            presentChance = 0.6; // Segunda e sexta menor presença
                        } else if (dayOfWeek >= 2 && dayOfWeek <= 4) {
                            presentChance = 0.8; // Terça a quinta maior presença
                        }

                        if (random < presentChance) {
                            status = 'present';
                            points = 20;
                        } else if (random < presentChance + 0.15) {
                            status = 'remote';
                            points = 10;
                        } else if (random < presentChance + 0.20) {
                            status = 'absent';
                            points = 0;
                        } else if (random < presentChance + 0.25) {
                            status = 'vacation';
                            points = 0;
                        } else {
                            status = 'sick';
                            points = 0;
                        }

                        // Inserir registo de assiduidade
                        this.db.run(
                            "INSERT INTO attendance (user_id, attendance_date, status, points_earned) VALUES (?, ?, ?, ?)",
                            [userId, dateStr, status, points],
                            function(err) {
                                if (err) {
                                    console.error('Erro ao inserir assiduidade:', err.message);
                                }
                                resolve();
                            }
                        );
                    }
                );
            });
        }

        console.log('✅ Dados de assiduidade gerados');
    }

    // Executar query com promise
    query(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    // Executar query que retorna uma linha
    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    // Executar query de inserção/atualização
    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ id: this.lastID, changes: this.changes });
                }
            });
        });
    }

    // Obter estatísticas do dashboard
    async getDashboardStats(userId = 1) {
        try {
            // Obter dados do utilizador
            const user = await this.get(
                "SELECT * FROM users WHERE id = ?", 
                [userId]
            );

            if (!user) {
                throw new Error('Utilizador não encontrado');
            }

            // Calcular pontos mensais
            const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
            const monthlyPoints = await this.get(`
                SELECT COALESCE(SUM(points_earned), 0) as total 
                FROM attendance 
                WHERE user_id = ? AND attendance_date LIKE ?
            `, [userId, `${currentMonth}%`]);

            // Calcular dias desde última visita
            const lastVisit = user.last_visit_date ? new Date(user.last_visit_date) : new Date('2024-10-27');
            const daysSinceLastVisit = Math.floor((new Date() - lastVisit) / (1000 * 60 * 60 * 24));

            // Obter desafios
            const challenges = await this.getChallenges(userId);

            return {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    totalPoints: user.total_points,
                    level: user.level,
                    joinDate: user.join_date
                },
                points: {
                    total: user.total_points,
                    monthly: monthlyPoints.total,
                    level: user.level,
                    pointsToNextLevel: (user.level * 200) - user.total_points,
                    progressPercentage: ((user.total_points % 200) / 200) * 100
                },
                lastVisit: {
                    date: user.last_visit_date,
                    daysAgo: daysSinceLastVisit,
                    status: this.getLastVisitStatus(daysSinceLastVisit)
                },
                currentDate: {
                    date: new Date().toISOString().split('T')[0],
                    formatted: new Date().toLocaleDateString('pt-PT', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                    }),
                    time: new Date().toLocaleTimeString('pt-PT', {
                        hour: '2-digit',
                        minute: '2-digit'
                    })
                },
                challenges
            };
        } catch (error) {
            console.error('Erro ao obter stats do dashboard:', error);
            throw error;
        }
    }

    // Obter desafios do utilizador
    async getChallenges(userId = 1) {
        try {
            const query = `
                SELECT 
                    c.*,
                    cc.name as category_name,
                    uc.progress,
                    uc.completed,
                    uc.completed_date,
                    uc.points_earned as user_points_earned
                FROM challenges c
                LEFT JOIN challenge_categories cc ON c.category_id = cc.id
                LEFT JOIN user_challenges uc ON c.id = uc.challenge_id AND uc.user_id = ?
                ORDER BY 
                    CASE c.status 
                        WHEN 'current' THEN 1 
                        WHEN 'future' THEN 2 
                        WHEN 'past' THEN 3 
                    END,
                    c.start_date DESC
            `;

            const allChallenges = await this.query(query, [userId]);
            
            const challenges = {
                past: [],
                current: [],
                future: []
            };

            allChallenges.forEach(challenge => {
                const challengeData = {
                    id: challenge.id,
                    title: challenge.title,
                    description: challenge.description,
                    reward: challenge.reward_points,
                    icon: challenge.icon,
                    category: challenge.category_name
                };

                if (challenge.status === 'past') {
                    challengeData.completed = true;
                    challengeData.completedDate = challenge.completed_date || challenge.end_date;
                } else if (challenge.status === 'current') {
                    challengeData.progress = challenge.progress || 0;
                    challengeData.maxProgress = challenge.max_progress;
                    const endDate = new Date(challenge.end_date);
                    const today = new Date();
                    challengeData.daysLeft = Math.max(0, Math.ceil((endDate - today) / (1000 * 60 * 60 * 24)));
                } else if (challenge.status === 'future') {
                    const startDate = new Date(challenge.start_date);
                    const today = new Date();
                    challengeData.startsIn = Math.max(0, Math.ceil((startDate - today) / (1000 * 60 * 60 * 24)));
                    challengeData.startDate = challenge.start_date;
                }

                challenges[challenge.status].push(challengeData);
            });

            return challenges;
        } catch (error) {
            console.error('Erro ao obter desafios:', error);
            throw error;
        }
    }

    // Obter dados de assiduidade mensal
    async getMonthlyAttendance(year, month, userId = 1) {
        try {
            const monthStr = `${year}-${String(month).padStart(2, '0')}`;
            
            const attendance = await this.query(`
                SELECT attendance_date, status 
                FROM attendance 
                WHERE user_id = ? AND attendance_date LIKE ?
                ORDER BY attendance_date
            `, [userId, `${monthStr}%`]);

            const attendanceMap = {};
            attendance.forEach(record => {
                attendanceMap[record.attendance_date] = record.status;
            });

            // Calcular estatísticas
            const stats = await this.calculateMonthlyStats(year, month, userId);

            return {
                year,
                month,
                attendance: attendanceMap,
                statistics: stats,
                monthName: new Date(year, month - 1).toLocaleDateString('pt-PT', {
                    month: 'long',
                    year: 'numeric'
                })
            };
        } catch (error) {
            console.error('Erro ao obter assiduidade mensal:', error);
            throw error;
        }
    }

    // Calcular estatísticas mensais
    async calculateMonthlyStats(year, month, userId = 1) {
        try {
            const monthStr = `${year}-${String(month).padStart(2, '0')}`;
            
            const stats = await this.get(`
                SELECT 
                    COUNT(*) as workDays,
                    SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as presentDays,
                    SUM(CASE WHEN status = 'remote' THEN 1 ELSE 0 END) as remoteDays,
                    SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absentDays,
                    SUM(CASE WHEN status = 'vacation' THEN 1 ELSE 0 END) as vacationDays,
                    SUM(CASE WHEN status = 'sick' THEN 1 ELSE 0 END) as sickDays,
                    SUM(points_earned) as totalPointsEarned
                FROM attendance 
                WHERE user_id = ? AND attendance_date LIKE ? AND attendance_date <= date('now')
            `, [userId, `${monthStr}%`]);

            const workDays = stats.workDays || 0;
            const presentDays = stats.presentDays || 0;
            const remoteDays = stats.remoteDays || 0;

            const attendanceRate = workDays > 0 ? 
                Math.round(((presentDays + remoteDays) / workDays * 100) * 10) / 10 : 0;
            const officeRate = workDays > 0 ? 
                Math.round((presentDays / workDays * 100) * 10) / 10 : 0;

            return {
                workDays,
                presentDays: stats.presentDays || 0,
                remoteDays: stats.remoteDays || 0,
                absentDays: stats.absentDays || 0,
                vacationDays: stats.vacationDays || 0,
                sickDays: stats.sickDays || 0,
                attendanceRate,
                officeRate,
                totalPointsEarned: stats.totalPointsEarned || 0
            };
        } catch (error) {
            console.error('Erro ao calcular estatísticas mensais:', error);
            throw error;
        }
    }

    // Determinar status da última visita
    getLastVisitStatus(days) {
        if (days <= 1) return 'excellent';
        if (days <= 3) return 'good';
        if (days <= 7) return 'warning';
        return 'danger';
    }

    // Fechar conexão
    close() {
        if (this.db) {
            this.db.close((err) => {
                if (err) {
                    console.error('❌ Erro ao fechar base de dados:', err.message);
                } else {
                    console.log('✅ Base de dados fechada');
                }
            });
        }
    }
}

module.exports = new DatabaseService();