import type { Response } from 'express'
const { config } = require('../config/env')

type ResponsePayload = {
    message?: string
    data?: unknown
    meta?: Record<string, unknown>
}

function sendSuccess(res: Response, payload: ResponsePayload = {}, statusCode = 200) {
    const { message, data, meta } = payload

    return res.status(statusCode).json({
        success: true,
        ...(message ? { message } : {}),
        ...(data !== undefined ? { data } : {}),
        ...(meta ? { meta } : {})
    })
}

function sendError(res: Response, error: Error & { statusCode?: number }, fallbackMessage: string) {
    const statusCode = error.statusCode || 500
    const isServerError = statusCode >= 500
    const canExposeDetail = !isServerError || config.nodeEnv !== 'production'

    res.status(statusCode).json({
        success: false,
        message: isServerError ? fallbackMessage : error.message,
        error: {
            code: statusCode,
            message: canExposeDetail ? error.message : fallbackMessage
        }
    })
}

module.exports = {
    sendSuccess,
    sendError
}
