const Textbook = require('../models/textbook')
const { badRequest, notFound } = require('../utils/httpError')
const { requirePresent, parsePagination } = require('./requestUtils')

async function ensureTextbook(id) {
    requirePresent(id, '教材ID不能为空')

    const textbook = await Textbook.getTextbookById(id)
    if (!textbook) {
        throw notFound('教材不存在')
    }

    return textbook
}

async function listTextbooks(query) {
    const { page, pageSize, search = '' } = query

    if (page || pageSize) {
        const pagination = parsePagination(query)
        const result = await Textbook.getTextbooksByPage(pagination.page, pagination.pageSize, search)
        return {
            type: 'page',
            result
        }
    }

    const textbooks = await Textbook.getAllTextbooks(search)
    return {
        type: 'list',
        data: textbooks,
        count: textbooks.length
    }
}

async function getTextbook(id) {
    return ensureTextbook(id)
}

async function getTextbooksByPublisher() {
    return Textbook.getTextbooksByPublisher()
}

async function listWords(bookId, query) {
    requirePresent(bookId, '教材ID不能为空')

    const words = await Textbook.getWordsByBookId(bookId, query.unit_name || null)
    return {
        words,
        count: words.length,
        filter: query.unit_name ? { unit_name: query.unit_name } : null
    }
}

async function listUnits(bookId) {
    requirePresent(bookId, '教材ID不能为空')

    const units = await Textbook.getUnitsByBookId(bookId)
    return {
        units,
        totalUnits: units.length,
        totalWords: units.reduce((sum, unit) => sum + unit.wordCount, 0)
    }
}

async function searchWords(bookId, query) {
    requirePresent(bookId, '教材ID不能为空')

    if (!query.keyword) {
        throw badRequest('搜索关键词不能为空')
    }

    const words = await Textbook.searchWordsInBook(bookId, query.keyword)
    return {
        words,
        count: words.length
    }
}

function validateWordAudioPayload(wordData) {
    if (!wordData.id) {
        throw badRequest('单词ID不能为空')
    }

    if (!wordData.word) {
        throw badRequest('单词不能为空')
    }
}

async function batchUpdateWordAudio(payload) {
    const { words } = payload

    if (!Array.isArray(words) || words.length === 0) {
        throw badRequest('单词数据列表不能为空')
    }

    for (const wordData of words) {
        validateWordAudioPayload(wordData)
    }

    return Textbook.batchUpdateWordAudio(words)
}

async function updateWordAudio(id, payload) {
    requirePresent(id, '单词ID不能为空')

    if (!payload.word) {
        throw badRequest('单词不能为空')
    }

    const result = await Textbook.updateWordAudio(id, payload.word, payload.audio_zh, payload.audio_en)
    if (!result.success) {
        throw notFound('单词不存在或更新失败')
    }

    return result
}

async function getWordsByIds(payload) {
    const { wordIds } = payload

    if (!Array.isArray(wordIds) || wordIds.length === 0) {
        throw badRequest('单词ID列表不能为空')
    }

    const words = await Textbook.getWordsByIds(wordIds)
    return {
        words,
        count: words.length
    }
}

module.exports = {
    listTextbooks,
    getTextbook,
    getTextbooksByPublisher,
    listWords,
    listUnits,
    searchWords,
    batchUpdateWordAudio,
    updateWordAudio,
    getWordsByIds
}
