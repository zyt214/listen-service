const { query } = require('../config/database')

class User {
    static async findByPhone(phone: string) {
        const rows = await query(
            `
                SELECT
                    id,
                    phone,
                    username,
                    password_hash as passwordHash,
                    role,
                    status,
                    last_login_at as lastLoginAt,
                    create_time as createdAt,
                    update_time as updatedAt
                FROM users
                WHERE phone = ?
                LIMIT 1
            `,
            [phone]
        )

        return rows.length > 0 ? rows[0] : null
    }

    static async findById(id: number | string) {
        const rows = await query(
            `
                SELECT
                    id,
                    phone,
                    username,
                    role,
                    status,
                    last_login_at as lastLoginAt,
                    create_time as createdAt,
                    update_time as updatedAt
                FROM users
                WHERE id = ?
                LIMIT 1
            `,
            [id]
        )

        return rows.length > 0 ? rows[0] : null
    }

    static async createUser(payload: { phone: string; username: string; passwordHash: string; role?: string }) {
        const result = await query(
            `
                INSERT INTO users (phone, username, password_hash, role)
                VALUES (?, ?, ?, ?)
            `,
            [payload.phone, payload.username, payload.passwordHash, payload.role || 'user']
        )

        return this.findById(result.insertId)
    }

    static async updateLastLogin(id: number | string) {
        await query(
            `
                UPDATE users
                SET last_login_at = CURRENT_TIMESTAMP
                WHERE id = ?
            `,
            [id]
        )
    }

    static async insertRefreshToken(payload: {
        userId: number | string
        tokenHash: string
        expiresAt: Date
        userAgent?: string
        ip?: string
    }) {
        const result = await query(
            `
                INSERT INTO user_refresh_tokens (user_id, token_hash, expires_at, user_agent, ip)
                VALUES (?, ?, ?, ?, ?)
            `,
            [
                payload.userId,
                payload.tokenHash,
                payload.expiresAt,
                payload.userAgent || '',
                payload.ip || ''
            ]
        )

        return result.insertId
    }

    static async findRefreshTokenByHash(tokenHash: string) {
        const rows = await query(
            `
                SELECT
                    id,
                    user_id as userId,
                    token_hash as tokenHash,
                    expires_at as expiresAt,
                    revoked_at as revokedAt,
                    user_agent as userAgent,
                    ip,
                    create_time as createdAt
                FROM user_refresh_tokens
                WHERE token_hash = ?
                LIMIT 1
            `,
            [tokenHash]
        )

        return rows.length > 0 ? rows[0] : null
    }

    static async revokeRefreshToken(tokenHash: string) {
        await query(
            `
                UPDATE user_refresh_tokens
                SET revoked_at = CURRENT_TIMESTAMP
                WHERE token_hash = ? AND revoked_at IS NULL
            `,
            [tokenHash]
        )
    }

    static async revokeAllRefreshTokens(userId: number | string) {
        await query(
            `
                UPDATE user_refresh_tokens
                SET revoked_at = CURRENT_TIMESTAMP
                WHERE user_id = ? AND revoked_at IS NULL
            `,
            [userId]
        )
    }
}

module.exports = User
