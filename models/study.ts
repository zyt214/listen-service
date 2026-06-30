const { query } = require('../config/database')

function normalizeWord(word: any) {
    return {
        word: word.word || word.english || '',
        meaning: word.meaning || word.chinese || '',
        userAnswer: word.userAnswer || word.user_answer || '',
        isCorrect: Boolean(word.isCorrect ?? word.is_correct ?? false),
        audioEn: word.audio_en || word.audioEn || word.audio || '',
        audioZh: word.audio_zh || word.audioZh || ''
    }
}

function normalizeErrorWord(word: any) {
    return {
        word: word.word || word.english || word.dictationWord || '',
        meaning: word.meaning || word.chinese || '',
        dictationWord: word.dictationWord || word.dictation_word || word.word || word.english || '',
        recognizedWord: word.recognizedWord || word.recognized_word || '',
        audioEn: word.audio_en || word.audioEn || '',
        audioZh: word.audio_zh || word.audioZh || ''
    }
}

function normalizeExamWord(word: any) {
    return {
        word: word.word || word.english || '',
        meaning: word.meaning || word.chinese || '',
        userAnswer: word.userAnswer || word.user_answer || '',
        isCorrect: word.isCorrect ?? word.is_correct ?? null,
        audioEn: word.audio_en || word.audioEn || word.audio || '',
        audioZh: word.audio_zh || word.audioZh || ''
    }
}

function toDateString(value: any) {
    if (!value) return ''
    return new Date(value).toISOString().split('T')[0]
}

function getPaginationSql(page: number, pageSize: number) {
    const safePage = Number.isInteger(page) && page > 0 ? page : 1
    const safePageSize = Number.isInteger(pageSize) && pageSize > 0 ? pageSize : 10
    const offset = (safePage - 1) * safePageSize

    return {
        page: safePage,
        pageSize: safePageSize,
        offset,
        limitSql: `LIMIT ${safePageSize} OFFSET ${offset}`
    }
}

class Study {
    static async createDictationRecord(userId: number | string, payload: any) {
        const words = Array.isArray(payload.words) ? payload.words.map(normalizeWord) : []
        const wordCount = Number(payload.wordCount ?? words.length)
        const correctCount = Number(payload.correctCount ?? words.filter((word) => word.isCorrect).length)
        const wrongCount = Number(payload.wrongCount ?? Math.max(wordCount - correctCount, 0))
        const accuracy = wordCount > 0 ? Number(((correctCount / wordCount) * 100).toFixed(2)) : 0

        const result = await query(
            `
                INSERT INTO study_dictation_records
                    (user_id, textbook_name, unit_name, word_count, correct_count, wrong_count, accuracy, started_at, finished_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                userId,
                payload.textbook || payload.textbookName || '',
                payload.unit || payload.unitName || '',
                wordCount,
                correctCount,
                wrongCount,
                accuracy,
                payload.startedAt || null,
                payload.finishedAt || new Date()
            ]
        )

        const recordId = result.insertId
        if (words.length > 0) {
            const placeholders = words.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(',')
            const values = words.flatMap((word) => [
                recordId,
                word.word,
                word.meaning,
                word.userAnswer,
                word.isCorrect ? 1 : 0,
                word.audioEn,
                word.audioZh
            ])
            await query(
                `
                    INSERT INTO study_dictation_words
                        (record_id, word, meaning, user_answer, is_correct, audio_en, audio_zh)
                    VALUES ${placeholders}
                `,
                values
            )
        }

        return this.getDictationRecordById(userId, recordId)
    }

    static async listDictationRecords(userId: number | string, page = 1, pageSize = 10) {
        const pagination = getPaginationSql(page, pageSize)
        const rows = await query(
            `
                SELECT
                    id,
                    textbook_name as textbook,
                    unit_name as unit,
                    word_count as wordCount,
                    correct_count as correctCount,
                    wrong_count as wrongCount,
                    accuracy,
                    finished_at as finishedAt,
                    create_time as createTime
                FROM study_dictation_records
                WHERE user_id = ?
                ORDER BY finished_at DESC, id DESC
                ${pagination.limitSql}
            `,
            [userId]
        )
        const countRows = await query('SELECT COUNT(*) as total FROM study_dictation_records WHERE user_id = ?', [userId])

        return {
            records: rows.map((row) => ({
                ...row,
                date: toDateString(row.finishedAt),
                words: []
            })),
            pagination: {
                page: pagination.page,
                pageSize: pagination.pageSize,
                total: countRows[0].total,
                totalPages: Math.ceil(countRows[0].total / pagination.pageSize)
            }
        }
    }

    static async getDictationRecordById(userId: number | string, id: number | string) {
        const rows = await query(
            `
                SELECT
                    id,
                    textbook_name as textbook,
                    unit_name as unit,
                    word_count as wordCount,
                    correct_count as correctCount,
                    wrong_count as wrongCount,
                    accuracy,
                    finished_at as finishedAt,
                    create_time as createTime
                FROM study_dictation_records
                WHERE user_id = ? AND id = ?
                LIMIT 1
            `,
            [userId, id]
        )

        if (rows.length === 0) return null

        const words = await query(
            `
                SELECT
                    id,
                    word as english,
                    meaning as chinese,
                    user_answer as userAnswer,
                    is_correct as isCorrect,
                    audio_en,
                    audio_zh
                FROM study_dictation_words
                WHERE record_id = ?
                ORDER BY id ASC
            `,
            [id]
        )

        return {
            ...rows[0],
            date: toDateString(rows[0].finishedAt),
            words
        }
    }

    static async deleteDictationRecord(userId: number | string, id: number | string) {
        const result = await query('DELETE FROM study_dictation_records WHERE user_id = ? AND id = ?', [userId, id])
        return result.affectedRows > 0
    }

    static async clearDictationRecords(userId: number | string) {
        await query('DELETE FROM study_dictation_records WHERE user_id = ?', [userId])
    }

    static async createErrorBookRecord(userId: number | string, payload: any) {
        const wrongWords = Array.isArray(payload.wrongWords) ? payload.wrongWords.map(normalizeErrorWord) : []
        const totalWords = Number(payload.totalWords ?? payload.wordCount ?? wrongWords.length)
        const correctCount = Number(payload.correctCount ?? 0)
        const errorCount = Number(payload.errorCount ?? wrongWords.length)

        const result = await query(
            `
                INSERT INTO study_error_book_records
                    (user_id, source_type, source_record_id, textbook_name, unit_name, total_words, correct_count, error_count)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                userId,
                payload.sourceType || 'photo_correction',
                payload.sourceRecordId || null,
                payload.textbook || payload.textbookName || '',
                payload.unit || payload.unitName || '',
                totalWords,
                correctCount,
                errorCount
            ]
        )

