const { query } = require('../config/database')

class OcrResult {
    // 创建 OCR 识别结果
    static async createOcrResult(name) {
        try {
            const sql = `
                INSERT INTO ocr_result (name) 
                VALUES (?)
            `

            const result = await query(sql, [name])
            return {
                id: result.insertId,
                name: name,
                success: true
            }
        } catch (error) {
            console.error('创建 OCR 结果失败:', error)
            throw error
        }
    }

    // 获取所有 OCR 识别结果列表
    static async getAllOcrResults() {
        try {
            const sql = `
                SELECT 
                    id,
                    name,
                    create_time as createTime,
                    update_time as updateTime
                FROM ocr_result 
                ORDER BY create_time DESC
            `

            const results = await query(sql)
            return results
        } catch (error) {
            console.error('获取 OCR 结果列表失败:', error)
            throw error
        }
    }

    // 根据ID获取单个 OCR 识别结果
    static async getOcrResultById(id) {
        try {
            const sql = `
                SELECT 
                    id,
                    name,
                    create_time as createTime,
                    update_time as updateTime
                FROM ocr_result 
                WHERE id = ?
            `

            const results = await query(sql, [id])
            return results.length > 0 ? results[0] : null
        } catch (error) {
            console.error('获取 OCR 结果详情失败:', error)
            throw error
        }
    }

    // 分页获取 OCR 识别结果列表
    static async getOcrResultsByPage(page = 1, pageSize = 10) {
        try {
            const offset = (page - 1) * pageSize

            const sql = `
                SELECT 
                    id,
                    name,
                    create_time as createTime,
                    update_time as updateTime
                FROM ocr_result 
                ORDER BY create_time DESC
                LIMIT ? OFFSET ?
            `

            const countSql = 'SELECT COUNT(*) as total FROM ocr_result'

            const [results, countResult] = await Promise.all([query(sql, [pageSize, offset]), query(countSql)])

            return {
                results,
                pagination: {
                    page: parseInt(String(page), 10),
                    pageSize: parseInt(String(pageSize), 10),
                    total: countResult[0].total,
                    totalPages: Math.ceil(countResult[0].total / pageSize)
                }
            }
        } catch (error) {
            console.error('分页获取 OCR 结果列表失败:', error)
            throw error
        }
    }

    // 更新 OCR 识别结果
    static async updateOcrResult(id, name) {
        try {
            const sql = `
                UPDATE ocr_result 
                SET name = ?, update_time = CURRENT_TIMESTAMP
                WHERE id = ?
            `

            const result = await query(sql, [name, id])
            return result.affectedRows > 0
        } catch (error) {
            console.error('更新 OCR 结果失败:', error)
            throw error
        }
    }

    // 删除 OCR 识别结果
    static async deleteOcrResult(id) {
        try {
            const sql = 'DELETE FROM ocr_result WHERE id = ?'
            const result = await query(sql, [id])
            return result.affectedRows > 0
        } catch (error) {
            console.error('删除 OCR 结果失败:', error)
            throw error
        }
    }

    // 搜索 OCR 识别结果
    static async searchOcrResults(keyword) {
        try {
            const sql = `
                SELECT 
                    id,
                    name,
                    create_time as createTime,
                    update_time as updateTime
                FROM ocr_result 
                WHERE name LIKE ?
                ORDER BY create_time DESC
            `

            const searchParam = `%${keyword}%`
            const results = await query(sql, [searchParam])
            return results
        } catch (error) {
            console.error('搜索 OCR 结果失败:', error)
            throw error
        }
    }

    // 获取 OCR 统计信息
    static async getOcrStats() {
        try {
            const statsSql = `
                SELECT 
                    COUNT(*) as total,
                    MIN(create_time) as earliestCreateTime,
                    MAX(create_time) as latestCreateTime
                FROM ocr_result
            `

            const stats = await query(statsSql)
            return stats[0]
        } catch (error) {
            console.error('获取 OCR 统计信息失败:', error)
            throw error
        }
    }

    // 创建 OCR 单词
    static async createOcrWord(ocrdId, word, phonetic = '', meaning = '', audio_zh = '', audio_en = '') {
        try {
            const sql = `
                INSERT INTO ocr_word (ocrd_id, word, phonetic, meaning, audio_zh, audio_en) 
                VALUES (?, ?, ?, ?, ?, ?)
            `

            const result = await query(sql, [ocrdId, word, phonetic, meaning, audio_zh, audio_en])
            return {
                id: result.insertId,
                ocrdId: ocrdId,
                word: word,
                phonetic: phonetic,
                meaning: meaning,
                audio_zh: audio_zh,
                audio_en: audio_en,
                success: true
            }
        } catch (error) {
            console.error('创建 OCR 单词失败:', error)
            throw error
        }
    }

