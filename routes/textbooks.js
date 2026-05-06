const express = require('express')
const Textbook = require('../models/textbook')
const router = express.Router()

// 获取所有 textbook 列表
router.get('/', async (req, res) => {
    try {
        const { page, pageSize } = req.query

        if (page || pageSize) {
            // 分页查询
            const result = await Textbook.getTextbooksByPage(parseInt(page) || 1, parseInt(pageSize) || 10)

            res.json({
                success: true,
                data: result.textbooks,
                pagination: result.pagination
            })
        } else {
            // 获取全部列表
            const textbooks = await Textbook.getAllTextbooks()

            res.json({
                success: true,
                data: textbooks,
                count: textbooks.length
            })
        }
    } catch (error) {
        console.error('获取 textbook 列表失败:', error)
        res.status(500).json({
            success: false,
            message: '获取教材列表失败',
            error: error.message
        })
    }
})

// 根据ID获取单个 textbook
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params

        if (!id) {
            return res.status(400).json({
                success: false,
                message: '教材ID不能为空'
            })
        }

        const textbook = await Textbook.getTextbookById(id)

        if (!textbook) {
            return res.status(404).json({
                success: false,
                message: '教材不存在'
            })
        }

        res.json({
            success: true,
            data: textbook
        })
    } catch (error) {
        console.error('获取 textbook 详情失败:', error)
        res.status(500).json({
            success: false,
            message: '获取教材详情失败',
            error: error.message
        })
    }
})

// 按出版社分组获取教材
router.get('/group/publisher', async (req, res) => {
    try {
        const textbooksByPublisher = await Textbook.getTextbooksByPublisher()

        res.json({
            success: true,
            data: textbooksByPublisher
        })
    } catch (error) {
        console.error('按出版社分组获取教材失败:', error)
        res.status(500).json({
            success: false,
            message: '按出版社分组获取教材失败',
            error: error.message
        })
    }
})

// 根据教材ID获取单词列表，支持unit_name筛选
router.get('/:id/words', async (req, res) => {
    try {
        const { id } = req.params
        const { unit_name } = req.query

        if (!id) {
            return res.status(400).json({
                success: false,
                message: '教材ID不能为空'
            })
        }

        const words = await Textbook.getWordsByBookId(id, unit_name || null)

        res.json({
            success: true,
            data: words,
            count: words.length,
            filter: unit_name ? { unit_name } : null
        })
    } catch (error) {
        console.error('获取教材单词列表失败:', error)
        res.status(500).json({
            success: false,
            message: '获取教材单词列表失败',
            error: error.message
        })
    }
})

// 获取教材的单元列表
router.get('/:id/units', async (req, res) => {
    try {
        const { id } = req.params

        if (!id) {
            return res.status(400).json({
                success: false,
                message: '教材ID不能为空'
            })
        }

        const units = await Textbook.getUnitsByBookId(id)

        res.json({
            success: true,
            data: units,
            totalUnits: units.length,
            totalWords: units.reduce((sum, unit) => sum + unit.wordCount, 0)
        })
    } catch (error) {
        console.error('获取教材单元列表失败:', error)
        res.status(500).json({
            success: false,
            message: '获取教材单元列表失败',
            error: error.message
        })
    }
})

// 搜索教材中的单词
router.get('/:id/words/search', async (req, res) => {
    try {
        const { id } = req.params
        const { keyword } = req.query

        if (!id) {
            return res.status(400).json({
                success: false,
                message: '教材ID不能为空'
            })
        }

        if (!keyword) {
            return res.status(400).json({
                success: false,
                message: '搜索关键词不能为空'
            })
        }

        const words = await Textbook.searchWordsInBook(id, keyword)

        res.json({
            success: true,
            data: words,
            count: words.length
        })
    } catch (error) {
        console.error('搜索教材单词失败:', error)
        res.status(500).json({
            success: false,
            message: '搜索教材单词失败',
            error: error.message
        })
    }
})

// 批量更新单词音频字段
router.put('/words/audio/batch', async (req, res) => {
    try {
        const { words } = req.body

        if (!Array.isArray(words) || words.length === 0) {
            return res.status(400).json({
                success: false,
                message: '单词数据列表不能为空'
            })
        }

        // 验证数据格式
        for (const wordData of words) {
            if (!wordData.id) {
                return res.status(400).json({
                    success: false,
                    message: '单词ID不能为空'
                })
            }
            if (!wordData.word) {
                return res.status(400).json({
                    success: false,
                    message: '单词不能为空'
                })
            }
        }

        const result = await Textbook.batchUpdateWordAudio(words)

        res.json({
            success: true,
            message: `批量更新单词音频成功，共处理 ${result.totalCount} 个单词，成功 ${result.updatedCount} 个，失败 ${result.failedCount} 个`,
            data: result
        })
    } catch (error) {
        console.error('批量更新单词音频失败:', error)
        res.status(500).json({
            success: false,
            message: '批量更新单词音频失败',
            error: error.message
        })
    }
})

// 更新单个单词音频字段
router.put('/words/:id/audio', async (req, res) => {
    try {
        const { id } = req.params
        const { word, audio_zh, audio_en } = req.body

        if (!id) {
            return res.status(400).json({
                success: false,
                message: '单词ID不能为空'
            })
        }

        if (!word) {
            return res.status(400).json({
                success: false,
                message: '单词不能为空'
            })
        }

        const result = await Textbook.updateWordAudio(id, word, audio_zh, audio_en)

        if (result.success) {
            res.json({
                success: true,
                message: '单词音频更新成功',
                data: result
            })
        } else {
            res.status(404).json({
                success: false,
                message: '单词不存在或更新失败'
            })
        }
    } catch (error) {
        console.error('更新单词音频失败:', error)
        res.status(500).json({
            success: false,
            message: '更新单词音频失败',
            error: error.message
        })
    }
})

// 根据ID批量获取单词信息（用于验证）
router.post('/words/batch', async (req, res) => {
    try {
        const { wordIds } = req.body

        if (!Array.isArray(wordIds) || wordIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: '单词ID列表不能为空'
            })
        }

        const words = await Textbook.getWordsByIds(wordIds)

        res.json({
            success: true,
            data: words,
            count: words.length
        })
    } catch (error) {
        console.error('批量获取单词信息失败:', error)
        res.status(500).json({
            success: false,
            message: '批量获取单词信息失败',
            error: error.message
        })
    }
})

module.exports = router
