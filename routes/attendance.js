const express = require('express');
const router = express.Router();
const databaseService = require('../data/databaseService');
const { rateLimitGeneral } = require('../middleware/auth');

// Factory function para criar rotas attendance
const createAttendanceRoutes = (authMiddleware) => {
    // Aplicar rate limiting e autenticação a todas as rotas
    router.use(rateLimitGeneral);
    router.use(authMiddleware.authenticateToken);

// GET /api/attendance/:year/:month - Dados de assiduidade mensal
router.get('/:year/:month', async (req, res) => {
    try {
        const year = parseInt(req.params.year);
        const month = parseInt(req.params.month);
        
        // Validar parâmetros
        if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
            return res.status(400).json({
                success: false,
                error: 'Invalid year or month parameters',
                message: 'Year must be a valid number and month must be between 1-12'
            });
        }

        // Verificar se não é muito no futuro (máximo 1 ano à frente)
        const currentYear = new Date().getFullYear();
        if (year > currentYear + 1) {
            return res.status(400).json({
                success: false,
                error: 'Invalid year parameter',
                message: 'Cannot fetch data for years too far in the future'
            });
        }

        const userId = req.user.id;
        const monthlyData = await databaseService.getMonthlyAttendance(year, month, userId);

        res.json({
            success: true,
            data: monthlyData,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching attendance data:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch attendance data',
            message: error.message
        });
    }
});

// GET /api/attendance/stats/:year - Estatísticas anuais
router.get('/stats/:year', (req, res) => {
    try {
        const year = parseInt(req.params.year);
        
        if (isNaN(year)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid year parameter'
            });
        }

        const yearlyStats = [];
        const currentDate = new Date();
        const maxMonth = year === currentDate.getFullYear() ? currentDate.getMonth() + 1 : 12;

        // Calcular estatísticas para cada mês do ano
        for (let month = 1; month <= maxMonth; month++) {
            const monthStats = dataService.calculateMonthlyStats(year, month);
            yearlyStats.push({
                month,
                monthName: new Date(year, month - 1).toLocaleDateString('pt-PT', { month: 'long' }),
                ...monthStats
            });
        }

        // Calcular totais anuais
        const yearTotals = yearlyStats.reduce((totals, month) => {
            totals.workDays += month.workDays;
            totals.presentDays += month.presentDays;
            totals.remoteDays += month.remoteDays;
            totals.absentDays += month.absentDays;
            totals.vacationDays += month.vacationDays;
            totals.sickDays += month.sickDays;
            return totals;
        }, {
            workDays: 0,
            presentDays: 0,
            remoteDays: 0,
            absentDays: 0,
            vacationDays: 0,
            sickDays: 0
        });

        // Calcular percentagens anuais
        yearTotals.attendanceRate = yearTotals.workDays > 0 ? 
            Math.round(((yearTotals.presentDays + yearTotals.remoteDays) / yearTotals.workDays * 100) * 10) / 10 : 0;
        yearTotals.officeRate = yearTotals.workDays > 0 ? 
            Math.round((yearTotals.presentDays / yearTotals.workDays * 100) * 10) / 10 : 0;

        res.json({
            success: true,
            data: {
                year,
                monthlyStats: yearlyStats,
                yearlyTotals: yearTotals,
                totalMonths: maxMonth
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching yearly stats:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch yearly statistics',
            message: error.message
        });
    }
});

// POST /api/attendance/:year/:month/:day - Registrar/atualizar assiduidade de um dia específico
router.post('/:year/:month/:day', (req, res) => {
    try {
        const year = parseInt(req.params.year);
        const month = parseInt(req.params.month);
        const day = parseInt(req.params.day);
        const { status } = req.body;

        // Validar parâmetros
        if (isNaN(year) || isNaN(month) || isNaN(day) || month < 1 || month > 12 || day < 1 || day > 31) {
            return res.status(400).json({
                success: false,
                error: 'Invalid date parameters'
            });
        }

        // Validar status
        const validStatuses = ['present', 'absent', 'remote', 'vacation', 'sick'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid status',
                message: `Status must be one of: ${validStatuses.join(', ')}`
            });
        }

        // Criar chave da data
        const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        // Verificar se a data é válida
        const date = new Date(year, month - 1, day);
        if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
            return res.status(400).json({
                success: false,
                error: 'Invalid date'
            });
        }

        // Verificar se não é fim de semana
        const dayOfWeek = date.getDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) {
            return res.status(400).json({
                success: false,
                error: 'Cannot set attendance for weekends'
            });
        }

        // Atualizar os dados
        const previousStatus = dataService.attendanceData[dateKey];
        dataService.attendanceData[dateKey] = status;

        res.json({
            success: true,
            data: {
                date: dateKey,
                previousStatus,
                newStatus: status,
                message: `Attendance updated for ${dateKey}`
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error updating attendance:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update attendance',
            message: error.message
        });
    }
});

// GET /api/attendance/summary - Resumo geral de assiduidade
router.get('/summary', (req, res) => {
    try {
        const currentYear = new Date().getFullYear();
        const currentMonth = new Date().getMonth() + 1;
        
        // Estatísticas do mês atual
        const currentMonthStats = dataService.calculateMonthlyStats(currentYear, currentMonth);
        
        // Estatísticas do mês anterior
        const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
        const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
        const previousMonthStats = dataService.calculateMonthlyStats(prevYear, prevMonth);
        
        // Calcular trends
        const attendanceTrend = currentMonthStats.attendanceRate - previousMonthStats.attendanceRate;
        const officeTrend = currentMonthStats.officeRate - previousMonthStats.officeRate;

        res.json({
            success: true,
            data: {
                currentMonth: {
                    year: currentYear,
                    month: currentMonth,
                    ...currentMonthStats
                },
                previousMonth: {
                    year: prevYear,
                    month: prevMonth,
                    ...previousMonthStats
                },
                trends: {
                    attendance: {
                        value: Math.round(attendanceTrend * 10) / 10,
                        direction: attendanceTrend > 0 ? 'up' : attendanceTrend < 0 ? 'down' : 'stable'
                    },
                    office: {
                        value: Math.round(officeTrend * 10) / 10,
                        direction: officeTrend > 0 ? 'up' : officeTrend < 0 ? 'down' : 'stable'
                    }
                }
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching attendance summary:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch attendance summary',
            message: error.message
        });
    }
});

    return router;
};

module.exports = createAttendanceRoutes;