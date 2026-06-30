class HttpError extends Error {
    statusCode: number

    constructor(statusCode: number, message: string) {
        super(message)
        this.name = 'HttpError'
        this.statusCode = statusCode
    }
}

function badRequest(message: string) {
    return new HttpError(400, message)
}

function notFound(message: string) {
    return new HttpError(404, message)
}

function unauthorized(message: string) {
    return new HttpError(401, message)
}

function forbidden(message: string) {
    return new HttpError(403, message)
}

function conflict(message: string) {
    return new HttpError(409, message)
}

function serviceUnavailable(message: string) {
    return new HttpError(503, message)
}

module.exports = {
    HttpError,
    badRequest,
    notFound,
    unauthorized,
    forbidden,
    conflict,
    serviceUnavailable
}
