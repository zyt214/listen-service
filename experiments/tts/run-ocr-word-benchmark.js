const fs = require('fs')
const path = require('path')

const { query, pool } = require('../../config/database')

const SAMPLE_SIZE = Math.max(1, Number(process.env.TTS_SAMPLE_SIZE || 100))
const REPEAT_COUNT = Math.max(1, Number(process.env.TTS_REPEAT_COUNT || 2))
const SEED = Number(process.env.TTS_BENCHMARK_SEED || 20260827) >>> 0
const TEXT_FIELD = process.env.TTS_TEXT_FIELD === 'meaning' ? 'meaning' : 'word'
const BASE_URL = (process.env.TTS_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '')
const TOKEN = process.env.TTS_BEARER_TOKEN || ''
const LANG = process.env.TTS_LANG || 'en-US'
const RAW_PATH = process.env.TTS_RAW_RESULTS_PATH || path.join(__dirname, 'ocr-word-tts-raw.json')
const SUMMARY_PATH = process.env.TTS_RESULTS_PATH || path.join(__dirname, 'ocr-word-tts-summary.json')

function seededRandom(seed) {
    let state = seed >>> 0
    return () => {
        state += 0x6d2b79f5
        let value = state
        value = Math.imul(value ^ (value >>> 15), value | 1)
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296
    }
}

function sampleWords(rows) {
    const seen = new Set()
    const unique = rows.filter((row) => {
        const key = String(row.word || '').trim().toLocaleLowerCase()
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
    }).map((row) => ({ id: row.id, word: String(row.word).trim(), meaning: row.meaning || '' }))
    const random = seededRandom(SEED)
    for (let index = unique.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1))
        const current = unique[index]
        unique[index] = unique[swapIndex]
        unique[swapIndex] = current
    }
    return unique.slice(0, SAMPLE_SIZE)
}

function percentile(values, percentileValue) {
    if (!values.length) return null
    const sorted = [...values].sort((a, b) => a - b)
    const position = (sorted.length - 1) * percentileValue
    const lower = Math.floor(position)
    const upper = Math.ceil(position)
    if (lower === upper) return sorted[lower]
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower)
}

function average(values) {
    return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null
}

function summarizeLatency(values) {
    return {
        averageMs: average(values),
        medianMs: percentile(values, 0.5) === null ? null : Number(percentile(values, 0.5).toFixed(2)),
        p95Ms: percentile(values, 0.95) === null ? null : Number(percentile(values, 0.95).toFixed(2))
    }
}

