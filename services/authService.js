const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

class AuthService {
    constructor(databaseService) {
        this.db = databaseService;
        this.jwtSecret = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
        this.jwtRefreshSecret = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';
        this.jwtExpiresIn = '15m'; // Token principal expira em 15 minutos
        this.refreshExpiresIn = '7d'; // Refresh token expira em 7 dias
        this.maxLoginAttempts = 5;
        this.lockoutTime = 15 * 60 * 1000; // 15 minutos em ms
    }

    // Registar novo utilizador
    async register(userData) {
        const { name, email, password } = userData;

        // Verificar se email já existe
        const existingUser = await this.db.get(
            "SELECT id FROM users WHERE email = ?", 
            [email]
        );

        if (existingUser) {
            throw new Error('Email já está em uso');
        }

        // Hash da password
        const saltRounds = 12;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        // Inserir novo utilizador
        const result = await this.db.run(`
            INSERT INTO users (name, email, password_hash, join_date, total_points, level)
            VALUES (?, ?, ?, date('now'), 0, 1)
        `, [name, email, passwordHash]);

        const userId = result.id;

        // Gerar tokens
        const tokens = await this.generateTokens(userId);

        // Retornar utilizador sem password
        return {
            user: {
                id: userId,
                name,
                email,
                totalPoints: 0,
                level: 1,
                joinDate: new Date().toISOString().split('T')[0]
            },
            ...tokens
        };
    }

