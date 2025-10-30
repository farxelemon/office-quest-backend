const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();

// Rate limiting para autenticação
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 5, // máximo 5 tentativas por IP
    message: {
        success: false,
        error: 'Demasiadas tentativas de login. Tente novamente em 15 minutos.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hora
    max: 3, // máximo 3 registos por IP por hora
    message: {
        success: false,
        error: 'Demasiados registos. Tente novamente numa hora.'
    }
});

function createAuthRoutes(authService) {
    // POST /api/auth/register - Registar novo utilizador
    router.post('/register', registerLimiter, async (req, res) => {
        try {
            const { name, email, password, confirmPassword } = req.body;

            // Validações básicas
            if (!name || !email || !password || !confirmPassword) {
                return res.status(400).json({
                    success: false,
                    error: 'Todos os campos são obrigatórios'
                });
            }

            if (password !== confirmPassword) {
                return res.status(400).json({
                    success: false,
                    error: 'As passwords não coincidem'
                });
            }

            if (password.length < 8) {
                return res.status(400).json({
                    success: false,
                    error: 'Password deve ter pelo menos 8 caracteres'
                });
            }

            // Validar email format
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                return res.status(400).json({
                    success: false,
                    error: 'Email inválido'
                });
            }

            const result = await authService.register({
                name: name.trim(),
                email: email.toLowerCase().trim(),
                password
            });

            res.status(201).json({
                success: true,
                data: result,
                message: 'Registo realizado com sucesso'
            });

        } catch (error) {
            console.error('Erro no registo:', error);
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    });

    // POST /api/auth/login - Login do utilizador
    router.post('/login', authLimiter, async (req, res) => {
        try {
            const { email, password } = req.body;

            if (!email || !password) {
                return res.status(400).json({
                    success: false,
                    error: 'Email e password são obrigatórios'
                });
            }

            const ipAddress = req.ip || req.connection.remoteAddress;
            
            const result = await authService.login(
                email.toLowerCase().trim(), 
                password, 
                ipAddress
            );

            // Definir refresh token como httpOnly cookie
            res.cookie('refreshToken', result.refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: 7 * 24 * 60 * 60 * 1000 // 7 dias
            });

            res.json({
                success: true,
                data: {
                    user: result.user,
                    accessToken: result.accessToken,
                    expiresIn: result.expiresIn
                },
                message: 'Login realizado com sucesso'
            });

        } catch (error) {
            console.error('Erro no login:', error);
            res.status(401).json({
                success: false,
                error: error.message
            });
        }
    });

    // POST /api/auth/refresh - Renovar access token
    router.post('/refresh', async (req, res) => {
        try {
            const refreshToken = req.cookies.refreshToken || req.body.refreshToken;

            if (!refreshToken) {
                return res.status(401).json({
                    success: false,
                    error: 'Refresh token não encontrado'
                });
            }

            const result = await authService.refreshToken(refreshToken);

            // Atualizar refresh token cookie
            res.cookie('refreshToken', result.refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: 7 * 24 * 60 * 60 * 1000
            });

            res.json({
                success: true,
                data: {
                    accessToken: result.accessToken,
                    expiresIn: result.expiresIn
                }
            });

        } catch (error) {
            console.error('Erro no refresh:', error);
            res.status(401).json({
                success: false,
                error: error.message
            });
        }
    });

    // POST /api/auth/logout - Logout do utilizador
    router.post('/logout', async (req, res) => {
        try {
            const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
            
            if (refreshToken) {
                await authService.logout(refreshToken);
            }

            // Limpar cookie
            res.clearCookie('refreshToken');

            res.json({
                success: true,
                message: 'Logout realizado com sucesso'
            });

        } catch (error) {
            console.error('Erro no logout:', error);
            res.status(500).json({
                success: false,
                error: 'Erro interno do servidor'
            });
        }
    });

    // POST /api/auth/change-password - Alterar password
    router.post('/change-password', authService.authMiddleware(), async (req, res) => {
        try {
            const { currentPassword, newPassword, confirmNewPassword } = req.body;

            if (!currentPassword || !newPassword || !confirmNewPassword) {
                return res.status(400).json({
                    success: false,
                    error: 'Todos os campos são obrigatórios'
                });
            }

            if (newPassword !== confirmNewPassword) {
                return res.status(400).json({
                    success: false,
                    error: 'As novas passwords não coincidem'
                });
            }

            if (newPassword.length < 8) {
                return res.status(400).json({
                    success: false,
                    error: 'Nova password deve ter pelo menos 8 caracteres'
                });
            }

            await authService.changePassword(req.userId, currentPassword, newPassword);

            res.json({
                success: true,
                message: 'Password alterada com sucesso'
            });

        } catch (error) {
            console.error('Erro ao alterar password:', error);
            res.status(400).json({
                success: false,
                error: error.message
            });
        }
    });

    // GET /api/auth/me - Obter informações do utilizador autenticado
    router.get('/me', authService.authMiddleware(), async (req, res) => {
        try {
            res.json({
                success: true,
                data: {
                    user: req.user
                }
            });
        } catch (error) {
            console.error('Erro ao obter utilizador:', error);
            res.status(500).json({
                success: false,
                error: 'Erro interno do servidor'
            });
        }
    });

    // GET /api/auth/validate - Validar token atual
    router.get('/validate', authService.authMiddleware(), (req, res) => {
        res.json({
            success: true,
            data: {
                valid: true,
                userId: req.userId
            }
        });
    });

    return router;
}

module.exports = createAuthRoutes;