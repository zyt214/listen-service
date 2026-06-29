import type { Response } from 'express'

function sendError(res: Response, error: Error & { statusCode?: number }, fallbackMessage: string) {
    const statusCode = error.statusCode || 500

    res.status(statusCode).json({
        success: false,
        message: statusCode >= 500 ? fallbackMessage : error.message,
        ...(statusCode >= 500 ? { error: error.message } : {})
    })
}

module.exports = {
    sendError
}
