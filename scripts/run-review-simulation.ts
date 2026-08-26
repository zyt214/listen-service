const fs = require('fs')
const path = require('path')
const { calculateReviewUpdate, getReviewRecommendation } = require('../services/vocabularyReviewStrategy')

const SEED = 20260811
const DAYS = 30
const DAILY_LIMIT = 20
const WORD_LIMIT = 300

function seededRandom(seed: number) {
    let state = seed >>> 0
    return () => {
        state += 0x6d2b79f5
        let value = state
        value = Math.imul(value ^ (value >>> 15), value | 1)
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296
    }
}

function collectWords(value: any, output: Set<string>) {
    if (Array.isArray(value)) {
        value.forEach((item) => collectWords(item, output))
        return
    }
    if (!value || typeof value !== 'object') return
    if (typeof value.word === 'string' && value.word.trim()) output.add(value.word.trim())
    Object.values(value).forEach((item) => collectWords(item, output))
}

function loadWords() {
    const textbookRoot = path.resolve(__dirname, '../../yylisten/textbook')
    const words = new Set<string>()
    for (const folder of fs.readdirSync(textbookRoot)) {
        const folderPath = path.join(textbookRoot, folder)
        if (!fs.statSync(folderPath).isDirectory()) continue
        for (const filename of fs.readdirSync(folderPath).filter((name: string) => name.endsWith('.json'))) {
            collectWords(JSON.parse(fs.readFileSync(path.join(folderPath, filename), 'utf8')), words)
        }
    }
    return [...words].slice(0, WORD_LIMIT)
}

function runSimulation(strategy: 'adaptive' | 'random', words: string[]) {
    const random = seededRandom(SEED)
    const profiles = words.map((word, index) => ({ word, baseAccuracy: [0.84, 0.64, 0.44][index % 3] }))
    const states = new Map(profiles.map((profile) => [profile.word, { status: 'new', masteryScore: 0, streakCorrect: 0, correctCount: 0, wrongCount: 0, reviewIntervalDays: 0, nextReviewAt: null, difficult: false, lastDay: -1 }]))
    let attempts = 0
    let correct = 0
    let dueScheduled = 0
    let dueReviewed = 0

    for (let day = 0; day < DAYS; day += 1) {
        const now = new Date(Date.UTC(2026, 7, 11 + day, 8, 0, 0))
        const dueWords = profiles.filter(({ word }) => getReviewRecommendation(states.get(word), now).reason === 'due')
        const selected = strategy === 'adaptive'
            ? [...profiles].sort((a, b) => {
                const left = getReviewRecommendation(states.get(a.word), now).priority
                const right = getReviewRecommendation(states.get(b.word), now).priority
                return left - right || a.word.localeCompare(b.word)
            }).slice(0, DAILY_LIMIT)
            : [...profiles].sort(() => random() - 0.5).slice(0, DAILY_LIMIT)

        dueScheduled += dueWords.length
        dueReviewed += selected.filter(({ word }) => dueWords.some((item) => item.word === word)).length
        for (const profile of selected) {
            const state = states.get(profile.word)
            const elapsedDays = state.lastDay < 0 ? 0 : day - state.lastDay
            const expectedInterval = Math.max(1, Number(state.reviewIntervalDays || 1))
            const spacingPenalty = Math.max(0, elapsedDays - expectedInterval) * 0.03
            const isCorrect = random() < Math.max(0.1, profile.baseAccuracy - spacingPenalty)
            const next = calculateReviewUpdate(state, isCorrect, now)
            states.set(profile.word, { ...next, lastDay: day })
            attempts += 1
            if (isCorrect) correct += 1
        }
    }

    const values = [...states.values()]
    return {
        strategy,
        words: words.length,
        days: DAYS,
        dailyLimit: DAILY_LIMIT,
        totalAttempts: attempts,
        simulatedAccuracy: Number((correct / attempts).toFixed(4)),
        dueReviewCoverage: dueScheduled ? Number((dueReviewed / dueScheduled).toFixed(4)) : 1,
        masteredWords: values.filter((state) => state.status === 'mastered').length,
        averageReviewsPerWord: Number((attempts / words.length).toFixed(2))
    }
}

const words = loadWords()
if (words.length < WORD_LIMIT) throw new Error(`教材词库不足 ${WORD_LIMIT} 个单词，当前仅有 ${words.length} 个`)
console.log(JSON.stringify({ seed: SEED, generatedAt: new Date().toISOString(), results: [runSimulation('adaptive', words), runSimulation('random', words)] }, null, 2))
