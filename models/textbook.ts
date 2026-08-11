const { query } = require('../config/database')

class Textbook {
    // 获取所有教材列表（支持搜索）
    static async getAllTextbooks(search = '') {
        try {
            let sql = `
                SELECT 
                    id,
                    bookName,
                    approvalInfo,
                    award,
                    publisher,
                    order_num as grade,
                    compilationUnit,
                    chiefEditor as author,
                    firstEdition,
                    coreUnitCount,
                    fullModuleList,
                    create_time as createdAt,
                    update_time as updatedAt
                FROM booktext 
            `

            if (search) {
                sql += ` WHERE bookName LIKE ? OR chiefEditor LIKE ? OR publisher LIKE ?`
                const searchParam = `%${search}%`
                const textbooks = await query(sql, [searchParam, searchParam, searchParam])
                return textbooks
            } else {
                sql += ` ORDER BY create_time DESC`
                const textbooks = await query(sql)
                return textbooks
            }
        } catch (error) {
            console.error('获取教材列表失败:', error)
            throw error
        }
    }

    // 根据ID获取单个教材详情
    static async getTextbookById(id) {
        try {
            const sql = `
                SELECT 
                    id,
                    bookName,
                    approvalInfo,
                    award,
                    publisher,
                    order_num as grade,
                    compilationUnit,
                    chiefEditor as author,
                    firstEdition,
                    coreUnitCount,
                    fullModuleList,
                    create_time as createdAt,
                    update_time as updatedAt
                FROM booktext 
                WHERE id = ?
            `

            const textbooks = await query(sql, [id])
            return textbooks.length > 0 ? textbooks[0] : null
        } catch (error) {
            console.error('获取教材详情失败:', error)
            throw error
        }
    }

    // 分页获取教材列表（支持搜索）
    static async getTextbooksByPage(page = 1, pageSize = 10, search = '') {
        try {
            const offset = (page - 1) * pageSize
            let sql = `
                SELECT 
                    id,
                    bookName,
                    approvalInfo,
                    award,
                    publisher,
                    order_num as grade,
                    compilationUnit,
                    chiefEditor as author,
                    firstEdition,
                    coreUnitCount,
                    fullModuleList,
                    create_time as createdAt,
                    update_time as updatedAt
                FROM booktext 
            `

            let countSql = 'SELECT COUNT(*) as total FROM booktext'
            let params = []
            let countParams = []

            if (search) {
                const searchCondition = ` WHERE bookName LIKE ? OR chiefEditor LIKE ? OR publisher LIKE ?`
                const searchParam = `%${search}%`
                sql += searchCondition
                countSql += searchCondition
                params = [searchParam, searchParam, searchParam]
                countParams = [searchParam, searchParam, searchParam]
            }

            sql += ` ORDER BY create_time DESC LIMIT ? OFFSET ?`
            params.push(pageSize, offset)

            const [textbooks, countResult] = await Promise.all([query(sql, params), query(countSql, countParams)])

            return {
                textbooks,
                pagination: {
                    page: parseInt(String(page), 10),
                    pageSize: parseInt(String(pageSize), 10),
                    total: countResult[0].total,
                    totalPages: Math.ceil(countResult[0].total / pageSize)
                }
            }
        } catch (error) {
            console.error('分页获取教材列表失败:', error)
            throw error
        }
    }

    // 获取教材统计信息
    static async getTextbookStats() {
        try {
            const statsSql = `
                SELECT 
                    COUNT(*) as total,
                    COUNT(DISTINCT publisher) as publisherCount,
                    COUNT(DISTINCT chiefEditor) as authorCount,
                    MIN(firstEdition) as oldestEdition,
                    MAX(firstEdition) as latestEdition,
                    AVG(coreUnitCount) as avgUnitCount,
                    COUNT(DISTINCT award) as awardCount
                FROM booktext
            `

            const stats = await query(statsSql)
            return stats[0]
        } catch (error) {
            console.error('获取教材统计信息失败:', error)
            throw error
        }
    }

    // 按年级分组获取教材
    static async getTextbooksByGrade() {
        try {
            const sql = `
                SELECT 
                    order_num as grade,
                    COUNT(*) as count,
                    GROUP_CONCAT(bookName) as bookNames
                FROM booktext 
                GROUP BY order_num 
                ORDER BY order_num ASC
            `

            const result = await query(sql)
            return result
        } catch (error) {
            console.error('按年级分组获取教材失败:', error)
            throw error
        }
    }

    // 按出版社分组获取教材
    static async getTextbooksByPublisher() {
        try {
            const sql = `
                SELECT 
                    publisher,
                    COUNT(*) as count,
                    GROUP_CONCAT(bookName) as bookNames
                FROM booktext 
                WHERE publisher != ''
                GROUP BY publisher 
                ORDER BY count DESC
            `

            const result = await query(sql)
            return result
        } catch (error) {
            console.error('按出版社分组获取教材失败:', error)
            throw error
        }
    }

