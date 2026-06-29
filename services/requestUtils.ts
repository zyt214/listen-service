const { badRequest } = require('../utils/httpError')

function requireNonEmptyString(value: unknown, message: string) {
    if (typeof value !== 'string' || value.trim() === '') {
        throw badRequest(message)
    }

    return value.trim()
}

function requirePresent<T>(value: T, message: string) {
    if (value === undefined || value === null || value === '') {
        throw badRequest(message)
    }

    return value
}

function parsePositiveInteger(value: unknown, fieldName: string, defaultValue: number) {
    if (value === undefined || value === null || value === '') {
        return defaultValue
    }

    const rawValue = String(value).trim()
    const parsed = Number.parseInt(rawValue, 10)
    if (!Number.isInteger(parsed) || parsed < 1 || String(parsed) !== rawValue) {
        throw badRequest(`${fieldName}必须是正整数`)
    }

    return parsed
}

function parsePagination(query: { page?: unknown; pageSize?: unknown }) {
    return {
        page: parsePositiveInteger(query.page, 'page', 1),
        pageSize: parsePositiveInteger(query.pageSize, 'pageSize', 10)
    }
}

module.exports = {
    requireNonEmptyString,
    requirePresent,
    parsePagination
}
