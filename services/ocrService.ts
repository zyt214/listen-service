const OcrResult = require('../models/ocr')
const { badRequest, notFound } = require('../utils/httpError')
const { requireNonEmptyString, requirePresent, parsePagination } = require('./requestUtils')

async function ensureOcrResult(id) {
    requirePresent(id, 'OCR 结果ID不能为空')

    const ocrResult = await OcrResult.getOcrResultById(id)
    if (!ocrResult) {
        throw notFound('OCR 识别结果不存在')
    }

    return ocrResult
}

async function createOcrResult(payload) {
    const name = requireNonEmptyString(payload.name, '教材名称不能为空')
    return OcrResult.createOcrResult(name)
}

async function listOcrResults(query) {
    const { page, pageSize, search } = query

    if (page || pageSize) {
        const pagination = parsePagination(query)
        return {
            type: 'page',
            result: await OcrResult.getOcrResultsByPage(pagination.page, pagination.pageSize)
        }
    }

    if (search) {
        const results = await OcrResult.searchOcrResults(search)
        return {
            type: 'list',
            data: results,
            count: results.length
        }
    }

    const results = await OcrResult.getAllOcrResults()
    return {
        type: 'list',
        data: results,
        count: results.length
    }
}

async function getOcrResult(id) {
    return ensureOcrResult(id)
}

async function updateOcrResult(id, payload) {
    await ensureOcrResult(id)
    const name = requireNonEmptyString(payload.name, '教材名称不能为空')
    const success = await OcrResult.updateOcrResult(id, name)

    if (!success) {
        throw new Error('OCR 识别结果更新失败')
    }
}

async function deleteOcrResult(id) {
    await ensureOcrResult(id)
    const success = await OcrResult.deleteOcrResult(id)

    if (!success) {
        throw new Error('OCR 识别结果删除失败')
    }
}

async function getOcrStats() {
    return OcrResult.getOcrStats()
}

async function createOcrWord(ocrId, payload) {
    await ensureOcrResult(ocrId)

    const word = requireNonEmptyString(payload.word, '单词不能为空')
    const meaning = requireNonEmptyString(payload.meaning, '中文释义不能为空')

    return OcrResult.createOcrWord(
        ocrId,
        word,
        payload.phonetic || '',
        meaning,
        payload.audio_zh || '',
        payload.audio_en || ''
    )
}

async function createOcrWordsBatch(ocrId, payload) {
    await ensureOcrResult(ocrId)

    const { words } = payload
    if (!Array.isArray(words) || words.length === 0) {
        throw badRequest('单词列表不能为空')
    }

    for (const word of words) {
        requireNonEmptyString(word.word, '单词不能为空')
        requireNonEmptyString(word.meaning, '中文释义不能为空')
    }

    return OcrResult.createOcrWordsBatch(ocrId, words)
}

async function listOcrWords(ocrId, query) {
    const ocrResult = await ensureOcrResult(ocrId)
    const { page, pageSize, search } = query

    if (page || pageSize) {
        const pagination = parsePagination(query)
        const result = await OcrResult.getOcrWordsByPage(ocrId, pagination.page, pagination.pageSize)
        return {
            ocrResult,
            words: result.words,
            pagination: result.pagination
        }
    }

    if (search) {
        const words = await OcrResult.searchOcrWords(ocrId, search)
        return {
            ocrResult,
            words,
            count: words.length
        }
    }

    const words = await OcrResult.getOcrWordsByOcrdId(ocrId)
    return {
        ocrResult,
        words,
        count: words.length
    }
}

async function getOcrWordStats(ocrId) {
    const ocrResult = await ensureOcrResult(ocrId)
    const stats = await OcrResult.getOcrWordStats(ocrId)

    return {
        ocrResult,
        stats
    }
}

async function updateOcrWord(ocrId, wordId, payload) {
    await ensureOcrResult(ocrId)
    requirePresent(wordId, '单词ID不能为空')
    const word = requireNonEmptyString(payload.word, '单词不能为空')
    const meaning = requireNonEmptyString(payload.meaning, '中文释义不能为空')
    const success = await OcrResult.updateOcrWord(ocrId, wordId, word, payload.phonetic || '', meaning, payload.audio_zh || '', payload.audio_en || '')
    if (!success) throw notFound('OCR 单词不存在')
    return OcrResult.getOcrWordById(ocrId, wordId)
}

async function deleteOcrWord(ocrId, wordId) {
    await ensureOcrResult(ocrId)
    requirePresent(wordId, '单词ID不能为空')
    const success = await OcrResult.deleteOcrWord(ocrId, wordId)
    if (!success) throw notFound('OCR 单词不存在')
}

module.exports = {
    createOcrResult,
    listOcrResults,
    getOcrResult,
    updateOcrResult,
    deleteOcrResult,
    getOcrStats,
    createOcrWord,
    createOcrWordsBatch,
    listOcrWords,
    getOcrWordStats,
    updateOcrWord,
    deleteOcrWord
}
