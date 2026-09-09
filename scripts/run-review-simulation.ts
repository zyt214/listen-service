const fs = require('fs')
const path = require('path')
const { calculateReviewUpdate, getReviewRecommendation } = require('../services/vocabularyReviewStrategy')

const WORD_LIMIT = 300
const DAYS = 30
const DAILY_LIMIT = 20
const REPEAT_COUNT = 30
const BASE_SEED = 20260811
const STRATEGIES = [
    'adaptive',
    'random',
    'sequential',
    'no-due-priority',
    'no-difficult-priority',
    'no-weak-priority'
]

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
    for (const folder of fs.readdirSync(textbookRoot).sort()) {
        const folderPath = path.join(textbookRoot, folder)
        if (!fs.statSync(folderPath).isDirectory()) continue
        for (const filename of fs.readdirSync(folderPath).filter((name: string) => name.endsWith('.json')).sort()) {
            collectWords(JSON.parse(fs.readFileSync(path.join(folderPath, filename), 'utf8')), words)
        }
    }
    return [...words].slice(0, WORD_LIMIT)
}

function round(value: number, digits = 4) {
    const factor = 10 ** digits
    return Math.round(value * factor) / factor
}

function shuffled<T>(items: T[], random: () => number) {
    const result = [...items]
    for (let index = result.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1))
        const item = result[index]
        result[index] = result[swapIndex]
        result[swapIndex] = item
    }
    return result
}

function makeSeed(index: number) {
    return BASE_SEED + index * 7919
}

function makeAnswerStream(seed: number, wordCount: number) {
    const random = seededRandom(seed ^ 0x51f15e)
    return Array.from({ length: DAYS }, () => Array.from({ length: wordCount }, () => random()))
}

function priorityFor(strategy: string, recommendation: { priority: number }) {
    if (strategy === 'no-due-priority' && recommendation.priority === 0) return 4
    if (strategy === 'no-difficult-priority' && recommendation.priority === 1) return 4
    if (strategy === 'no-weak-priority' && recommendation.priority === 2) return 4
    return recommendation.priority
}

function selectWords(strategy: string, profiles: any[], states: Map<string, any>, now: Date, day: number, random: () => number) {
    if (strategy === 'random') return shuffled(profiles, random).slice(0, DAILY_LIMIT)
    if (strategy === 'sequential') {
        return Array.from({ length: DAILY_LIMIT }, (_, offset) => profiles[(day * DAILY_LIMIT + offset) % profiles.length])
    }
    return [...profiles]
        .sort((left, right) => {
            const leftPriority = priorityFor(strategy, getReviewRecommendation(states.get(left.word), now))
            const rightPriority = priorityFor(strategy, getReviewRecommendation(states.get(right.word), now))
            return leftPriority - rightPriority || left.index - right.index
        })
        .slice(0, DAILY_LIMIT)
}