    // 批量创建 OCR 单词
    static async createOcrWordsBatch(ocrdId, words) {
        try {
            if (!Array.isArray(words) || words.length === 0) {
                throw new Error('单词列表不能为空')
            }

            const values = words.map((word) => [ocrdId, word.word, word.phonetic || '', word.meaning || '', word.audio_zh || '', word.audio_en || ''])
            const placeholders = words.map(() => '(?, ?, ?, ?, ?, ?)').join(',')

            const sql = `
                INSERT INTO ocr_word (ocrd_id, word, phonetic, meaning, audio_zh, audio_en) 
                VALUES ${placeholders}
            `

            const result = await query(sql, values.flat())
            return {
                insertedCount: result.affectedRows,
                success: true
            }
        } catch (error) {
            console.error('批量创建 OCR 单词失败:', error)
            throw error
        }
    }

    // 根据 OCR ID 获取所有单词
    static async getOcrWordsByOcrdId(ocrdId) {
        try {
            const sql = `
                SELECT 
                    id,
                    ocrd_id as ocrdId,
                    word,
                    phonetic,
                    meaning,
                    audio_zh,
                    audio_en,
                    create_time as createTime,
                    update_time as updateTime
                FROM ocr_word 
                WHERE ocrd_id = ?
                ORDER BY create_time DESC
            `

            const words = await query(sql, [ocrdId])
            return words
        } catch (error) {
            console.error('获取 OCR 单词列表失败:', error)
            throw error
        }
    }

    static async getOcrWordById(ocrdId, wordId) {
        const results = await query(
            `SELECT id, ocrd_id as ocrdId, word, phonetic, meaning, audio_zh, audio_en, create_time as createTime, update_time as updateTime
             FROM ocr_word WHERE ocrd_id = ? AND id = ? LIMIT 1`,
            [ocrdId, wordId]
        )
        return results[0] || null
    }

    static async updateOcrWord(ocrdId, wordId, word, phonetic, meaning, audio_zh, audio_en) {
        const result = await query(
            `UPDATE ocr_word
             SET word = ?, phonetic = ?, meaning = ?, audio_zh = ?, audio_en = ?, update_time = CURRENT_TIMESTAMP
             WHERE ocrd_id = ? AND id = ?`,
            [word, phonetic, meaning, audio_zh, audio_en, ocrdId, wordId]
        )
        return result.affectedRows > 0
    }

    static async deleteOcrWord(ocrdId, wordId) {
        const result = await query('DELETE FROM ocr_word WHERE ocrd_id = ? AND id = ?', [ocrdId, wordId])
        return result.affectedRows > 0
    }

    // 根据 OCR ID 分页获取单词
    static async getOcrWordsByPage(ocrdId, page = 1, pageSize = 10) {
        try {
            const offset = (page - 1) * pageSize

            const sql = `
                SELECT 
                    id,
                    ocrd_id as ocrdId,
                    word,
                    phonetic,
                    meaning,
                    audio_zh,
                    audio_en,
                    create_time as createTime,
                    update_time as updateTime
                FROM ocr_word 
                WHERE ocrd_id = ?
                ORDER BY create_time DESC
                LIMIT ? OFFSET ?
            `

            const countSql = 'SELECT COUNT(*) as total FROM ocr_word WHERE ocrd_id = ?'

            const [words, countResult] = await Promise.all([query(sql, [ocrdId, pageSize, offset]), query(countSql, [ocrdId])])

            return {
                words,
                pagination: {
                    page: parseInt(String(page), 10),
                    pageSize: parseInt(String(pageSize), 10),
                    total: countResult[0].total,
                    totalPages: Math.ceil(countResult[0].total / pageSize)
                }
            }
        } catch (error) {
            console.error('分页获取 OCR 单词失败:', error)
            throw error
        }
    }

    // 搜索 OCR 单词
    static async searchOcrWords(ocrdId, keyword) {
        try {
            const sql = `
                SELECT 
                    id,
                    ocrd_id as ocrdId,
                    word,
                    phonetic,
                    meaning,
                    audio_zh,
                    audio_en,
                    create_time as createTime,
                    update_time as updateTime
                FROM ocr_word 
                WHERE ocrd_id = ? 
                  AND (word LIKE ? OR meaning LIKE ?)
                ORDER BY word
            `

            const searchParam = `%${keyword}%`
            const words = await query(sql, [ocrdId, searchParam, searchParam])
            return words
        } catch (error) {
            console.error('搜索 OCR 单词失败:', error)
            throw error
        }
    }

    // 获取 OCR 单词统计信息
    static async getOcrWordStats(ocrdId) {
        try {
            const statsSql = `
                SELECT 
                    COUNT(*) as totalWords,
                    COUNT(DISTINCT word) as uniqueWords,
                    MIN(create_time) as earliestWordTime,
                    MAX(create_time) as latestWordTime
                FROM ocr_word
                WHERE ocrd_id = ?
            `

            const stats = await query(statsSql, [ocrdId])
            return stats[0]
        } catch (error) {
            console.error('获取 OCR 单词统计信息失败:', error)
            throw error
        }
    }
}

module.exports = OcrResult
