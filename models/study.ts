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

function normalizeVocabularyWord(word: any) {
    const rawWord = String(word.word || word.english || '').trim()
    return {
        word: rawWord,
        wordKey: rawWord.toLowerCase(),
        meaning: word.meaning || word.chinese || '',
        phonetic: word.phonetic || '',
        status: ['new', 'learning', 'reviewing', 'mastered'].includes(word.status) ? word.status : 'new',
        isCorrect: word.isCorrect ?? word.is_correct
    }
}

function clampScore(value: number) {
    return Math.max(0, Math.min(100, value))
}

function addMinutes(date: Date, minutes: number) {
    return new Date(date.getTime() + minutes * 60 * 1000)
}

function addDays(date: Date, days: number) {
    return new Date(date.getTime() + days * 24 * 60 * 60 * 1000)
}

function getNextIntervalDays(currentInterval: number, isCorrect: boolean) {
    const intervals = [0, 1, 3, 7, 15, 30]
    const currentIndex = Math.max(0, intervals.indexOf(Number(currentInterval || 0)))
    if (isCorrect) {
        return intervals[Math.min(currentIndex + 1, intervals.length - 1)]
    }
    return intervals[Math.max(currentIndex - 1, 0)]
}

function getVocabularyStatus(score: number, correctCount: number, wrongCount: number, streakCorrect: number) {
    if (score >= 85 && correctCount >= 3 && wrongCount <= 1 && streakCorrect >= 3) {
        return 'mastered'
    }
    if (score >= 60) {
        return 'reviewing'
    }
    return 'learning'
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
    static async upsertVocabularySource(userId: number | string, payload: any) {
        const words = Array.isArray(payload.words)
            ? payload.words.map(normalizeVocabularyWord).filter((word) => word.word)
            : []
        const sourceType = payload.sourceType || payload.source_type
        const sourceId = payload.sourceId || payload.source_id

        await query(
            `
                INSERT INTO study_vocabulary_sources
                    (user_id, source_type, source_id, source_title, textbook_id, unit_name, total_words)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    source_title = VALUES(source_title),
                    textbook_id = VALUES(textbook_id),
                    unit_name = VALUES(unit_name),
                    total_words = VALUES(total_words),
                    update_time = CURRENT_TIMESTAMP
            `,
            [
                userId,
                sourceType,
                sourceId,
                payload.sourceTitle || payload.source_title || '',
                payload.textbookId || payload.textbook_id || null,
                payload.unitName || payload.unit_name || null,
                words.length
            ]
        )

        if (words.length > 0) {
            const placeholders = words.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(',')
            const values = words.flatMap((word) => [
                userId,
                sourceType,
                sourceId,
                word.wordKey,
                word.word,
                word.meaning,
                word.phonetic,
                word.status
            ])

            await query(
                `
                    INSERT INTO study_vocabulary_words
                        (user_id, source_type, source_id, word_key, word, meaning, phonetic, status)
                    VALUES ${placeholders}
                    ON DUPLICATE KEY UPDATE
                        word = VALUES(word),
                        meaning = VALUES(meaning),
                        phonetic = VALUES(phonetic),
                        update_time = CURRENT_TIMESTAMP
                `,
                values
            )
        }

        await this.refreshVocabularySourceStats(userId, sourceType, sourceId)
        return this.getVocabularyProgress(userId, sourceType, sourceId)
    }

    static async getVocabularyProgress(userId: number | string, sourceType: string, sourceId: string) {
        const sources = await query(
            `
                SELECT
                    id,
                    source_type as sourceType,
                    source_id as sourceId,
                    source_title as sourceTitle,
                    textbook_id as textbookId,
                    unit_name as unitName,
                    total_words as totalWords,
                    learned_words as learnedWords,
                    mastered_words as masteredWords,
                    last_studied_at as lastStudiedAt,
                    create_time as createTime,
                    update_time as updateTime
                FROM study_vocabulary_sources
                WHERE user_id = ? AND source_type = ? AND source_id = ?
                LIMIT 1
            `,
            [userId, sourceType, sourceId]
        )

        const words = await query(
            `
                SELECT
                    id,
                    word_key as wordKey,
                    word,
                    meaning,
                    phonetic,
                    status,
                    mastery_score as masteryScore,
                    streak_correct as streakCorrect,
                    study_count as studyCount,
                    correct_count as correctCount,
                    wrong_count as wrongCount,
                    last_result as lastResult,
                    last_studied_at as lastStudiedAt,
                    last_answered_at as lastAnsweredAt,
                    next_review_at as nextReviewAt,
                    review_interval_days as reviewIntervalDays,
                    difficult
                FROM study_vocabulary_words
                WHERE user_id = ? AND source_type = ? AND source_id = ?
                ORDER BY id ASC
            `,
            [userId, sourceType, sourceId]
        )

        const source = sources[0] || {
            sourceType,
            sourceId,
            sourceTitle: '',
            textbookId: null,
            unitName: null,
            totalWords: words.length,
            learnedWords: words.filter((word) => ['reviewing', 'mastered'].includes(word.status)).length,
            masteredWords: words.filter((word) => word.status === 'mastered').length,
            lastStudiedAt: null
        }
        const totalWords = Number(source.totalWords || words.length)
        const learnedWords = Number(source.learnedWords || words.filter((word) => ['reviewing', 'mastered'].includes(word.status)).length)
        const masteredWords = Number(source.masteredWords || words.filter((word) => word.status === 'mastered').length)

        return {
            source: {
                ...source,
                totalWords,
                learnedWords,
                masteredWords,
                progress: totalWords > 0 ? Math.round((masteredWords / totalWords) * 100) : 0
            },
            words
        }
    }

    static async updateVocabularyWordsProgress(userId: number | string, payload: any) {
        const sourceType = payload.sourceType || payload.source_type
        const sourceId = payload.sourceId || payload.source_id
        const words = Array.isArray(payload.words)
            ? payload.words.map(normalizeVocabularyWord).filter((word) => word.word)
            : []

        for (const word of words) {
            const hasResult = word.isCorrect !== undefined && word.isCorrect !== null
            const isCorrect = Boolean(word.isCorrect)
            const existingRows = await query(
                `
                    SELECT
                        mastery_score as masteryScore,
                        streak_correct as streakCorrect,
                        correct_count as correctCount,
                        wrong_count as wrongCount,
                        review_interval_days as reviewIntervalDays
                    FROM study_vocabulary_words
                    WHERE user_id = ? AND source_type = ? AND source_id = ? AND word_key = ?
                    LIMIT 1
                `,
                [userId, sourceType, sourceId, word.wordKey]
            )
            const existing = existingRows[0] || {}
            const currentScore = Number(existing.masteryScore || 0)
            const currentStreak = Number(existing.streakCorrect || 0)
            const currentCorrectCount = Number(existing.correctCount || 0)
            const currentWrongCount = Number(existing.wrongCount || 0)
            const currentInterval = Number(existing.reviewIntervalDays || 0)
            const nextCorrectCount = currentCorrectCount + (hasResult && isCorrect ? 1 : 0)
            const nextWrongCount = currentWrongCount + (hasResult && !isCorrect ? 1 : 0)
            const nextStreak = hasResult ? (isCorrect ? currentStreak + 1 : 0) : currentStreak
            const nextScore = hasResult
                ? clampScore(currentScore + (isCorrect ? 20 + (nextStreak >= 2 ? 10 : 0) : -15))
                : clampScore(Math.max(currentScore, 20))
            const nextInterval = hasResult ? getNextIntervalDays(currentInterval, isCorrect) : 0
            const nextStatus = hasResult
                ? getVocabularyStatus(nextScore, nextCorrectCount, nextWrongCount, nextStreak)
                : 'learning'
            const now = new Date()
            const nextReviewAt = hasResult
                ? nextInterval === 0
                    ? addMinutes(now, isCorrect ? 10 : 5)
                    : addDays(now, nextInterval)
                : addMinutes(now, 10)
            const difficult = hasResult && !isCorrect ? 1 : Number(nextWrongCount >= 2 && nextScore < 60 ? 1 : 0)

            await query(
                `
                    INSERT INTO study_vocabulary_words
                        (user_id, source_type, source_id, word_key, word, meaning, phonetic, status, mastery_score, streak_correct, study_count, correct_count, wrong_count, last_result, last_studied_at, last_answered_at, next_review_at, review_interval_days, difficult)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                        word = VALUES(word),
                        meaning = VALUES(meaning),
                        phonetic = VALUES(phonetic),
                        status = VALUES(status),
                        mastery_score = VALUES(mastery_score),
                        streak_correct = VALUES(streak_correct),
                        study_count = study_count + 1,
                        correct_count = correct_count + ?,
                        wrong_count = wrong_count + ?,
                        last_result = VALUES(last_result),
                        last_studied_at = CURRENT_TIMESTAMP,
                        last_answered_at = VALUES(last_answered_at),
                        next_review_at = VALUES(next_review_at),
                        review_interval_days = VALUES(review_interval_days),
                        difficult = VALUES(difficult),
                        update_time = CURRENT_TIMESTAMP
                `,
                [
                    userId,
                    sourceType,
                    sourceId,
                    word.wordKey,
                    word.word,
                    word.meaning,
                    word.phonetic,
                    nextStatus,
                    nextScore,
                    nextStreak,
                    hasResult && isCorrect ? 1 : 0,
                    hasResult && !isCorrect ? 1 : 0,
                    hasResult ? (isCorrect ? 1 : 0) : null,
                    hasResult ? now : null,
                    nextReviewAt,
                    nextInterval,
                    difficult,
                    hasResult && isCorrect ? 1 : 0,
                    hasResult && !isCorrect ? 1 : 0
                ]
            )
        }

        await this.refreshVocabularySourceStats(userId, sourceType, sourceId)
        return this.getVocabularyProgress(userId, sourceType, sourceId)
    }

    static async refreshVocabularySourceStats(userId: number | string, sourceType: string, sourceId: string) {
        const rows = await query(
            `
                SELECT
                    COUNT(*) as totalWords,
                    SUM(CASE WHEN status IN ('reviewing', 'mastered') THEN 1 ELSE 0 END) as learnedWords,
                    SUM(CASE WHEN status = 'mastered' THEN 1 ELSE 0 END) as masteredWords,
                    MAX(last_studied_at) as lastStudiedAt
                FROM study_vocabulary_words
                WHERE user_id = ? AND source_type = ? AND source_id = ?
            `,
            [userId, sourceType, sourceId]
        )
        const stats = rows[0] || {}

        await query(
            `
                UPDATE study_vocabulary_sources
                SET
                    total_words = ?,
                    learned_words = ?,
                    mastered_words = ?,
                    last_studied_at = ?
                WHERE user_id = ? AND source_type = ? AND source_id = ?
            `,
            [
                Number(stats.totalWords || 0),
                Number(stats.learnedWords || 0),
                Number(stats.masteredWords || 0),
                stats.lastStudiedAt || null,
                userId,
                sourceType,
                sourceId
            ]
        )
    }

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
