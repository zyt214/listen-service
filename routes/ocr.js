const express = require('express')
const OcrResult = require('../models/ocr')
const router = express.Router()

// 创建 OCR 识别结果
router.post('/', async (req, res) => {
    try {
        const { name } = req.body

        if (!name || name.trim() === '') {
            return res.status(400).json({
                success: false,
                message: '教材名称不能为空'
            })
        }

        const result = await OcrResult.createOcrResult(name.trim())

        res.status(201).json({
            success: true,
            message: 'OCR 识别结果创建成功',
            data: result
        })
    } catch (error) {
        console.error('创建 OCR 结果失败:', error)
        res.status(500).json({
            success: false,
            message: '创建 OCR 识别结果失败',
            error: error.message
        })
    }
})

// 获取所有 OCR 识别结果列表
router.get('/', async (req, res) => {
    try {
        const { page, pageSize, search } = req.query

        if (page || pageSize) {
            // 分页查询
            const result = await OcrResult.getOcrResultsByPage(parseInt(page) || 1, parseInt(pageSize) || 10)

            res.json({
                success: true,
                data: result.results,
                pagination: result.pagination
            })
        } else if (search) {
            // 搜索查询
            const results = await OcrResult.searchOcrResults(search)

            res.json({
                success: true,
                data: results,
                count: results.length
            })
        } else {
            // 获取全部列表
            const results = await OcrResult.getAllOcrResults()

            res.json({
                success: true,
                data: results,
                count: results.length
            })
        }
    } catch (error) {
        console.error('获取 OCR 结果列表失败:', error)
        res.status(500).json({
            success: false,
            message: '获取 OCR 识别结果列表失败',
            error: error.message
        })
    }
})

// 根据ID获取单个 OCR 识别结果
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'OCR 结果ID不能为空'
            })
        }

        const result = await OcrResult.getOcrResultById(id)

        if (!result) {
            return res.status(404).json({
                success: false,
                message: 'OCR 识别结果不存在'
            })
        }

        res.json({
            success: true,
            data: result
        })
    } catch (error) {
        console.error('获取 OCR 结果详情失败:', error)
        res.status(500).json({
            success: false,
            message: '获取 OCR 识别结果详情失败',
            error: error.message
        })
    }
})

// 更新 OCR 识别结果
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params
        const { name } = req.body

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'OCR 结果ID不能为空'
            })
        }

        if (!name || name.trim() === '') {
            return res.status(400).json({
                success: false,
                message: '教材名称不能为空'
            })
        }

        const exists = await OcrResult.getOcrResultById(id)
        if (!exists) {
            return res.status(404).json({
                success: false,
                message: 'OCR 识别结果不存在'
            })
        }

        const success = await OcrResult.updateOcrResult(id, name.trim())

        if (success) {
            res.json({
                success: true,
                message: 'OCR 识别结果更新成功'
            })
        } else {
            res.status(500).json({
                success: false,
                message: 'OCR 识别结果更新失败'
            })
        }
    } catch (error) {
        console.error('更新 OCR 结果失败:', error)
        res.status(500).json({
            success: false,
            message: '更新 OCR 识别结果失败',
            error: error.message
        })
    }
})

// 删除 OCR 识别结果
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'OCR 结果ID不能为空'
            })
        }

        const exists = await OcrResult.getOcrResultById(id)
        if (!exists) {
            return res.status(404).json({
                success: false,
                message: 'OCR 识别结果不存在'
            })
        }

        const success = await OcrResult.deleteOcrResult(id)

        if (success) {
            res.json({
                success: true,
                message: 'OCR 识别结果删除成功'
            })
        } else {
            res.status(500).json({
                success: false,
                message: 'OCR 识别结果删除失败'
            })
        }
    } catch (error) {
        console.error('删除 OCR 结果失败:', error)
        res.status(500).json({
            success: false,
            message: '删除 OCR 识别结果失败',
            error: error.message
        })
    }
})

// 获取 OCR 统计信息
router.get('/stats', async (req, res) => {
    try {
        const stats = await OcrResult.getOcrStats()

        res.json({
            success: true,
            data: stats
        })
    } catch (error) {
        console.error('获取 OCR 统计信息失败:', error)
        res.status(500).json({
            success: false,
            message: '获取 OCR 统计信息失败',
            error: error.message
        })
    }
})

// OCR Word 相关接口

