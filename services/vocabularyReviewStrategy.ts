const INTERVALS = [0, 1, 3, 7, 15, 30]
const ALGORITHM_VERSION = 'v1-explainable-interval'

export type ReviewReason = 'initial' | 'due' | 'difficult' | 'weak' | 'new' | 'normal'

export interface ReviewState {
    masteryScore?: number
    streakCorrect?: number
    correctCount?: number
    wrongCount?: number
    reviewIntervalDays?: number
    nextReviewAt?: Date | string | null
    status?: string
    difficult?: boolean
}

export interface ReviewUpdate {
    masteryScore: number
    streakCorrect: number
    correctCount: number
    wrongCount: number
    reviewIntervalDays: number
    nextReviewAt: Date
    status: 'learning' | 'reviewing' | 'mastered'
    difficult: boolean
    reviewReason: ReviewReason
    algorithmVersion: string
}

function clampScore(value: number) {
    return Math.max(0, Math.min(100, Math.round(value)))
}

function addMinutes(date: Date, minutes: number) {
    return new Date(date.getTime() + minutes * 60 * 1000)
}

function addDays(date: Date, days: number) {
    return new Date(date.getTime() + days * 24 * 60 * 60 * 1000)
}

function intervalIndex(value: number) {
    const normalized = Number(value || 0)
    let index = 0
    for (let i = 0; i < INTERVALS.length; i += 1) {
        if (INTERVALS[i] <= normalized) index = i
    }
    return index
}

export function getNextIntervalDays(currentInterval: number, isCorrect: boolean) {
    const currentIndex = intervalIndex(currentInterval)
    return INTERVALS[isCorrect ? Math.min(currentIndex + 1, INTERVALS.length - 1) : Math.max(currentIndex - 1, 0)]
}

export function getVocabularyStatus(score: number, correctCount: number, wrongCount: number, streakCorrect: number) {
    if (score >= 85 && correctCount >= 3 && wrongCount <= 1 && streakCorrect >= 3) return 'mastered' as const
    if (score >= 60) return 'reviewing' as const
    return 'learning' as const
}

export function getReviewRecommendation(state: ReviewState, now = new Date()) {
    const nextReview = state.nextReviewAt ? new Date(state.nextReviewAt).getTime() : 0
    if (nextReview > 0 && nextReview <= now.getTime()) return { priority: 0, reason: 'due' as const }
    if (state.difficult) return { priority: 1, reason: 'difficult' as const }
    if (Number(state.masteryScore || 0) < 60 && state.status !== 'new' && state.status) return { priority: 2, reason: 'weak' as const }
    if (!state.status || state.status === 'new') return { priority: 3, reason: 'new' as const }
    return { priority: 4, reason: 'normal' as const }
}

export function calculateReviewUpdate(state: ReviewState = {}, isCorrect: boolean | null | undefined, now = new Date()): ReviewUpdate {
    const hasResult = isCorrect !== undefined && isCorrect !== null
    const correct = Boolean(isCorrect)
    const currentScore = Number(state.masteryScore || 0)
    const currentStreak = Number(state.streakCorrect || 0)
    const currentCorrectCount = Number(state.correctCount || 0)
    const currentWrongCount = Number(state.wrongCount || 0)
    const nextCorrectCount = currentCorrectCount + (hasResult && correct ? 1 : 0)
    const nextWrongCount = currentWrongCount + (hasResult && !correct ? 1 : 0)
    const nextStreak = hasResult ? (correct ? currentStreak + 1 : 0) : currentStreak
    const nextScore = hasResult
        ? clampScore(currentScore + (correct ? 20 + (nextStreak >= 2 ? 10 : 0) : -15))
        : clampScore(Math.max(currentScore, 20))
    const nextInterval = hasResult ? getNextIntervalDays(Number(state.reviewIntervalDays || 0), correct) : 0
    const nextReviewAt = hasResult
        ? nextInterval === 0
            ? addMinutes(now, correct ? 10 : 5)
            : addDays(now, nextInterval)
        : addMinutes(now, 10)
    const nextStatus = hasResult
        ? getVocabularyStatus(nextScore, nextCorrectCount, nextWrongCount, nextStreak)
        : 'learning'

    return {
        masteryScore: nextScore,
        streakCorrect: nextStreak,
        correctCount: nextCorrectCount,
        wrongCount: nextWrongCount,
        reviewIntervalDays: nextInterval,
        nextReviewAt,
        status: nextStatus,
        difficult: hasResult && !correct ? true : nextWrongCount >= 2 && nextScore < 60,
        reviewReason: hasResult ? (correct ? 'normal' : 'difficult') : 'initial',
        algorithmVersion: ALGORITHM_VERSION
    }
}

module.exports = {
    INTERVALS,
    ALGORITHM_VERSION,
    getNextIntervalDays,
    getVocabularyStatus,
    getReviewRecommendation,
    calculateReviewUpdate
}
