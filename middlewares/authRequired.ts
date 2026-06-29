const { unauthorized } = require('../utils/httpError')
const { verifyAccessToken } = require('../utils/authCrypto')
const User = require('../models/user')

function parseBearerToken(authorizationHeader: string) {
    if (typeof authorizationHeader !== 'string') {
        return ''
    }

    const match = authorizationHeader.match(/^Bearer\s+(.+)$/i)
    return match ? match[1].trim() : ''
}

async function authRequired(req: any, res: any, next: any) {
    try {
        const token = parseBearerToken(req.headers.authorization)
        if (!token) {
            throw unauthorized('未登录或登录已过期')
        }

        const payload = verifyAccessToken(token)
        if (!payload || !payload.sub) {
            throw unauthorized('未登录或登录已过期')
        }

        const user = await User.findById(payload.sub)
        if (!user || Number(user.status) === 0) {
            throw unauthorized('账号不可用')
        }

        req.auth = {
            userId: user.id,
            phone: user.phone,
            role: user.role
        }

        next()
    } catch (error) {
        res.status(error.statusCode || 401).json({
            success: false,
            message: error.message || '未登录或登录已过期'
        })
    }
}

module.exports = authRequired