    // 根据教材ID获取单词列表，支持unit_name筛选
    static async getWordsByBookId(bookId, unitName = null) {
        try {
            let sql = `
                SELECT 
                    id,
                    word,
                    phonetic,
                    meaning,
                    page,
                    audio_zh,
                    audio_en,
                    unit_name,
                    create_time as createTime,
                    update_time as updateTime
                FROM word
                WHERE book_id = ?
            `

            const params = [bookId]

            if (unitName) {
                sql += ` AND unit_name = ?`
                params.push(unitName)
            }

            const words = await query(sql, params)
            return words
        } catch (error) {
            console.error('获取教材单词列表失败:', error)
            throw error
        }
    }

    // 获取教材的单元列表
    static async getUnitsByBookId(bookId) {
        try {
            const sql = `
                SELECT 
                    unit_name,
                    COUNT(*) as wordCount
                FROM word
                WHERE book_id = ?
                GROUP BY unit_name
                ORDER BY 
                    CASE 
                        WHEN unit_name REGEXP '^[0-9]+' THEN CAST(SUBSTRING_INDEX(unit_name, ' ', 1) AS UNSIGNED)
                        ELSE 999
                    END,
                    unit_name
            `

            const result = await query(sql, [bookId])
            return result.map((item) => ({
                unitName: item.unit_name,
                wordCount: item.wordCount
            }))
        } catch (error) {
            console.error('获取教材单元列表失败:', error)
            throw error
        }
    }

    // 搜索教材中的单词
    static async searchWordsInBook(bookId, keyword) {
        try {
            const sql = `
                SELECT 
                    id,
                    word,
                    phonetic,
                    meaning,
                    page,
                    unit_name,
                    create_time as createTime,
                    update_time as updateTime
                FROM word
                WHERE book_id = ? 
                  AND (word LIKE ? OR meaning LIKE ?)
                ORDER BY unit_name, word
            `

            const searchParam = `%${keyword}%`
            const words = await query(sql, [bookId, searchParam, searchParam])
            return words
        } catch (error) {
            console.error('搜索教材单词失败:', error)
            throw error
        }
    }

    // 批量更新单词的音频字段
    static async batchUpdateWordAudio(wordsData) {
        try {
            if (!Array.isArray(wordsData) || wordsData.length === 0) {
                throw new Error('单词数据列表不能为空')
            }

            // 验证数据格式
            for (const wordData of wordsData) {
                if (!wordData.word) {
                    throw new Error('单词不能为空')
                }
            }

            // 使用事务确保批量更新的原子性
            const connection = await require('../config/database').pool.getConnection()

            try {
                await connection.beginTransaction()

                const updatePromises = wordsData.map(async (wordData) => {
                    const hasId = Boolean(wordData.id)
                    const sql = hasId
                        ? `
                        UPDATE word 
                        SET 
                            audio_zh = ?,
                            audio_en = ?,
                            update_time = CURRENT_TIMESTAMP
                        WHERE id = ? AND word = ?
                    `
                        : `
                        UPDATE word 
                        SET 
                            audio_zh = ?,
                            audio_en = ?,
                            update_time = CURRENT_TIMESTAMP
                        WHERE word = ?
                    `

                    const params = hasId
                        ? [wordData.audio_zh || null, wordData.audio_en || null, wordData.id, wordData.word]
                        : [wordData.audio_zh || null, wordData.audio_en || null, wordData.word]

                    const result = await connection.execute(sql, params)

                    return {
                        id: wordData.id || null,
                        word: wordData.word,
                        affectedRows: result[0].affectedRows,
                        success: result[0].affectedRows > 0
                    }
                })

                const results = await Promise.all(updatePromises)
                await connection.commit()

                return {
                    success: true,
                    totalCount: wordsData.length,
                    updatedCount: results.filter((r) => r.success).length,
                    failedCount: results.filter((r) => !r.success).length,
                    details: results
                }
            } catch (error) {
                await connection.rollback()
                throw error
            } finally {
                connection.release()
            }
        } catch (error) {
            console.error('批量更新单词音频失败:', error)
            throw error
        }
    }

    // 根据ID批量获取单词信息（用于验证）
    static async getWordsByIds(wordIds) {
        try {
            if (!Array.isArray(wordIds) || wordIds.length === 0) {
                return []
            }

            const placeholders = wordIds.map(() => '?').join(',')
            const sql = `
                SELECT 
                    id,
                    word,
                    audio_zh,
                    audio_en,
                    create_time as createTime,
                    update_time as updateTime
                FROM word
                WHERE id IN (${placeholders})
            `

            const words = await query(sql, wordIds)
            return words
        } catch (error) {
            console.error('根据ID批量获取单词失败:', error)
            throw error
        }
    }

    // 更新单个单词的音频字段
    static async updateWordAudio(id, word, audio_zh = null, audio_en = null) {
        try {
            const sql = `
                UPDATE word 
                SET 
                    audio_zh = ?,
                    audio_en = ?,
                    update_time = CURRENT_TIMESTAMP
                WHERE id = ? AND word = ?
            `

            const result = await query(sql, [audio_zh, audio_en, id, word])

            return {
                success: result.affectedRows > 0,
                affectedRows: result.affectedRows
            }
        } catch (error) {
            console.error('更新单词音频失败:', error)
            throw error
        }
    }
}

module.exports = Textbook
