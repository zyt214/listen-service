const crypto = require('crypto')
const { config } = require('../config/env')

const ACCESS_TOKEN_SECRET = config.auth.accessTokenSecret
const ACCESS_TOKEN_EXPIRES_IN = config.auth.accessTokenExpiresIn

function base64UrlEncode(input: Buffer | string) {
    return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlDecode(input: string) {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
    return Buffer.from(padded, 'base64')
}

function timingSafeEqualString(left: string, right: string) {
    const leftBuffer = Buffer.from(left)
    const rightBuffer = Buffer.from(right)

    if (leftBuffer.length !== rightBuffer.length) {
        return false
    }

    return crypto.timingSafeEqual(leftBuffer, rightBuffer)
}

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')) {
    const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex')
    return `scrypt$${salt}$${derivedKey}`
}

function verifyPassword(password: string, storedPassword: string) {
    const [algorithm, salt, expectedHash] = String(storedPassword).split('$')

    if (algorithm !== 'scrypt' || !salt || !expectedHash) {
        return false
    }

    const actualHash = crypto.scryptSync(password, salt, 64).toString('hex')
    return timingSafeEqualString(actualHash, expectedHash)
}

function createAccessToken(payload: Record<string, unknown>, expiresInSeconds = ACCESS_TOKEN_EXPIRES_IN) {
    const header = {
        alg: 'HS256',
        typ: 'JWT'
    }

    const now = Math.floor(Date.now() / 1000)
    const body = {
        ...payload,
        iat: now,
        exp: now + expiresInSeconds
    }

    const encodedHeader = base64UrlEncode(JSON.stringify(header))
    const encodedBody = base64UrlEncode(JSON.stringify(body))
    const unsignedToken = `${encodedHeader}.${encodedBody}`
    const signature = crypto.createHmac('sha256', ACCESS_TOKEN_SECRET).update(unsignedToken).digest('base64')
    const encodedSignature = signature.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')

    return `${unsignedToken}.${encodedSignature}`
}

function verifyAccessToken(token: string) {
    const parts = String(token || '').split('.')
    if (parts.length !== 3) {
        return null
    }

    const [encodedHeader, encodedBody, encodedSignature] = parts
    const unsignedToken = `${encodedHeader}.${encodedBody}`
    const expectedSignature = crypto
        .createHmac('sha256', ACCESS_TOKEN_SECRET)
        .update(unsignedToken)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '')

    if (!timingSafeEqualString(expectedSignature, encodedSignature)) {
        return null
    }

    try {
        const payload = JSON.parse(base64UrlDecode(encodedBody).toString('utf8'))
        const now = Math.floor(Date.now() / 1000)

        if (typeof payload.exp !== 'number' || payload.exp < now) {
            return null
        }

        return payload
    } catch (error) {
        return null
    }
}

function generateRefreshToken() {
    return `rt_${crypto.randomBytes(48).toString('base64url')}`
}

function hashToken(token: string) {
    return crypto.createHash('sha256').update(String(token)).digest('hex')
}

function getAccessCookieOptions() {
    const isProduction = process.env.NODE_ENV === 'production'

    return {
        httpOnly: true,
        sameSite: isProduction ? 'none' : 'lax',
        secure: isProduction,
        path: '/api/auth',
        maxAge: 1000 * 60 * 60 * 24 * 30
    } as const
}

module.exports = {
    hashPassword,
    verifyPassword,
    createAccessToken,
    verifyAccessToken,
    generateRefreshToken,
    hashToken,
    getAccessCookieOptions
}