// 创建 OCR 单词
router.post('/:id/words', async (req, res) => {
    try {
        const { id } = req.params
        const { word, phonetic, meaning, audio_zh = '', audio_en = '' } = req.body

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'OCR 结果ID不能为空'
            })
        }

        if (!word || word.trim() === '') {
            return res.status(400).json({
                success: false,
                message: '单词不能为空'
            })
        }

        if (!meaning || meaning.trim() === '') {
            return res.status(400).json({
                success: false,
                message: '中文释义不能为空'
            })
        }

        // 检查 OCR 结果是否存在
        const ocrResult = await OcrResult.getOcrResultById(id)
        if (!ocrResult) {
            return res.status(404).json({
                success: false,
                message: 'OCR 识别结果不存在'
            })
        }

        const result = await OcrResult.createOcrWord(id, word.trim(), phonetic || '', meaning.trim(), audio_zh, audio_en)

        res.status(201).json({
            success: true,
            message: 'OCR 单词创建成功',
            data: result
        })
    } catch (error) {
        console.error('创建 OCR 单词失败:', error)
        res.status(500).json({
            success: false,
            message: '创建 OCR 单词失败',
            error: error.message
        })
    }
})

// 批量创建 OCR 单词
router.post('/:id/words/batch', async (req, res) => {
    try {
        const { id } = req.params
        const { words } = req.body

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'OCR 结果ID不能为空'
            })
        }

        if (!Array.isArray(words) || words.length === 0) {
            return res.status(400).json({
                success: false,
                message: '单词列表不能为空'
            })
        }

        // 检查 OCR 结果是否存在
        const ocrResult = await OcrResult.getOcrResultById(id)
        if (!ocrResult) {
            return res.status(404).json({
                success: false,
                message: 'OCR 识别结果不存在'
            })
        }

        // 验证每个单词的必填字段
        for (const word of words) {
            if (!word.word || word.word.trim() === '') {
                return res.status(400).json({
                    success: false,
                    message: '单词不能为空'
                })
            }
            if (!word.meaning || word.meaning.trim() === '') {
                return res.status(400).json({
                    success: false,
                    message: '中文释义不能为空'
                })
            }
        }

        const result = await OcrResult.createOcrWordsBatch(id, words)

        res.status(201).json({
            success: true,
            message: `批量创建 OCR 单词成功，共创建 ${result.insertedCount} 个单词`,
            data: result
        })
    } catch (error) {
        console.error('批量创建 OCR 单词失败:', error)
        res.status(500).json({
            success: false,
            message: '批量创建 OCR 单词失败',
            error: error.message
        })
    }
})

// 获取 OCR 结果的所有单词
router.get('/:id/words', async (req, res) => {
    try {
        const { id } = req.params
        const { page, pageSize, search } = req.query

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'OCR 结果ID不能为空'
            })
        }

        // 检查 OCR 结果是否存在
        const ocrResult = await OcrResult.getOcrResultById(id)
        if (!ocrResult) {
            return res.status(404).json({
                success: false,
                message: 'OCR 识别结果不存在'
            })
        }

        if (page || pageSize) {
            // 分页查询
            const result = await OcrResult.getOcrWordsByPage(id, parseInt(page) || 1, parseInt(pageSize) || 10)

            res.json({
                success: true,
                data: {
                    ocrResult: ocrResult,
                    words: result.words,
                    pagination: result.pagination
                }
            })
        } else if (search) {
            // 搜索查询
            const words = await OcrResult.searchOcrWords(id, search)

            res.json({
                success: true,
                data: {
                    ocrResult: ocrResult,
                    words: words,
                    count: words.length
                }
            })
        } else {
            // 获取全部列表
            const words = await OcrResult.getOcrWordsByOcrdId(id)

            res.json({
                success: true,
                data: {
                    ocrResult: ocrResult,
                    words: words,
                    count: words.length
                }
            })
        }
    } catch (error) {
        console.error('获取 OCR 单词列表失败:', error)
        res.status(500).json({
            success: false,
            message: '获取 OCR 单词列表失败',
            error: error.message
        })
    }
})

// 获取 OCR 单词统计信息
router.get('/:id/words/stats', async (req, res) => {
    try {
        const { id } = req.params

        if (!id) {
            return res.status(400).json({
                success: false,
                message: 'OCR 结果ID不能为空'
            })
        }

        // 检查 OCR 结果是否存在
        const ocrResult = await OcrResult.getOcrResultById(id)
        if (!ocrResult) {
            return res.status(404).json({
                success: false,
                message: 'OCR 识别结果不存在'
            })
        }

        const stats = await OcrResult.getOcrWordStats(id)

        res.json({
            success: true,
            data: {
                ocrResult: ocrResult,
                stats: stats
            }
        })
    } catch (error) {
        console.error('获取 OCR 单词统计信息失败:', error)
        res.status(500).json({
            success: false,
            message: '获取 OCR 单词统计信息失败',
            error: error.message
        })
    }
})

module.exports = router