    // Login do utilizador
    async login(email, password, ipAddress = null) {
        // Verificar tentativas de login
        await this.checkLoginAttempts(email, ipAddress);

        // Buscar utilizador
        const user = await this.db.get(`
            SELECT id, name, email, password_hash, is_active, total_points, level, join_date
            FROM users 
            WHERE email = ?
        `, [email]);

        if (!user || !user.is_active) {
            await this.recordLoginAttempt(email, ipAddress, false);
            throw new Error('Credenciais inválidas');
        }

        // Verificar password
        const isPasswordValid = await bcrypt.compare(password, user.password_hash);
        
        if (!isPasswordValid) {
            await this.recordLoginAttempt(email, ipAddress, false);
            throw new Error('Credenciais inválidas');
        }

        // Login bem-sucedido
        await this.recordLoginAttempt(email, ipAddress, true);
        await this.updateLastLogin(user.id);

        // Gerar tokens
        const tokens = await this.generateTokens(user.id);

        return {
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                totalPoints: user.total_points,
                level: user.level,
                joinDate: user.join_date
            },
            ...tokens
        };
    }

    // Gerar JWT tokens
    async generateTokens(userId) {
        const payload = { userId, type: 'access' };
        const refreshPayload = { userId, type: 'refresh' };

        const accessToken = jwt.sign(payload, this.jwtSecret, { 
            expiresIn: this.jwtExpiresIn 
        });

        const refreshToken = jwt.sign(refreshPayload, this.jwtRefreshSecret, { 
            expiresIn: this.refreshExpiresIn 
        });

        // Guardar refresh token na BD
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7); // 7 dias

        await this.db.run(`
            INSERT INTO refresh_tokens (user_id, token, expires_at)
            VALUES (?, ?, ?)
        `, [userId, refreshToken, expiresAt.toISOString()]);

        return {
            accessToken,
            refreshToken,
            expiresIn: this.jwtExpiresIn
        };
    }

    // Refrescar access token
    async refreshToken(refreshToken) {
        try {
            // Verificar se refresh token é válido
            const decoded = jwt.verify(refreshToken, this.jwtRefreshSecret);
            
            if (decoded.type !== 'refresh') {
                throw new Error('Token inválido');
            }

            // Verificar se token existe na BD e não foi revogado
            const tokenRecord = await this.db.get(`
                SELECT user_id, expires_at, revoked 
                FROM refresh_tokens 
                WHERE token = ?
            `, [refreshToken]);

            if (!tokenRecord || tokenRecord.revoked || new Date() > new Date(tokenRecord.expires_at)) {
                throw new Error('Refresh token inválido ou expirado');
            }

            // Verificar se utilizador ainda está ativo
            const user = await this.db.get(`
                SELECT id, is_active FROM users WHERE id = ?
            `, [tokenRecord.user_id]);

            if (!user || !user.is_active) {
                throw new Error('Utilizador não encontrado ou inativo');
            }

            // Gerar novos tokens
            const tokens = await this.generateTokens(user.id);

            // Revogar o refresh token antigo
            await this.db.run(`
                UPDATE refresh_tokens 
                SET revoked = 1, replaced_by_token = ?
                WHERE token = ?
            `, [tokens.refreshToken, refreshToken]);

            return tokens;

        } catch (error) {
            throw new Error('Refresh token inválido');
        }
    }

    // Logout
    async logout(refreshToken) {
        if (refreshToken) {
            await this.db.run(`
                UPDATE refresh_tokens 
                SET revoked = 1 
                WHERE token = ?
            `, [refreshToken]);
        }
        return { message: 'Logout realizado com sucesso' };
    }

    // Verificar tentativas de login
    async checkLoginAttempts(email, ipAddress) {
        const cutoffTime = new Date(Date.now() - this.lockoutTime);
        
        const attempts = await this.db.get(`
            SELECT COUNT(*) as count 
            FROM login_attempts 
            WHERE email = ? AND attempted_at > ? AND success = 0
        `, [email, cutoffTime.toISOString()]);

        if (attempts.count >= this.maxLoginAttempts) {
            throw new Error(`Demasiadas tentativas de login. Tente novamente em 15 minutos.`);
        }
    }

    // Registar tentativa de login
    async recordLoginAttempt(email, ipAddress, success) {
        await this.db.run(`
            INSERT INTO login_attempts (email, ip_address, success)
            VALUES (?, ?, ?)
        `, [email, ipAddress || 'unknown', success ? 1 : 0]);
    }

    // Atualizar último login
    async updateLastLogin(userId) {
        await this.db.run(`
            UPDATE users 
            SET last_login = datetime('now') 
            WHERE id = ?
        `, [userId]);
    }

    // Verificar se JWT token é válido
    verifyToken(token) {
        try {
            const decoded = jwt.verify(token, this.jwtSecret);
            if (decoded.type !== 'access') {
                throw new Error('Tipo de token inválido');
            }
            return decoded;
        } catch (error) {
            throw new Error('Token inválido ou expirado');
        }
    }

    // Alias para verifyToken (para compatibilidade)
    verifyAccessToken(token) {
        return this.verifyToken(token);
    }

    // Obter utilizador por ID
    async getUserById(userId) {
        return await this.db.get(`
            SELECT id, name, email, is_active, created_at, last_login 
            FROM users 
            WHERE id = ?
        `, [userId]);
    }

    // Verificar refresh token
    verifyRefreshToken(token) {
        try {
            const decoded = jwt.verify(token, this.jwtRefreshSecret);
            if (decoded.type !== 'refresh') {
                throw new Error('Tipo de token inválido');
            }
            return decoded;
        } catch (error) {
            throw new Error('Refresh token inválido ou expirado');
        }
    }

    // Middleware de autenticação
    authMiddleware() {
        return async (req, res, next) => {
            try {
                const authHeader = req.headers.authorization;
                
                if (!authHeader || !authHeader.startsWith('Bearer ')) {
                    return res.status(401).json({
                        success: false,
                        error: 'Token de acesso necessário'
                    });
                }

                const token = authHeader.substring(7); // Remove "Bearer "
                const decoded = this.verifyToken(token);
                
                // Verificar se utilizador ainda existe e está ativo
                const user = await this.db.get(`
                    SELECT id, name, email, is_active 
                    FROM users 
                    WHERE id = ?
                `, [decoded.userId]);

                if (!user || !user.is_active) {
                    return res.status(401).json({
                        success: false,
                        error: 'Utilizador não encontrado ou inativo'
                    });
                }

                // Adicionar informações do utilizador ao request
                req.user = user;
                req.userId = user.id;
                next();

            } catch (error) {
                return res.status(401).json({
                    success: false,
                    error: 'Token inválido ou expirado'
                });
            }
        };
    }

    // Middleware opcional (não obrigatório login)
    optionalAuthMiddleware() {
        return async (req, res, next) => {
            try {
                const authHeader = req.headers.authorization;
                
                if (authHeader && authHeader.startsWith('Bearer ')) {
                    const token = authHeader.substring(7);
                    const decoded = this.verifyToken(token);
                    
                    const user = await this.db.get(`
                        SELECT id, name, email, is_active 
                        FROM users 
                        WHERE id = ?
                    `, [decoded.userId]);

                    if (user && user.is_active) {
                        req.user = user;
                        req.userId = user.id;
                    }
                }
                
                next();
            } catch (error) {
                // Se token é inválido, continua sem utilizador autenticado
                next();
            }
        };
    }

    // Alterar password
    async changePassword(userId, currentPassword, newPassword) {
        const user = await this.db.get(`
            SELECT password_hash FROM users WHERE id = ?
        `, [userId]);

        if (!user) {
            throw new Error('Utilizador não encontrado');
        }

        // Verificar password atual
        const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password_hash);
        
        if (!isCurrentPasswordValid) {
            throw new Error('Password atual incorreta');
        }

        // Hash da nova password
        const saltRounds = 12;
        const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

        // Atualizar password
        await this.db.run(`
            UPDATE users 
            SET password_hash = ? 
            WHERE id = ?
        `, [newPasswordHash, userId]);

        // Revogar todos os refresh tokens existentes
        await this.db.run(`
            UPDATE refresh_tokens 
            SET revoked = 1 
            WHERE user_id = ?
        `, [userId]);

        return { message: 'Password alterada com sucesso' };
    }

    // Limpar tokens expirados (executar periodicamente)
    async cleanupExpiredTokens() {
        const now = new Date().toISOString();
        
        const result = await this.db.run(`
            DELETE FROM refresh_tokens 
            WHERE expires_at < ? OR revoked = 1
        `, [now]);

        console.log(`🧹 Limpeza: ${result.changes} tokens removidos`);
        return result.changes;
    }
}

module.exports = AuthService;