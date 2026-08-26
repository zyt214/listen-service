import assert from 'node:assert/strict'
import test from 'node:test'

const {
    ALGORITHM_VERSION,
    calculateReviewUpdate,
    getNextIntervalDays,
    getReviewRecommendation
} = require('../services/vocabularyReviewStrategy')

const now = new Date('2026-08-11T08:00:00.000Z')

test('initialization assigns a learnable score and a short review time', () => {
    const result = calculateReviewUpdate({}, null, now)
    assert.equal(result.masteryScore, 20)
    assert.equal(result.status, 'learning')
    assert.equal(result.reviewReason, 'initial')
    assert.equal(result.nextReviewAt.toISOString(), '2026-08-11T08:10:00.000Z')
    assert.equal(result.algorithmVersion, ALGORITHM_VERSION)
})

test('correct answers increase the interval and reward a consecutive streak', () => {
    const first = calculateReviewUpdate({}, true, now)
    assert.equal(first.masteryScore, 20)
    assert.equal(first.reviewIntervalDays, 1)
    const second = calculateReviewUpdate(first, true, now)
    assert.equal(second.masteryScore, 50)
    assert.equal(second.streakCorrect, 2)
    assert.equal(second.reviewIntervalDays, 3)
    assert.equal(second.nextReviewAt.toISOString(), '2026-08-14T08:00:00.000Z')
})

test('wrong answers reset a streak, reduce the interval, and mark difficult words', () => {
    const result = calculateReviewUpdate({ masteryScore: 10, streakCorrect: 3, correctCount: 2, wrongCount: 1, reviewIntervalDays: 7 }, false, now)
    assert.equal(result.masteryScore, 0)
    assert.equal(result.streakCorrect, 0)
    assert.equal(result.reviewIntervalDays, 3)
    assert.equal(result.difficult, true)
    assert.equal(result.nextReviewAt.toISOString(), '2026-08-14T08:00:00.000Z')
})

test('mastery requires score, total correct answers, and a three-answer streak', () => {
    const result = calculateReviewUpdate({ masteryScore: 65, streakCorrect: 2, correctCount: 2, wrongCount: 0, reviewIntervalDays: 3 }, true, now)
    assert.equal(result.masteryScore, 95)
    assert.equal(result.status, 'mastered')
    assert.equal(result.reviewIntervalDays, 7)
    assert.equal(getNextIntervalDays(30, true), 30)
})

test('review recommendation follows due, difficult, weak, new, and normal priority', () => {
    assert.deepEqual(getReviewRecommendation({ nextReviewAt: '2026-08-11T07:59:00.000Z' }, now), { priority: 0, reason: 'due' })
    assert.deepEqual(getReviewRecommendation({ difficult: true }, now), { priority: 1, reason: 'difficult' })
    assert.deepEqual(getReviewRecommendation({ status: 'learning', masteryScore: 30 }, now), { priority: 2, reason: 'weak' })
    assert.deepEqual(getReviewRecommendation({ status: 'new' }, now), { priority: 3, reason: 'new' })
})
