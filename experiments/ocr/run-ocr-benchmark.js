const fs = require('fs')
const path = require('path')
const os = require('os')
const { execFileSync } = require('child_process')

const { config } = require('../../config/env')

const INPUT_PATH = process.env.OCR_BENCHMARK_PATH || path.join(__dirname, 'ocr-benchmark.csv')
const OUTPUT_PATH = process.env.OCR_BENCHMARK_OUTPUT || INPUT_PATH
const SUMMARY_PATH = process.env.OCR_BENCHMARK_SUMMARY || path.join(__dirname, 'ocr-run-summary.json')
const API_URL = process.env.OCR_API_URL || 'https://api.ocr.space/parse/image'
const TEMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'yylisten-ocr-'))

function parseCsv(text) {
    const rows = []
    let row = []
    let value = ''
    let quoted = false
    for (let index = 0; index < text.length; index += 1) {
        const char = text[index]
        if (char === '"') {
            if (quoted && text[index + 1] === '"') { value += '"'; index += 1 }
            else quoted = !quoted
        } else if (char === ',' && !quoted) { row.push(value); value = '' }
        else if ((char === '\n' || char === '\r') && !quoted) {
            if (char === '\r' && text[index + 1] === '\n') index += 1
            row.push(value)
            if (row.some((item) => item !== '')) rows.push(row)
            row = []
            value = ''
        } else value += char
    }
    if (value || row.length) { row.push(value); if (row.some((item) => item !== '')) rows.push(row) }
    const headers = rows.shift() || []
    return rows.map((columns) => Object.fromEntries(headers.map((header, index) => [header, columns[index] || ''])))
}

function escapeCsv(value) {
    const text = String(value ?? '')
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function imagePath(relativePath) {
    return path.resolve(__dirname, '../..', '..', relativePath)
}

async function recognize(row) {
    const file = imagePath(row.image_path)
    const compressedFile = path.join(TEMP_ROOT, `${row.sample_id}.jpg`)
    try {
        execFileSync('sips', ['-Z', '1600', '-s', 'format', 'jpeg', '-s', 'formatOptions', '60', file, '--out', compressedFile], { stdio: 'ignore' })
    } catch (_) {
        fs.copyFileSync(file, compressedFile)
    }
    const image = fs.readFileSync(compressedFile).toString('base64')
    const form = new FormData()
    form.append('apikey', config.integrations.ocrSpaceApiKey)
    form.append('language', 'eng')
    form.append('isOverlayRequired', 'false')
    form.append('OCREngine', '2')
    form.append('base64Image', `data:image/jpeg;base64,${image}`)
    const response = await fetch(API_URL, { method: 'POST', body: form })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result) throw new Error(`${row.sample_id}: HTTP ${response.status}`)
    if (result.IsErroredOnProcessing) {
        const message = Array.isArray(result.ErrorMessage) ? result.ErrorMessage.join('; ') : result.ErrorMessage
        throw new Error(`${row.sample_id}: ${message || 'OCR processing error'}`)
    }
    const lines = (result.ParsedResults || [])
        .map((item) => item.ParsedText || '')
        .join('\n')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
    return lines.join('|')
}

async function main() {
    if (!config.integrations.ocrSpaceApiKey) throw new Error('OCR_SPACE_API_KEY 未配置')
    const rows = parseCsv(fs.readFileSync(INPUT_PATH, 'utf8'))
    if (rows.length !== 90) throw new Error(`基准表应包含 90 条样本，实际为 ${rows.length} 条`)
    const startedAt = new Date().toISOString()
    let collected = 0
    for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index]
        if (!row.ocr_lines) {
            row.ocr_lines = await recognize(row)
            collected += 1
            console.log(`${index + 1}/90 ${row.sample_id}`)
            fs.writeFileSync(OUTPUT_PATH, [
                'sample_id,image_path,condition,expected_words,ocr_lines,manual_status',
                ...rows.map((item) => [item.sample_id, item.image_path, item.condition, item.expected_words, item.ocr_lines, item.manual_status].map(escapeCsv).join(','))
            ].join('\n') + '\n')
        }
    }
    const summary = {
        startedAt,
        finishedAt: new Date().toISOString(),
        api: API_URL,
        samples: rows.length,
        conditions: Object.fromEntries(['clear', 'tilted', 'blur'].map((condition) => [condition, rows.filter((row) => row.condition === condition).length])),
        newlyCollected: collected,
        reusedExisting: rows.length - collected,
        imagePreprocessing: 'temporary JPEG resize max 1600px, quality 60; original files unchanged',
        annotation: 'controlled printed-card truth; human visual spot-check required'
    }
    fs.writeFileSync(SUMMARY_PATH, `${JSON.stringify(summary, null, 2)}\n`)
    console.log(JSON.stringify({ output: OUTPUT_PATH, samples: rows.length, status: 'ocr-lines-collected', manualStatus: 'requires-human-review' }, null, 2))
}

main().catch((error) => {
    console.error(`OCR 原始输出采集失败: ${error.message}`)
    process.exitCode = 1
})
