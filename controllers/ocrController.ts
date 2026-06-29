const ocrService = require('../services/ocrService')
const { sendError } = require('./controllerUtils')

async function createOcrResult(req, res) {
    try {
        const result = await ocrService.createOcrResult(req.body)
        res.status(201).json({
            success: true,
            message: 'OCR 识别结果创建成功',
            data: result
        })
    } catch (error) {
        console.error('创建 OCR 结果失败:', error)
        sendError(res, error, '创建 OCR 识别结果失败')
    }
}

async function listOcrResults(req, res) {
    try {
        const result = await ocrService.listOcrResults(req.query)

        if (result.type === 'page') {
            return res.json({
                success: true,
                data: result.result.results,
                pagination: result.result.pagination
            })
        }

        res.json({
            success: true,
            data: result.data,
            count: result.count
        })
    } catch (error) {
        console.error('获取 OCR 结果列表失败:', error)
        sendError(res, error, '获取 OCR 识别结果列表失败')
    }
}

async function getOcrResult(req, res) {
    try {
        const result = await ocrService.getOcrResult(req.params.id)
        res.json({
            success: true,
            data: result
        })
    } catch (error) {
        console.error('获取 OCR 结果详情失败:', error)
        sendError(res, error, '获取 OCR 识别结果详情失败')
    }
}

async function updateOcrResult(req, res) {
    try {
        await ocrService.updateOcrResult(req.params.id, req.body)
        res.json({
            success: true,
            message: 'OCR 识别结果更新成功'
        })
    } catch (error) {
        console.error('更新 OCR 结果失败:', error)
        sendError(res, error, '更新 OCR 识别结果失败')
    }
}

async function deleteOcrResult(req, res) {
    try {
        await ocrService.deleteOcrResult(req.params.id)
        res.json({
            success: true,
            message: 'OCR 识别结果删除成功'
        })
    } catch (error) {
        console.error('删除 OCR 结果失败:', error)
        sendError(res, error, '删除 OCR 识别结果失败')
    }
}

async function getOcrStats(req, res) {
    try {
        const stats = await ocrService.getOcrStats()
        res.json({
            success: true,
            data: stats
        })
    } catch (error) {
        console.error('获取 OCR 统计信息失败:', error)
        sendError(res, error, '获取 OCR 统计信息失败')
    }
}

async function createOcrWord(req, res) {
    try {
        const result = await ocrService.createOcrWord(req.params.id, req.body)
        res.status(201).json({
            success: true,
            message: 'OCR 单词创建成功',
            data: result
        })
    } catch (error) {
        console.error('创建 OCR 单词失败:', error)
        sendError(res, error, '创建 OCR 单词失败')
    }
}

async function createOcrWordsBatch(req, res) {
    try {
        const result = await ocrService.createOcrWordsBatch(req.params.id, req.body)
        res.status(201).json({
            success: true,
            message: `批量创建 OCR 单词成功，共创建 ${result.insertedCount} 个单词`,
            data: result
        })
    } catch (error) {
        console.error('批量创建 OCR 单词失败:', error)
        sendError(res, error, '批量创建 OCR 单词失败')
    }
}

async function listOcrWords(req, res) {
    try {
        const result = await ocrService.listOcrWords(req.params.id, req.query)
        res.json({
            success: true,
            data: result
        })
    } catch (error) {
        console.error('获取 OCR 单词列表失败:', error)
        sendError(res, error, '获取 OCR 单词列表失败')
    }
}

async function getOcrWordStats(req, res) {
    try {
        const result = await ocrService.getOcrWordStats(req.params.id)
        res.json({
            success: true,
            data: result
        })
    } catch (error) {
        console.error('获取 OCR 单词统计信息失败:', error)
        sendError(res, error, '获取 OCR 单词统计信息失败')
    }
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
    getOcrWordStats
}