        const recordId = result.insertId
        if (wrongWords.length > 0) {
            const placeholders = wrongWords.map(() => '(?, ?, ?, ?, ?, ?, ?, 1, 0, CURRENT_TIMESTAMP)').join(',')
            const values = wrongWords.flatMap((word) => [
                recordId,
                word.word,
                word.meaning,
                word.dictationWord,
                word.recognizedWord,
                word.audioEn,
                word.audioZh
            ])
            await query(
                `
                    INSERT INTO study_error_words
                        (record_id, word, meaning, dictation_word, recognized_word, audio_en, audio_zh, mistake_count, mastered, last_mistake_at)
                    VALUES ${placeholders}
                `,
                values
            )
        }

        return this.getErrorBookRecordById(userId, recordId)
    }

    static async listErrorBookRecords(userId: number | string) {
        const records = await query(
            `
                SELECT
                    id,
                    textbook_name as textbook,
                    unit_name as unit,
                    total_words as totalWords,
                    correct_count as correctCount,
                    error_count as errorCount,
                    create_time as createTime
                FROM study_error_book_records
                WHERE user_id = ?
                ORDER BY create_time DESC, id DESC
            `,
            [userId]
        )

        if (records.length === 0) {
            return []
        }

        const ids = records.map((record) => record.id)
        const placeholders = ids.map(() => '?').join(',')
        const words = await query(
            `
                SELECT
                    record_id as recordId,
                    word as english,
                    meaning as chinese,
                    dictation_word as dictationWord,
                    recognized_word as recognizedWord,
                    audio_en,
                    audio_zh
                FROM study_error_words
                WHERE record_id IN (${placeholders})
                ORDER BY id ASC
            `,
            ids
        )

        const wordsByRecord = words.reduce((map, word) => {
            const key = String(word.recordId)
            map[key] = map[key] || []
            map[key].push(word)
            return map
        }, {})

        return records.map((record) => ({
            ...record,
            id: String(record.id),
            date: new Date(record.createTime).toLocaleDateString('zh-CN'),
            wrongWords: wordsByRecord[String(record.id)] || []
        }))
    }

    static async getErrorBookRecordById(userId: number | string, id: number | string) {
        const records = await query(
            `
                SELECT
                    id,
                    textbook_name as textbook,
                    unit_name as unit,
                    total_words as totalWords,
                    correct_count as correctCount,
                    error_count as errorCount,
                    create_time as createTime
                FROM study_error_book_records
                WHERE user_id = ? AND id = ?
                LIMIT 1
            `,
            [userId, id]
        )

        if (records.length === 0) return null

        const words = await query(
            `
                SELECT
                    word as english,
                    meaning as chinese,
                    dictation_word as dictationWord,
                    recognized_word as recognizedWord,
                    audio_en,
                    audio_zh
                FROM study_error_words
                WHERE record_id = ?
                ORDER BY id ASC
            `,
            [id]
        )

        return {
            ...records[0],
            id: String(records[0].id),
            date: new Date(records[0].createTime).toLocaleDateString('zh-CN'),
            wrongWords: words
        }
    }

    static async deleteErrorBookRecord(userId: number | string, id: number | string) {
        const result = await query('DELETE FROM study_error_book_records WHERE user_id = ? AND id = ?', [userId, id])
        return result.affectedRows > 0
    }

    static async clearErrorBookRecords(userId: number | string) {
        await query('DELETE FROM study_error_book_records WHERE user_id = ?', [userId])
    }

    static async createExamRecord(userId: number | string, payload: any) {
        const words = Array.isArray(payload.words) ? payload.words.map(normalizeExamWord) : []
        const result = await query(
            `
                INSERT INTO study_exam_records
                    (user_id, name, textbook_name, word_count, correct_count, wrong_count, score, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                userId,
                payload.name || '未命名考试',
                payload.textbookName || payload.textbook || '',
                Number(payload.wordCount ?? words.length),
                Number(payload.correctCount ?? 0),
                Number(payload.wrongCount ?? 0),
                Number(payload.score ?? 0),
                payload.status || 'created'
            ]
        )

        const examId = result.insertId
        if (words.length > 0) {
            const placeholders = words.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(',')
            const values = words.flatMap((word) => [
                examId,
                word.word,
                word.meaning,
                word.userAnswer,
                word.isCorrect === null ? null : word.isCorrect ? 1 : 0,
                word.audioEn,
                word.audioZh
            ])
            await query(
                `
                    INSERT INTO study_exam_words
                        (exam_id, word, meaning, user_answer, is_correct, audio_en, audio_zh)
                    VALUES ${placeholders}
                `,
                values
            )
        }

        return this.getExamRecordById(userId, examId)
    }

    static async listExamRecords(userId: number | string, page = 1, pageSize = 20) {
        const pagination = getPaginationSql(page, pageSize)
        const records = await query(
            `
                SELECT
                    id,
                    name,
                    textbook_name as textbookName,
                    word_count as wordCount,
                    correct_count as correctCount,
                    wrong_count as wrongCount,
                    score,
                    status,
                    created_at as createdAt,
                    submitted_at as submittedAt
                FROM study_exam_records
                WHERE user_id = ?
                ORDER BY created_at DESC, id DESC
                ${pagination.limitSql}
            `,
            [userId]
        )
        const countRows = await query('SELECT COUNT(*) as total FROM study_exam_records WHERE user_id = ?', [userId])

        if (records.length === 0) {
            return {
                records: [],
                pagination: {
                    page: pagination.page,
                    pageSize: pagination.pageSize,
                    total: countRows[0].total,
                    totalPages: 0
                }
            }
        }

        const ids = records.map((record) => record.id)
        const placeholders = ids.map(() => '?').join(',')
        const words = await query(
            `
                SELECT
                    exam_id as examId,
                    word as english,
                    meaning as chinese,
                    audio_en,
                    audio_zh
                FROM study_exam_words
                WHERE exam_id IN (${placeholders})
                ORDER BY id ASC
            `,
            ids
        )
        const wordsByExam = words.reduce((map, word) => {
            const key = String(word.examId)
            map[key] = map[key] || []
            map[key].push(word)
            return map
        }, {})

        return {
            records: records.map((record) => ({
                ...record,
                date: toDateString(record.createdAt),
                words: wordsByExam[String(record.id)] || []
            })),
            pagination: {
                page: pagination.page,
                pageSize: pagination.pageSize,
                total: countRows[0].total,
                totalPages: Math.ceil(countRows[0].total / pagination.pageSize)
            }
        }
    }

    static async getExamRecordById(userId: number | string, id: number | string) {
        const records = await query(
            `
                SELECT
                    id,
                    name,
                    textbook_name as textbookName,
                    word_count as wordCount,
                    correct_count as correctCount,
                    wrong_count as wrongCount,
                    score,
                    status,
                    created_at as createdAt,
                    submitted_at as submittedAt
                FROM study_exam_records
                WHERE user_id = ? AND id = ?
                LIMIT 1
            `,
            [userId, id]
        )

        if (records.length === 0) return null

        const words = await query(
            `
                SELECT
                    word as english,
                    meaning as chinese,
                    user_answer as userAnswer,
                    is_correct as isCorrect,
                    audio_en,
                    audio_zh
                FROM study_exam_words
                WHERE exam_id = ?
                ORDER BY id ASC
            `,
            [id]
        )

        return {
            ...records[0],
            date: toDateString(records[0].createdAt),
            words
        }
    }

    static async deleteExamRecord(userId: number | string, id: number | string) {
        const result = await query('DELETE FROM study_exam_records WHERE user_id = ? AND id = ?', [userId, id])
        return result.affectedRows > 0
    }

    static async examNameExists(userId: number | string, name: string) {
        const rows = await query('SELECT id FROM study_exam_records WHERE user_id = ? AND name = ? LIMIT 1', [userId, name])
        return rows.length > 0
    }
}

module.exports = Study
