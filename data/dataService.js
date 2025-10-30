const { addDays, format, startOfMonth, endOfMonth, eachDayOfInterval, isWeekend, isFuture } = require('date-fns');

class DataService {
    constructor() {
        this.userData = {
            id: 1,
            name: 'Utilizador Demo',
            email: 'demo@officequest.com',
            totalPoints: 1250,
            level: Math.floor(1250 / 200) + 1,
            joinDate: '2024-01-15'
        };

        this.lastVisit = new Date('2024-10-27'); // 3 dias atrás
        this.attendanceData = this.generateAttendanceData();
        this.challenges = this.generateChallenges();
    }

    // Gerar dados de assiduidade realísticos
    generateAttendanceData() {
        const data = {};
        const startDate = new Date(2024, 0, 1); // Janeiro 2024
        const endDate = new Date(); // Hoje

        const interval = eachDayOfInterval({ start: startDate, end: endDate });

        interval.forEach(date => {
            // Skip weekends
            if (isWeekend(date)) return;

            const dateKey = format(date, 'yyyy-MM-dd');
            const random = Math.random();
            
            // Diferentes padrões baseados no dia da semana
            const dayOfWeek = date.getDay();
            let presentChance = 0.7; // Base 70% chance

            // Segunda e sexta têm menor presença
            if (dayOfWeek === 1 || dayOfWeek === 5) {
                presentChance = 0.6;
            }
            // Terça a quinta têm maior presença
            else if (dayOfWeek >= 2 && dayOfWeek <= 4) {
                presentChance = 0.8;
            }

            if (random < presentChance) {
                data[dateKey] = 'present';
            } else if (random < presentChance + 0.15) {
                data[dateKey] = 'remote';
            } else if (random < presentChance + 0.20) {
                data[dateKey] = 'absent';
            } else if (random < presentChance + 0.25) {
                data[dateKey] = 'vacation';
            } else {
                data[dateKey] = 'sick';
            }
        });

        return data;
    }

    // Gerar desafios dinâmicos
    generateChallenges() {
        return {
            past: [
                {
                    id: 1,
                    title: "Semana do Café",
                    description: "Visita o escritório 3 vezes numa semana",
                    reward: 150,
                    completed: true,
                    completedDate: "2024-10-15",
                    icon: "☕",
                    category: "attendance"
                },
                {
                    id: 2,
                    title: "Colaboração Ativa",
                    description: "Trabalha em equipa durante 2 dias consecutivos",
                    reward: 200,
                    completed: true,
                    completedDate: "2024-10-20",
                    icon: "🤝",
                    category: "social"
                },
                {
                    id: 8,
                    title: "Mentor Semanal",
                    description: "Ajuda 3 colegas durante a semana",
                    reward: 180,
                    completed: true,
                    completedDate: "2024-10-10",
                    icon: "🎓",
                    category: "social"
                }
            ],
            current: [
                {
                    id: 3,
                    title: "Explorador do Escritório",
                    description: "Visita diferentes andares do edifício",
                    reward: 100,
                    progress: 60,
                    maxProgress: 100,
                    daysLeft: 5,
                    icon: "🗺️",
                    category: "exploration"
                },
                {
                    id: 4,
                    title: "Social Butterfly",
                    description: "Conversa com 5 colegas diferentes",
                    reward: 80,
                    progress: 40,
                    maxProgress: 100,
                    daysLeft: 3,
                    icon: "🦋",
                    category: "social"
                },
                {
                    id: 5,
                    title: "Presença Consistente",
                    description: "Vem ao escritório 4 dias esta semana",
                    reward: 250,
                    progress: 75,
                    maxProgress: 100,
                    daysLeft: 2,
                    icon: "📊",
                    category: "attendance"
                },
                {
                    id: 9,
                    title: "Wellness Warrior",
                    description: "Usa as escadas em vez do elevador por 5 dias",
                    reward: 120,
                    progress: 20,
                    maxProgress: 100,
                    daysLeft: 4,
                    icon: "🏃‍♂️",
                    category: "health"
                }
            ],
            future: [
                {
                    id: 6,
                    title: "Mestre da Networking",
                    description: "Participa em 3 eventos sociais do escritório",
                    reward: 300,
                    startsIn: 7,
                    icon: "🌟",
                    category: "social",
                    startDate: "2024-11-06"
                },
                {
                    id: 7,
                    title: "Eco Warrior",
                    description: "Usa transportes sustentáveis por uma semana",
                    reward: 120,
                    startsIn: 10,
                    icon: "🌱",
                    category: "sustainability",
                    startDate: "2024-11-09"
                },
                {
                    id: 10,
                    title: "Innovation Champion",
                    description: "Submete 2 ideias de melhoria para o escritório",
                    reward: 200,
                    startsIn: 14,
                    icon: "💡",
                    category: "innovation",
                    startDate: "2024-11-13"
                }
            ]
        };
    }

