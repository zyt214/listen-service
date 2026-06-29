const textbookService = require('../services/textbookService')
const { sendError } = require('./controllerUtils')

async function listTextbooks(req, res) {
    try {
        const result = await textbookService.listTextbooks(req.query)

        if (result.type === 'page') {
            return res.json({
                success: true,
                data: result.result.textbooks,
                pagination: result.result.pagination
            })
        }

        res.json({
            success: true,
            data: result.data,
            count: result.count
        })
    } catch (error) {
        console.error('获取 textbook 列表失败:', error)
        sendError(res, error, '获取教材列表失败')
    }
}

async function getTextbook(req, res) {
    try {
        const textbook = await textbookService.getTextbook(req.params.id)
        res.json({
            success: true,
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
        res.json({
            success: true,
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
        res.json({
            success: true,
            data: result.words,
            count: result.count,
            filter: result.filter
        })
    } catch (error) {
        console.error('获取教材单词列表失败:', error)
        sendError(res, error, '获取教材单词列表失败')
    }
}

async function listUnits(req, res) {
    try {
        const result = await textbookService.listUnits(req.params.id)
        res.json({
            success: true,
            data: result.units,
            totalUnits: result.totalUnits,
            totalWords: result.totalWords
        })
    } catch (error) {
        console.error('获取教材单元列表失败:', error)
        sendError(res, error, '获取教材单元列表失败')
    }
}

async function searchWords(req, res) {
    try {
        const result = await textbookService.searchWords(req.params.id, req.query)
        res.json({
            success: true,
            data: result.words,
            count: result.count
        })
    } catch (error) {
        console.error('搜索教材单词失败:', error)
        sendError(res, error, '搜索教材单词失败')
    }
}

async function batchUpdateWordAudio(req, res) {
    try {
        const result = await textbookService.batchUpdateWordAudio(req.body)
        res.json({
            success: true,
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
        res.json({
            success: true,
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
        res.json({
            success: true,
            data: result.words,
            count: result.count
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
