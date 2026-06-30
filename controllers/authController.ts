const authService = require('../services/authService')
const { sendError, sendSuccess } = require('./controllerUtils')

function getMeta(req: any) {
    return {
        userAgent: req.get('user-agent') || '',
        ip: req.ip || req.headers['x-forwarded-for'] || ''
    }
}

async function register(req: any, res: any) {
    try {
        const session = await authService.register(req.body, getMeta(req))
        res.cookie('yylisten_refresh_token', session.refreshToken, authService.getRefreshCookieOptions())
        sendSuccess(res, { message: '注册成功', data: session.session }, 201)
    } catch (error) {
        sendError(res, error, '注册失败')
    }
}

async function login(req: any, res: any) {
    try {
        const session = await authService.login(req.body, getMeta(req))
        res.cookie('yylisten_refresh_token', session.refreshToken, authService.getRefreshCookieOptions())
        sendSuccess(res, { message: '登录成功', data: session.session })
    } catch (error) {
        sendError(res, error, '登录失败')
    }
}

async function refresh(req: any, res: any) {
    try {
        const refreshToken = req.cookies?.yylisten_refresh_token || ''
        const session = await authService.refresh(refreshToken, getMeta(req))
        res.cookie('yylisten_refresh_token', session.refreshToken, authService.getRefreshCookieOptions())
        sendSuccess(res, { message: '会话已刷新', data: session.session })
    } catch (error) {
        sendError(res, error, '刷新登录状态失败')
    }
}

async function logout(req: any, res: any) {
    try {
        const refreshToken = req.cookies?.yylisten_refresh_token || ''
        await authService.logout(refreshToken)
        res.clearCookie('yylisten_refresh_token', authService.getRefreshCookieOptions())
        sendSuccess(res, { message: '退出登录成功' })
    } catch (error) {
        sendError(res, error, '退出登录失败')
    }
}

async function me(req: any, res: any) {
    try {
        const user = await authService.me(req.auth?.userId)
        sendSuccess(res, { data: { user } })
    } catch (error) {
        sendError(res, error, '获取当前用户失败')
    }
}

module.exports = {
    register,
    login,
    refresh,
    logout,
    me
}
