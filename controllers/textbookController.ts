const textbookService = require('../services/textbookService')
const { sendError, sendSuccess } = require('./controllerUtils')

async function listTextbooks(req, res) {
    try {
        const result = await textbookService.listTextbooks(req.query)

        if (result.type === 'page') {
            return sendSuccess(res, {
                data: result.result.textbooks,
                meta: { pagination: result.result.pagination }
            })
        }

        sendSuccess(res, {
            data: result.data,
            meta: { count: result.count }
        })
    } catch (error) {
        console.error('获取 textbook 列表失败:', error)
        sendError(res, error, '获取教材列表失败')
    }
}

async function getTextbook(req, res) {
    try {
        const textbook = await textbookService.getTextbook(req.params.id)
        sendSuccess(res, {
            data: textbook
        })
    } catch (error) {
        console.error('获取 textbook 详情失败:', error)
        sendError(res, error, '获取教材详情失败')
    }
}

async function getTextbooksByPublisher(req, res) {
    try {
        const textbooksByPublisher = await textbookService.getTextbooksByPublisher()
        sendSuccess(res, {
            data: textbooksByPublisher
        })
    } catch (error) {
        console.error('按出版社分组获取教材失败:', error)
        sendError(res, error, '按出版社分组获取教材失败')
    }
}

async function listWords(req, res) {
    try {
        const result = await textbookService.listWords(req.params.id, req.query)
        sendSuccess(res, {
            data: result.words,
            meta: {
                count: result.count,
                filter: result.filter
            }
        })
    } catch (error) {
        console.error('获取教材单词列表失败:', error)
        sendError(res, error, '获取教材单词列表失败')
    }
}

async function listUnits(req, res) {
    try {
        const result = await textbookService.listUnits(req.params.id)
        sendSuccess(res, {
            data: result.units,
            meta: {
                totalUnits: result.totalUnits,
                totalWords: result.totalWords
            }
        })
    } catch (error) {
        console.error('获取教材单元列表失败:', error)
        sendError(res, error, '获取教材单元列表失败')
    }
}

async function searchWords(req, res) {
    try {
        const result = await textbookService.searchWords(req.params.id, req.query)
        sendSuccess(res, {
            data: result.words,
            meta: { count: result.count }
        })
    } catch (error) {
        console.error('搜索教材单词失败:', error)
        sendError(res, error, '搜索教材单词失败')
    }
}

async function batchUpdateWordAudio(req, res) {
    try {
        const result = await textbookService.batchUpdateWordAudio(req.body)
        sendSuccess(res, {
            message: `批量更新单词音频成功，共处理 ${result.totalCount} 个单词，成功 ${result.updatedCount} 个，失败 ${result.failedCount} 个`,
            data: result
        })
    } catch (error) {
        console.error('批量更新单词音频失败:', error)
        sendError(res, error, '批量更新单词音频失败')
    }
}

async function updateWordAudio(req, res) {
    try {
        const result = await textbookService.updateWordAudio(req.params.id, req.body)
        sendSuccess(res, {
            message: '单词音频更新成功',
            data: result
        })
    } catch (error) {
        console.error('更新单词音频失败:', error)
        sendError(res, error, '更新单词音频失败')
    }
}

async function getWordsByIds(req, res) {
    try {
        const result = await textbookService.getWordsByIds(req.body)
        sendSuccess(res, {
            data: result.words,
            meta: { count: result.count }
        })
    } catch (error) {
        console.error('批量获取单词信息失败:', error)
        sendError(res, error, '批量获取单词信息失败')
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