    // Obter estatísticas do dashboard
    getDashboardStats() {
        const now = new Date();
        const thisMonth = format(now, 'yyyy-MM');
        const monthlyPoints = this.calculateMonthlyPoints(thisMonth);
        const daysSinceLastVisit = Math.floor((now - this.lastVisit) / (1000 * 60 * 60 * 24));

        return {
            user: this.userData,
            points: {
                total: this.userData.totalPoints,
                monthly: monthlyPoints,
                level: this.userData.level,
                pointsToNextLevel: (this.userData.level * 200) - this.userData.totalPoints,
                progressPercentage: ((this.userData.totalPoints % 200) / 200) * 100
            },
            lastVisit: {
                date: format(this.lastVisit, 'yyyy-MM-dd'),
                daysAgo: daysSinceLastVisit,
                status: this.getLastVisitStatus(daysSinceLastVisit)
            },
            currentDate: {
                date: format(now, 'yyyy-MM-dd'),
                formatted: format(now, 'EEEE, d MMMM yyyy'),
                time: format(now, 'HH:mm')
            },
            challenges: this.challenges
        };
    }

    // Calcular pontos do mês
    calculateMonthlyPoints(monthKey) {
        // Simular pontos baseados na assiduidade
        const monthData = this.getMonthlyAttendance(monthKey);
        let points = 0;
        
        Object.values(monthData).forEach(status => {
            switch (status) {
                case 'present': points += 20; break;
                case 'remote': points += 10; break;
                default: break;
            }
        });

        return points;
    }

    // Status da última visita
    getLastVisitStatus(days) {
        if (days <= 1) return 'excellent';
        if (days <= 3) return 'good';
        if (days <= 7) return 'warning';
        return 'danger';
    }

    // Obter desafios
    getChallenges() {
        return this.challenges;
    }

    // Obter dados de assiduidade mensal
    getMonthlyAttendance(year, month) {
        const monthKey = `${year}-${String(month).padStart(2, '0')}`;
        const filteredData = {};

        Object.keys(this.attendanceData).forEach(date => {
            if (date.startsWith(monthKey)) {
                filteredData[date] = this.attendanceData[date];
            }
        });

        return filteredData;
    }

    // Calcular estatísticas mensais
    calculateMonthlyStats(year, month) {
        const monthData = this.getMonthlyAttendance(year, month);
        const firstDay = new Date(year, month - 1, 1);
        const lastDay = endOfMonth(firstDay);
        const today = new Date();
        
        let workDays = 0;
        let presentDays = 0;
        let remoteDays = 0;
        let absentDays = 0;
        let vacationDays = 0;
        let sickDays = 0;

        const interval = eachDayOfInterval({ start: firstDay, end: lastDay });
        
        interval.forEach(date => {
            // Skip weekends and future dates
            if (isWeekend(date) || isFuture(date)) return;

            workDays++;
            const dateKey = format(date, 'yyyy-MM-dd');
            const status = monthData[dateKey];

            switch (status) {
                case 'present': presentDays++; break;
                case 'remote': remoteDays++; break;
                case 'absent': absentDays++; break;
                case 'vacation': vacationDays++; break;
                case 'sick': sickDays++; break;
                default: break;
            }
        });

        const attendanceRate = workDays > 0 ? ((presentDays + remoteDays) / workDays * 100) : 0;
        const officeRate = workDays > 0 ? (presentDays / workDays * 100) : 0;

        return {
            workDays,
            presentDays,
            remoteDays,
            absentDays,
            vacationDays,
            sickDays,
            attendanceRate: Math.round(attendanceRate * 10) / 10,
            officeRate: Math.round(officeRate * 10) / 10
        };
    }

    // Simular progresso de desafio
    updateChallengeProgress(challengeId, increment = 10) {
        const currentChallenge = this.challenges.current.find(c => c.id === challengeId);
        if (currentChallenge && currentChallenge.progress < currentChallenge.maxProgress) {
            currentChallenge.progress = Math.min(currentChallenge.progress + increment, currentChallenge.maxProgress);
            
            if (currentChallenge.progress === currentChallenge.maxProgress) {
                // Mover para completados
                currentChallenge.completed = true;
                currentChallenge.completedDate = format(new Date(), 'yyyy-MM-dd');
                
                // Remover dos atuais e adicionar aos passados
                this.challenges.current = this.challenges.current.filter(c => c.id !== challengeId);
                this.challenges.past.unshift(currentChallenge);
                
                // Adicionar pontos ao usuário
                this.userData.totalPoints += currentChallenge.reward;
                this.userData.level = Math.floor(this.userData.totalPoints / 200) + 1;
            }
        }
        
        return currentChallenge;
    }
}

module.exports = new DataService();