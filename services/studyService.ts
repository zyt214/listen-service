const Study = require('../models/study')
const { badRequest, notFound, conflict } = require('../utils/httpError')
const { parsePagination, requireNonEmptyString, requirePresent } = require('./requestUtils')

function requireWords(words: unknown, message: string) {
    if (!Array.isArray(words) || words.length === 0) {
        throw badRequest(message)
    }

    return words
}

function validateProgressResults(words: any[]) {
    for (const word of words) {
        const result = word?.isCorrect ?? word?.is_correct
        if (result !== undefined && result !== null && typeof result !== 'boolean' && result !== 0 && result !== 1) {
            throw badRequest('单词答题结果必须是布尔值')
        }
    }
}

function requireSourceType(value: unknown) {
    const sourceType = requireNonEmptyString(value, '词库来源类型不能为空')
    if (!['material', 'textbook'].includes(sourceType)) {
        throw badRequest('词库来源类型不正确')
    }

    return sourceType
}

async function createDictationRecord(userId: number | string, payload: any) {
    requirePresent(userId, '用户信息不能为空')
    requireWords(payload.words, '听写单词不能为空')
    return Study.createDictationRecord(userId, payload)
}

async function upsertVocabularySource(userId: number | string, payload: any) {
    requirePresent(userId, '用户信息不能为空')
    requireSourceType(payload.sourceType || payload.source_type)
    requireNonEmptyString(payload.sourceId || payload.source_id, '词库来源ID不能为空')
    requireWords(payload.words, '词库单词不能为空')
    return Study.upsertVocabularySource(userId, payload)
}

async function getVocabularyProgress(userId: number | string, query: any) {
    requirePresent(userId, '用户信息不能为空')
    const sourceType = requireSourceType(query.sourceType || query.source_type)
    const sourceId = requireNonEmptyString(query.sourceId || query.source_id, '词库来源ID不能为空')
    return Study.getVocabularyProgress(userId, sourceType, sourceId)
}

async function updateVocabularyWordsProgress(userId: number | string, payload: any) {
    requirePresent(userId, '用户信息不能为空')
    requireSourceType(payload.sourceType || payload.source_type)
    requireNonEmptyString(payload.sourceId || payload.source_id, '词库来源ID不能为空')
    requireWords(payload.words, '学习进度单词不能为空')
    validateProgressResults(payload.words)
    return Study.updateVocabularyWordsProgress(userId, payload)
}

async function listDictationRecords(userId: number | string, query: any) {
    const pagination = parsePagination(query)
    return Study.listDictationRecords(userId, pagination.page, pagination.pageSize)
}

async function getDictationRecord(userId: number | string, id: number | string) {
    requirePresent(id, '听写记录ID不能为空')
    const record = await Study.getDictationRecordById(userId, id)
    if (!record) {
        throw notFound('听写记录不存在')
    }

    return record
}

async function deleteDictationRecord(userId: number | string, id: number | string) {
    requirePresent(id, '听写记录ID不能为空')
    const success = await Study.deleteDictationRecord(userId, id)
    if (!success) {
        throw notFound('听写记录不存在')
    }
}

async function clearDictationRecords(userId: number | string) {
    await Study.clearDictationRecords(userId)
}

async function createErrorBookRecord(userId: number | string, payload: any) {
    requirePresent(userId, '用户信息不能为空')
    requireWords(payload.wrongWords, '错题单词不能为空')
    return Study.createErrorBookRecord(userId, payload)
}

async function listErrorBookRecords(userId: number | string) {
    return Study.listErrorBookRecords(userId)
}

async function deleteErrorBookRecord(userId: number | string, id: number | string) {
    requirePresent(id, '错题记录ID不能为空')
    const success = await Study.deleteErrorBookRecord(userId, id)
    if (!success) {
        throw notFound('错题记录不存在')
    }
}

async function clearErrorBookRecords(userId: number | string) {
    await Study.clearErrorBookRecords(userId)
}

async function createExamRecord(userId: number | string, payload: any) {
    const name = requireNonEmptyString(payload.name, '考试名称不能为空')
    requireWords(payload.words, '考试单词不能为空')

    const exists = await Study.examNameExists(userId, name)
    if (exists) {
        throw conflict('考试名称已存在，请使用其他名称')
    }

    return Study.createExamRecord(userId, {
        ...payload,
        name
    })
}

async function listExamRecords(userId: number | string, query: any) {
    const pagination = parsePagination(query)
    return Study.listExamRecords(userId, pagination.page, pagination.pageSize)
}

async function getExamRecord(userId: number | string, id: number | string) {
    requirePresent(id, '考试记录ID不能为空')
    const record = await Study.getExamRecordById(userId, id)
    if (!record) {
        throw notFound('考试记录不存在')
    }

    return record
}

async function deleteExamRecord(userId: number | string, id: number | string) {
    requirePresent(id, '考试记录ID不能为空')
    const success = await Study.deleteExamRecord(userId, id)
    if (!success) {
        throw notFound('考试记录不存在')
    }
}

async function checkExamName(userId: number | string, query: any) {
    const name = requireNonEmptyString(query.name, '考试名称不能为空')
    return {
        exists: await Study.examNameExists(userId, name)
    }
}

module.exports = {
    upsertVocabularySource,
    getVocabularyProgress,
    updateVocabularyWordsProgress,
    createDictationRecord,
    listDictationRecords,
    getDictationRecord,
    deleteDictationRecord,
    clearDictationRecords,
    createErrorBookRecord,
    listErrorBookRecords,
    deleteErrorBookRecord,
    clearErrorBookRecords,
    createExamRecord,
    listExamRecords,
    getExamRecord,
    deleteExamRecord,
    checkExamName
}