function runSimulation(strategy: string, seed: number, words: string[]) {
    const profiles = words.map((word, index) => ({ word, index, baseAccuracy: [0.84, 0.64, 0.44][index % 3] }))
    const initialState = () => ({ status: 'new', masteryScore: 0, streakCorrect: 0, correctCount: 0, wrongCount: 0, reviewIntervalDays: 0, nextReviewAt: null, difficult: false, lastDay: -1, reviewCount: 0 })
    const states = new Map(profiles.map((profile) => [profile.word, initialState()]))
    const answerStream = makeAnswerStream(seed, profiles.length)
    const selectionRandom = seededRandom(seed ^ 0xa5a5a5a5)
    let attempts = 0
    let correct = 0
    let dueScheduled = 0
    let dueReviewed = 0
    const daily: any[] = []

    for (let day = 0; day < DAYS; day += 1) {
        const now = new Date(Date.UTC(2026, 7, 11 + day, 8, 0, 0))
        const dueSet = new Set(profiles
            .filter(({ word }) => getReviewRecommendation(states.get(word), now).reason === 'due')
            .map(({ word }) => word))
        const selected = selectWords(strategy, profiles, states, now, day, selectionRandom)
        dueScheduled += dueSet.size
        dueReviewed += selected.filter(({ word }) => dueSet.has(word)).length

        let dailyCorrect = 0
        for (const profile of selected) {
            const state = states.get(profile.word)
            const elapsedDays = state.lastDay < 0 ? 0 : day - state.lastDay
            const expectedInterval = Math.max(1, Number(state.reviewIntervalDays || 1))
            const spacingPenalty = Math.max(0, elapsedDays - expectedInterval) * 0.03
            const probability = Math.max(0.1, profile.baseAccuracy - spacingPenalty)
            const isCorrect = answerStream[day][profile.index] < probability
            const next = calculateReviewUpdate(state, isCorrect, now)
            states.set(profile.word, { ...next, lastDay: day, reviewCount: state.reviewCount + 1 })
            attempts += 1
            if (isCorrect) {
                correct += 1
                dailyCorrect += 1
            }
        }

        const valuesAfterDay = [...states.values()]
        const averageMasteryScoreAfterDay = valuesAfterDay.reduce((sum, state) => sum + Number(state.masteryScore || 0), 0) / valuesAfterDay.length
        daily.push({
            day: day + 1,
            date: now.toISOString().slice(0, 10),
            dailyAttempts: selected.length,
            dailyCorrectAnswers: dailyCorrect,
            dailyAccuracy: round(dailyCorrect / selected.length),
            cumulativeAttempts: attempts,
            cumulativeCorrectAnswers: correct,
            cumulativeAccuracy: round(correct / attempts),
            dueScheduled,
            dueReviewed,
            dueReviewMissed: dueScheduled - dueReviewed,
            dueReviewCoverage: dueScheduled ? round(dueReviewed / dueScheduled) : 1,
            masteredWords: valuesAfterDay.filter((state) => state.status === 'mastered').length,
            averageMasteryScore: round(averageMasteryScoreAfterDay, 2),
            averageReviewsPerWord: round(attempts / words.length, 2)
        })
    }

    const values = [...states.values()]
    const averageMasteryScore = values.reduce((sum, state) => sum + Number(state.masteryScore || 0), 0) / values.length
    return {
        seed,
        strategy,
        words: words.length,
        days: DAYS,
        dailyLimit: DAILY_LIMIT,
        totalAttempts: attempts,
        correctAnswers: correct,
        simulatedAccuracy: round(correct / attempts),
        dueScheduled,
        dueReviewed,
        dueReviewMissed: dueScheduled - dueReviewed,
        dueReviewCoverage: dueScheduled ? round(dueReviewed / dueScheduled) : 1,
        masteredWords: values.filter((state) => state.status === 'mastered').length,
        averageMasteryScore: round(averageMasteryScore, 2),
        averageReviewsPerWord: round(attempts / words.length, 2),
        daily
    }
}

function summarize(values: number[]) {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    const variance = values.length > 1
        ? values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)
        : 0
    const stddev = Math.sqrt(variance)
    const margin = 1.96 * stddev / Math.sqrt(values.length)
    return {
        mean: round(mean),
        stddev: round(stddev),
        min: round(Math.min(...values)),
        max: round(Math.max(...values)),
        confidence95: { lower: round(mean - margin), upper: round(mean + margin) }
    }
}

function buildSummary(runs: any[]) {
    const metrics = ['simulatedAccuracy', 'dueReviewCoverage', 'masteredWords', 'averageMasteryScore', 'averageReviewsPerWord', 'dueReviewMissed']
    const summary: Record<string, any> = {}
    for (const strategy of STRATEGIES) {
        const strategyRuns = runs.filter((run) => run.strategy === strategy)
        summary[strategy] = {}
        for (const metric of metrics) summary[strategy][metric] = summarize(strategyRuns.map((run) => run[metric]))
    }
    return summary
}

function buildPairedComparisons(runs: any[]) {
    const comparisons: Record<string, any> = {}
    const metrics = ['simulatedAccuracy', 'dueReviewCoverage', 'masteredWords', 'averageMasteryScore', 'averageReviewsPerWord', 'dueReviewMissed']
    for (const strategy of STRATEGIES.slice(1)) {
        const adaptiveBySeed = new Map(runs.filter((run) => run.strategy === 'adaptive').map((run) => [run.seed, run]))
        const deltas = runs.filter((run) => run.strategy === strategy).map((run) => {
            const adaptive = adaptiveBySeed.get(run.seed)
            const delta: any = { seed: run.seed }
            for (const metric of metrics) delta[metric] = adaptive[metric] - run[metric]
            return delta
        })
        comparisons[strategy] = {}
        for (const metric of metrics) comparisons[strategy][metric] = summarize(deltas.map((delta) => delta[metric]))
    }
    return comparisons
}

