const ocrService = require('../services/ocrService')
const { sendError, sendSuccess } = require('./controllerUtils')

async function createOcrResult(req, res) {
    try {
        const result = await ocrService.createOcrResult(req.body)
        sendSuccess(res, {
            message: 'OCR 识别结果创建成功',
            data: result
        }, 201)
    } catch (error) {
        console.error('创建 OCR 结果失败:', error)
        sendError(res, error, '创建 OCR 识别结果失败')
    }
}

async function listOcrResults(req, res) {
    try {
        const result = await ocrService.listOcrResults(req.query)

        if (result.type === 'page') {
            return sendSuccess(res, {
                data: result.result.results,
                meta: { pagination: result.result.pagination }
            })
        }

        sendSuccess(res, {
            data: result.data,
            meta: { count: result.count }
        })
    } catch (error) {
        console.error('获取 OCR 结果列表失败:', error)
        sendError(res, error, '获取 OCR 识别结果列表失败')
    }
}

async function getOcrResult(req, res) {
    try {
        const result = await ocrService.getOcrResult(req.params.id)
        sendSuccess(res, {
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
        sendSuccess(res, {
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
        sendSuccess(res, {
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
        sendSuccess(res, {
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
        sendSuccess(res, {
            message: 'OCR 单词创建成功',
            data: result
        }, 201)
    } catch (error) {
        console.error('创建 OCR 单词失败:', error)
        sendError(res, error, '创建 OCR 单词失败')
    }
}

async function createOcrWordsBatch(req, res) {
    try {
        const result = await ocrService.createOcrWordsBatch(req.params.id, req.body)
        sendSuccess(res, {
            message: `批量创建 OCR 单词成功，共创建 ${result.insertedCount} 个单词`,
            data: result
        }, 201)
    } catch (error) {
        console.error('批量创建 OCR 单词失败:', error)
        sendError(res, error, '批量创建 OCR 单词失败')
    }
}

async function listOcrWords(req, res) {
    try {
        const result = await ocrService.listOcrWords(req.params.id, req.query)
        sendSuccess(res, {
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
        sendSuccess(res, {
            data: result
        })
    } catch (error) {
        console.error('获取 OCR 单词统计信息失败:', error)
        sendError(res, error, '获取 OCR 单词统计信息失败')
    }
}

async function updateOcrWord(req, res) {
    try {
        const result = await ocrService.updateOcrWord(req.params.id, req.params.wordId, req.body)
        sendSuccess(res, {
            message: 'OCR 单词更新成功',
            data: result
        })
    } catch (error) {
        console.error('更新 OCR 单词失败:', error)
        sendError(res, error, '更新 OCR 单词失败')
    }
}

async function deleteOcrWord(req, res) {
    try {
        await ocrService.deleteOcrWord(req.params.id, req.params.wordId)
        sendSuccess(res, { message: 'OCR 单词删除成功' })
    } catch (error) {
        console.error('删除 OCR 单词失败:', error)
        sendError(res, error, '删除 OCR 单词失败')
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
    getOcrWordStats,
    updateOcrWord,
    deleteOcrWord
}
