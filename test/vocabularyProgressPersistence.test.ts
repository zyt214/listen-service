import assert from 'node:assert/strict'
import test from 'node:test'

test('progress updates persist a review event with strategy input and output', async () => {
    const database = require('../config/database')
    const originalQuery = database.query
    const calls: Array<{ sql: string; params: any[] }> = []
    database.query = async (sql: string, params: any[] = []) => {
        calls.push({ sql, params })
        if (sql.includes('FROM study_vocabulary_words') && sql.includes('LIMIT 1')) {
            return [{ masteryScore: 20, streakCorrect: 1, correctCount: 1, wrongCount: 0, reviewIntervalDays: 1 }]
        }
        if (sql.includes('COUNT(*) as totalWords')) return [{ totalWords: 1, learnedWords: 1, masteredWords: 0, lastStudiedAt: null }]
        if (sql.includes('FROM study_vocabulary_sources')) return []
        if (sql.includes('FROM study_vocabulary_words')) return []
        return []
    }

    const modelPath = require.resolve('../models/study')
    delete require.cache[modelPath]
    const Study = require('../models/study')
    try {
        await Study.updateVocabularyWordsProgress(7, {
            sourceType: 'textbook',
            sourceId: 'textbook:1:unit:1',
            words: [{ word: 'apple', meaning: '苹果', isCorrect: true }]
        })
        const event = calls.find((call) => call.sql.includes('INSERT INTO study_vocabulary_review_events'))
        assert.ok(event)
        assert.equal(event?.params[5], 1)
        assert.equal(event?.params[9], 50)
        assert.equal(event?.params[11], 3)
        assert.equal(event?.params[14], 'v1-explainable-interval')
    } finally {
        database.query = originalQuery
        delete require.cache[modelPath]
    }
})