const STRATEGY_LABELS: Record<string, string> = {
    adaptive: '自适应复习',
    random: '随机抽题',
    sequential: '固定顺序',
    'no-due-priority': '取消到期优先',
    'no-difficult-priority': '取消困难优先',
    'no-weak-priority': '取消薄弱优先'
}

const TIME_METRICS = [
    'cumulativeAccuracy',
    'dueReviewCoverage',
    'masteredWords',
    'averageMasteryScore'
]

function buildTimeTable(runs: any[]) {
    const rows: any[] = []
    for (let day = 1; day <= DAYS; day += 1) {
        for (const strategy of STRATEGIES) {
            const points = runs
                .filter((run) => run.strategy === strategy)
                .map((run) => run.daily[day - 1])
            const firstPoint = points[0]
            const row: any = {
                day,
                date: firstPoint.date,
                strategy,
                strategyLabel: STRATEGY_LABELS[strategy]
            }
            for (const metric of TIME_METRICS) {
                const stats = summarize(points.map((point) => point[metric]))
                row[`${metric}Mean`] = stats.mean
                row[`${metric}Stddev`] = stats.stddev
            }
            rows.push(row)
        }
    }
    return rows
}

function buildChartData(timeTable: any[]) {
    const labels = Array.from({ length: DAYS }, (_, index) => index + 1)
    const charts: Record<string, any> = {}
    const chartTitles: Record<string, string> = {
        cumulativeAccuracy: '累计答题正确率',
        dueReviewCoverage: '到期复习覆盖率',
        masteredWords: '累计掌握词数',
        averageMasteryScore: '平均掌握度'
    }

    for (const metric of TIME_METRICS) {
        charts[metric] = {
            title: chartTitles[metric],
            xAxis: { type: 'category', name: '学习天数', data: labels },
            yAxis: { type: 'value', name: metric.includes('Accuracy') || metric.includes('Coverage') ? '比例' : '数值' },
            series: STRATEGIES.map((strategy) => ({
                name: STRATEGY_LABELS[strategy],
                type: 'line',
                smooth: true,
                data: timeTable
                    .filter((row) => row.strategy === strategy)
                    .map((row) => row[`${metric}Mean`])
            }))
        }
    }
    return charts
}

const words = loadWords()
if (words.length < WORD_LIMIT) throw new Error(`教材词库不足 ${WORD_LIMIT} 个单词，当前仅有 ${words.length} 个`)
const seeds = Array.from({ length: REPEAT_COUNT }, (_, index) => makeSeed(index))
const runs = seeds.flatMap((seed) => STRATEGIES.map((strategy) => runSimulation(strategy, seed, words)))
const timeTable = buildTimeTable(runs)
const runSummaries = runs.map(({ daily, ...summary }) => summary)
const output = {
    config: {
        wordLimit: WORD_LIMIT,
        wordCount: words.length,
        days: DAYS,
        dailyLimit: DAILY_LIMIT,
        attemptsPerRun: DAYS * DAILY_LIMIT,
        repeatCount: REPEAT_COUNT,
        seeds,
        strategies: STRATEGIES,
        confidenceLevel: 0.95,
        metricDefinitions: {
            simulatedAccuracy: '答对次数 ÷ 总答题次数',
            dueReviewCoverage: '实际复习的到期词次数 ÷ 到期词总次数',
            dueReviewMissed: '到期词总次数 - 实际复习的到期词次数',
            averageMasteryScore: '模拟结束时 300 个词的掌握度均值',
            averageReviewsPerWord: '总答题次数 ÷ 词数'
        },
        answerModel: { easy: 0.84, medium: 0.64, difficult: 0.44, description: '预设基础正确率的程序模拟答题模型，不代表真实用户数据' }
    },
    runs: runSummaries,
    summary: buildSummary(runs),
    pairedComparisons: buildPairedComparisons(runs),
    timeTable,
    chartData: buildChartData(timeTable)
}
const outputPath = path.resolve(__dirname, '../experiments/review/review-simulation-results.json')
fs.mkdirSync(path.dirname(outputPath), { recursive: true })
fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8')
console.log(`Generated ${output.runs.length} runs at ${outputPath}`)
