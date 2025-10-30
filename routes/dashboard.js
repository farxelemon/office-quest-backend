const express = require('express');
const router = express.Router();
const databaseService = require('../data/databaseService');
const { rateLimitGeneral } = require('../middleware/auth');

// Factory function para criar rotas dashboard
const createDashboardRoutes = (authMiddleware) => {
    // Aplicar rate limiting e autenticação a todas as rotas
    router.use(rateLimitGeneral);
    router.use(authMiddleware.authenticateToken);

// GET /api/dashboard/stats - Estatísticas do dashboard
router.get('/stats', async (req, res) => {
    try {
        const userId = req.user.id;
        const stats = await databaseService.getDashboardStats(userId);
        res.json({
            success: true,
            data: stats,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch dashboard statistics',
            message: error.message
        });
    }
});

// GET /api/dashboard/challenges - Desafios do usuário
router.get('/challenges', async (req, res) => {
    try {
        const userId = req.user.id;
        const challenges = await databaseService.getChallenges(userId);
        res.json({
            success: true,
            data: challenges,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching challenges:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch challenges',
            message: error.message
        });
    }
});

// POST /api/dashboard/challenges/:id/progress - Atualizar progresso de desafio
router.post('/challenges/:id/progress', (req, res) => {
    try {
        const challengeId = parseInt(req.params.id);
        const { increment = 10 } = req.body;
        
        const updatedChallenge = dataService.updateChallengeProgress(challengeId, increment);
        
        if (!updatedChallenge) {
            return res.status(404).json({
                success: false,
                error: 'Challenge not found'
            });
        }

        res.json({
            success: true,
            data: {
                challenge: updatedChallenge,
                message: updatedChallenge.completed ? 'Challenge completed!' : 'Progress updated'
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error updating challenge progress:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update challenge progress',
            message: error.message
        });
    }
});

// GET /api/dashboard/user - Informações do usuário
router.get('/user', (req, res) => {
    try {
        const stats = dataService.getDashboardStats();
        res.json({
            success: true,
            data: {
                user: stats.user,
                points: stats.points,
                lastVisit: stats.lastVisit
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching user data:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch user data',
            message: error.message
        });
    }
});

// POST /api/dashboard/checkin - Registrar check-in no escritório
router.post('/checkin', (req, res) => {
    try {
        const today = new Date();
        const todayKey = today.toISOString().split('T')[0];
        
        // Atualizar última visita
        dataService.lastVisit = today;
        
        // Registrar presença hoje (se for dia de trabalho)
        const dayOfWeek = today.getDay();
        if (dayOfWeek >= 1 && dayOfWeek <= 5) { // Segunda a Sexta
            dataService.attendanceData[todayKey] = 'present';
            
            // Adicionar pontos por check-in
            dataService.userData.totalPoints += 20;
            dataService.userData.level = Math.floor(dataService.userData.totalPoints / 200) + 1;
        }

        res.json({
            success: true,
            data: {
                message: 'Check-in realizado com sucesso!',
                points: dataService.userData.totalPoints,
                level: dataService.userData.level,
                date: todayKey
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error processing checkin:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to process check-in',
            message: error.message
        });
    }
});

    return router;
};

module.exports = createDashboardRoutes;