async function requestTts(word, repeatIndex, requestIndex) {
    const text = TEXT_FIELD === 'meaning' && String(word.meaning || '').trim() ? String(word.meaning).trim() : word.word
    const requestedAt = new Date().toISOString()
    const startedAt = Date.now()
    const record = {
        requestIndex,
        wordId: word.id,
        word: word.word,
        text,
        repeatIndex,
        requestedAt,
        cached: null,
        latencyMs: null,
        storageKey: '',
        audioAssetId: null,
        traceId: '',
        httpStatus: null,
        error: ''
    }
    try {
        const response = await fetch(`${BASE_URL}/api/integrations/tts`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${TOKEN}`
            },
            body: JSON.stringify({ text, lang: LANG })
        })
        record.httpStatus = response.status
        const body = await response.json().catch(() => null)
        const data = body?.data?.data || body?.data || {}
        record.latencyMs = Number(data.latencyMs ?? Date.now() - startedAt)
        if (!response.ok || !body?.success) {
            record.error = body?.message || `HTTP ${response.status}`
            return record
        }
        record.cached = Boolean(data.cached)
        record.storageKey = data.storageKey || ''
        record.audioAssetId = data.audioAssetId || null
        record.traceId = data.traceId || ''
        return record
    } catch (error) {
        record.latencyMs = Date.now() - startedAt
        record.error = error?.message || String(error)
        return record
    }
}

function buildSummary(words, requests, metadata) {
    const successful = requests.filter((item) => !item.error && item.httpStatus >= 200 && item.httpStatus < 300)
    const failed = requests.filter((item) => item.error)
    const hits = successful.filter((item) => item.cached === true)
    const misses = successful.filter((item) => item.cached === false)
    const first = successful.filter((item) => item.repeatIndex === 1)
    const second = successful.filter((item) => item.repeatIndex === 2)
    const latencies = successful.map((item) => item.latencyMs).filter(Number.isFinite)
    const firstLatencies = first.map((item) => item.latencyMs).filter(Number.isFinite)
    const secondLatencies = second.map((item) => item.latencyMs).filter(Number.isFinite)
    const perWord = words.map((word) => {
        const items = requests.filter((item) => item.wordId === word.id)
        return {
            wordId: word.id,
            word: word.word,
            requests: items.map((item) => ({ repeatIndex: item.repeatIndex, cached: item.cached, latencyMs: item.latencyMs, error: item.error })),
            firstCached: items.find((item) => item.repeatIndex === 1)?.cached ?? null,
            secondCached: items.find((item) => item.repeatIndex === 2)?.cached ?? null
        }
    })
    return {
        generatedAt: new Date().toISOString(),
        ...metadata,
        sampleSize: words.length,
        repeatCount: REPEAT_COUNT,
        totalRequests: SAMPLE_SIZE * REPEAT_COUNT,
        recordedRequests: requests.length,
        successfulRequests: successful.length,
        failedRequests: failed.length,
        cacheHits: hits.length,
        cacheMisses: misses.length,
        cacheHitRate: successful.length ? Number((hits.length / successful.length).toFixed(4)) : null,
        firstRequestHitRate: first.length ? Number((first.filter((item) => item.cached).length / first.length).toFixed(4)) : null,
        secondRequestHitRate: second.length ? Number((second.filter((item) => item.cached).length / second.length).toFixed(4)) : null,
        thirdPartyCallCount: misses.length,
        latency: summarizeLatency(latencies),
        firstRequestLatency: summarizeLatency(firstLatencies),
        secondRequestLatency: summarizeLatency(secondLatencies),
        distinctStorageKeys: new Set(successful.map((item) => item.storageKey).filter(Boolean)).size,
        failedRequestDetails: failed,
        perWord
    }
}

async function main() {
    if (!TOKEN) throw new Error('请设置 TTS_BEARER_TOKEN（登录后获得的 Bearer token）')
    const rows = await query(`
        SELECT id, word, meaning
        FROM ocr_word
        WHERE word IS NOT NULL AND TRIM(word) <> ''
        ORDER BY id ASC
    `)
    const words = sampleWords(rows)
    if (words.length < SAMPLE_SIZE) throw new Error(`ocr_word 去重后只有 ${words.length} 个有效单词，少于要求的 ${SAMPLE_SIZE} 个`)
    const metadata = {
        seed: SEED,
        sourceTable: 'ocr_word',
        textField: TEXT_FIELD,
        lang: LANG,
        baseUrl: BASE_URL,
        sampling: 'seeded Fisher-Yates shuffle after deterministic id-ordered query',
        cachePolicy: 'existing audio_assets retained; historical cache hits included'
    }
    const requests = []
    let requestIndex = 0
    for (const word of words) {
        for (let repeatIndex = 1; repeatIndex <= REPEAT_COUNT; repeatIndex += 1) {
            requestIndex += 1
            const result = await requestTts(word, repeatIndex, requestIndex)
            requests.push(result)
            console.log(`${requestIndex}/${words.length * REPEAT_COUNT} ${word.word} #${repeatIndex} ${result.error ? `ERROR ${result.error}` : result.cached ? 'cached' : 'miss'}`)
        }
    }
    const raw = { ...metadata, sampleSize: words.length, repeatCount: REPEAT_COUNT, words, requests }
    const summary = buildSummary(words, requests, metadata)
    fs.writeFileSync(RAW_PATH, `${JSON.stringify(raw, null, 2)}\n`)
    fs.writeFileSync(SUMMARY_PATH, `${JSON.stringify(summary, null, 2)}\n`)
    console.log(JSON.stringify({ rawOutput: RAW_PATH, summaryOutput: SUMMARY_PATH, sampleSize: summary.sampleSize, totalRequests: summary.totalRequests, successfulRequests: summary.successfulRequests, failedRequests: summary.failedRequests, cacheHitRate: summary.cacheHitRate, firstRequestLatency: summary.firstRequestLatency, secondRequestLatency: summary.secondRequestLatency }, null, 2))
}

main()
    .catch((error) => {
        console.error(`OCR 单词 TTS 性能实验失败: ${error.message}`)
        process.exitCode = 1
    })
    .finally(async () => {
        await pool.end().catch(() => undefined)
    })
