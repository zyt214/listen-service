const fs = require('fs')
const path = require('path')

const BASE_URL = (process.env.TTS_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '')
const TOKEN = process.env.TTS_BEARER_TOKEN || ''
const TEXT = process.env.TTS_TEXT || 'This is a reproducible TTS cache benchmark.'
const REQUESTS = Math.max(10, Number(process.env.TTS_REQUESTS || 10))
const ALT_VOICE_ID = process.env.TTS_ALT_VOICE_ID || ''
const OUTPUT_PATH = process.env.TTS_RESULTS_PATH || path.join(__dirname, 'tts-benchmark.json')

async function request(text = TEXT, voiceId) {
    const startedAt = Date.now()
    const response = await fetch(`${BASE_URL}/api/integrations/tts`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${TOKEN}`
        },
        body: JSON.stringify({ text, lang: 'en-US', voiceId })
    })
    const body = await response.json().catch(() => null)
    if (!response.ok || !body?.success) {
        throw new Error(`TTS 请求失败 (${response.status}): ${body?.message || 'unknown error'}`)
    }
    const data = body.data?.data || body.data || {}
    return {
        requestedAt: new Date().toISOString(),
        httpStatus: response.status,
        cached: Boolean(data.cached),
        latencyMs: Number(data.latencyMs ?? Date.now() - startedAt),
        storageKey: data.storageKey || '',
        audioAssetId: data.audioAssetId || null,
        traceId: data.traceId || ''
    }
}

function average(values) {
    return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null
}

async function main() {
    if (!TOKEN) throw new Error('请设置 TTS_BEARER_TOKEN（登录后获得的 Bearer token）')
    const requests = []
    for (let index = 0; index < REQUESTS; index += 1) requests.push(await request())
    const alternateVoiceRequest = ALT_VOICE_ID ? await request(TEXT, ALT_VOICE_ID) : null
    const misses = requests.filter((item) => !item.cached)
    const hits = requests.filter((item) => item.cached)
    const result = {
        generatedAt: new Date().toISOString(),
        baseUrl: BASE_URL,
        text: TEXT,
        requestCount: requests.length,
        cacheHitRate: Number((hits.length / requests.length).toFixed(4)),
        thirdPartyCallCount: misses.length,
        firstRequest: requests[0] || null,
        firstRequestLatencyMs: requests[0]?.latencyMs ?? null,
        cacheHitAverageLatencyMs: average(hits.map((item) => item.latencyMs)),
        cacheMissAverageLatencyMs: average(misses.map((item) => item.latencyMs)),
        alternateVoiceRequest,
        requests
    }
    fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(result, null, 2)}\n`)
    console.log(JSON.stringify({ output: OUTPUT_PATH, requestCount: result.requestCount, cacheHitRate: result.cacheHitRate, thirdPartyCallCount: result.thirdPartyCallCount, firstRequestLatencyMs: result.firstRequestLatencyMs, cacheHitAverageLatencyMs: result.cacheHitAverageLatencyMs }, null, 2))
}

main().catch((error) => {
    console.error(`TTS 性能实验失败: ${error.message}`)
    process.exitCode = 1
})
