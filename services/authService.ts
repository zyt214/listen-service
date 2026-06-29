const User = require('../models/user')
const {
    hashPassword,
    verifyPassword,
    createAccessToken,
    generateRefreshToken,
    hashToken,
    getAccessCookieOptions
} = require('../utils/authCrypto')
const { badRequest, conflict, unauthorized } = require('../utils/httpError')

function sanitizeUser(user: any) {
    if (!user) {
        return null
    }

    return {
        id: user.id,
        phone: user.phone,
        username: user.username,
        role: user.role,
        status: user.status,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    }
}

function normalizeUsername(phone: string, username?: string) {
    const trimmedUsername = typeof username === 'string' ? username.trim() : ''
    if (trimmedUsername) {
        return trimmedUsername
    }

    return `用户${phone.slice(-4)}`
}

function validatePhone(phone: unknown) {
    if (typeof phone !== 'string' || !/^1[3-9]\d{9}$/.test(phone.trim())) {
        throw badRequest('请输入正确的手机号')
    }

    return phone.trim()
}

function validatePassword(password: unknown) {
    if (typeof password !== 'string' || password.length < 8) {
        throw badRequest('密码至少 8 位')
    }

    return password
}

function buildSessionResponse(user: any, accessToken: string) {
    return {
        user: sanitizeUser(user),
        accessToken
    }
}

async function issueSession(user: any, meta: { userAgent?: string; ip?: string } = {}) {
    const accessToken = createAccessToken({
        sub: String(user.id),
        phone: user.phone,
        role: user.role
    })

    const refreshToken = generateRefreshToken()
    const refreshTokenHash = hashToken(refreshToken)
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30)

    await User.insertRefreshToken({
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt,
        userAgent: meta.userAgent || '',
        ip: meta.ip || ''
    })

    return {
        accessToken,
        refreshToken,
        session: buildSessionResponse(user, accessToken)
    }
}

async function register(payload: any, meta: { userAgent?: string; ip?: string } = {}) {
    const phone = validatePhone(payload.phone)
    const password = validatePassword(payload.password)
    const username = normalizeUsername(phone, payload.username)

    const exists = await User.findByPhone(phone)
    if (exists) {
        throw conflict('该手机号已注册')
    }

    const passwordHash = hashPassword(password)
    const user = await User.createUser({
        phone,
        username,
        passwordHash
    })

    const session = await issueSession(user, meta)
    await User.updateLastLogin(user.id)
    return session
}

async function login(payload: any, meta: { userAgent?: string; ip?: string } = {}) {
    const phone = validatePhone(payload.phone)
    const password = validatePassword(payload.password)

    const user = await User.findByPhone(phone)
    if (!user) {
        throw unauthorized('手机号或密码错误')
    }

    if (Number(user.status) === 0) {
        throw unauthorized('账号已被禁用')
    }

    const passwordOk = verifyPassword(password, user.passwordHash)
    if (!passwordOk) {
        throw unauthorized('手机号或密码错误')
    }

    const session = await issueSession(user, meta)
    await User.updateLastLogin(user.id)
    return session
}

async function refresh(refreshToken: string, meta: { userAgent?: string; ip?: string } = {}) {
    if (!refreshToken) {
        throw unauthorized('登录状态已失效，请重新登录')
    }

    const tokenHash = hashToken(refreshToken)
    const tokenRow = await User.findRefreshTokenByHash(tokenHash)
    if (!tokenRow || tokenRow.revokedAt) {
        throw unauthorized('登录状态已失效，请重新登录')
    }

    if (new Date(tokenRow.expiresAt).getTime() < Date.now()) {
        await User.revokeRefreshToken(tokenHash)
        throw unauthorized('登录状态已失效，请重新登录')
    }

    const user = await User.findById(tokenRow.userId)
    if (!user || Number(user.status) === 0) {
        await User.revokeRefreshToken(tokenHash)
        throw unauthorized('账号不可用')
    }

    await User.revokeRefreshToken(tokenHash)
    return issueSession(user, meta)
}

async function logout(refreshToken?: string) {
    if (refreshToken) {
        await User.revokeRefreshToken(hashToken(refreshToken))
    }
    return true
}

async function me(userId: number | string) {
    const user = await User.findById(userId)
    if (!user || Number(user.status) === 0) {
        throw unauthorized('登录状态已失效，请重新登录')
    }

    return sanitizeUser(user)
}

function getRefreshCookieOptions() {
    return getAccessCookieOptions()
}

module.exports = {
    register,
    login,
    refresh,
    logout,
    me,
    getRefreshCookieOptions
}
