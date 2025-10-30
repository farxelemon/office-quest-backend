const rateLimit = require('express-rate-limit');

// Factory function para criar middleware de autenticação
const createAuthMiddleware = (authService) => {
    // Middleware para verificar JWT token
    const authenticateToken = async (req, res, next) => {
        try {
            const authHeader = req.headers['authorization'];
            const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

            if (!token) {
                return res.status(401).json({
                    error: 'Token de acesso requerido',
                    code: 'NO_TOKEN'
                });
            }

            // Verificar token
            const decoded = await authService.verifyAccessToken(token);
            
            // Verificar se o utilizador ainda existe e está ativo
            const user = await authService.getUserById(decoded.userId);
            if (!user) {
                return res.status(401).json({
                    error: 'Utilizador não encontrado',
                    code: 'USER_NOT_FOUND'
                });
            }

            // Adicionar dados do utilizador à request
            req.user = {
                id: user.id,
                email: user.email,
                name: user.name,
                createdAt: user.created_at,
                lastLogin: user.last_login
            };

            next();
        } catch (error) {
            console.error('Erro na autenticação:', error);
            
            if (error.name === 'TokenExpiredError') {
                return res.status(401).json({
                    error: 'Token expirado',
                    code: 'TOKEN_EXPIRED'
                });
            }
            
            if (error.name === 'JsonWebTokenError') {
                return res.status(401).json({
                    error: 'Token inválido',
                    code: 'INVALID_TOKEN'
                });
            }

            return res.status(500).json({
                error: 'Erro interno do servidor',
                code: 'INTERNAL_ERROR'
            });
        }
    };

    return { authenticateToken };
};

    // Middleware opcional - continua mesmo sem token
    const optionalAuth = async (req, res, next) => {
        try {
            const authHeader = req.headers['authorization'];
            const token = authHeader && authHeader.split(' ')[1];

            if (token) {
                const decoded = await authService.verifyAccessToken(token);
                const user = await authService.getUserById(decoded.userId);
                
                if (user) {
                    req.user = {
                        id: user.id,
                        email: user.email,
                        name: user.name,
                        createdAt: user.created_at,
                        lastLogin: user.last_login
                    };
                }
            }
            
            next();
        } catch (error) {
            // Em caso de erro, continua sem autenticação
            next();
        }
    };

// Middleware para verificar refresh token
const authenticateRefreshToken = async (req, res, next) => {
    try {
        const refreshToken = req.cookies.refreshToken || req.body.refreshToken;

        if (!refreshToken) {
            return res.status(401).json({
                error: 'Refresh token requerido',
                code: 'NO_REFRESH_TOKEN'
            });
        }

        const decoded = await authService.verifyRefreshToken(refreshToken);
        req.refreshTokenData = decoded;
        
        next();
    } catch (error) {
        console.error('Erro na verificação do refresh token:', error);
        
        return res.status(401).json({
            error: 'Refresh token inválido ou expirado',
            code: 'INVALID_REFRESH_TOKEN'
        });
    }
};

// Middleware para verificar permissões específicas
const requirePermission = (permission) => {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                return res.status(401).json({
                    error: 'Autenticação requerida',
                    code: 'AUTHENTICATION_REQUIRED'
                });
            }

            // Aqui poderíamos verificar permissões específicas
            // Por agora, todos os utilizadores autenticados têm acesso
            // Futuro: implementar sistema de roles/permissões
            
            next();
        } catch (error) {
            console.error('Erro na verificação de permissões:', error);
            return res.status(500).json({
                error: 'Erro interno do servidor',
                code: 'INTERNAL_ERROR'
            });
        }
    };
};

// Middleware para limitar tentativas de login
const rateLimitAuth = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 5, // máximo 5 tentativas por IP
    message: {
        error: 'Muitas tentativas de login. Tente novamente em 15 minutos.',
        code: 'RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// Middleware para rate limiting geral
const rateLimitGeneral = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 100, // máximo 100 requests por IP
    message: {
        error: 'Muitas requisições. Tente novamente em alguns minutos.',
        code: 'RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false
});

module.exports = {
    createAuthMiddleware,
    rateLimitAuth,
    rateLimitGeneral
};