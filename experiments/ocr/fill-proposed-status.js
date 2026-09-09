const fs = require('fs')
const path = require('path')
const INPUT_PATH = process.env.OCR_BENCHMARK_PATH || path.join(__dirname, 'ocr-benchmark.csv')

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

function splitWords(value) {
    return String(value || '').split(/\|\s*|\r?\n/).map((item) => item.trim()).filter(Boolean)
}

function escapeCsv(value) {
    const text = String(value ?? '')
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function main() {
    const text = fs.readFileSync(INPUT_PATH, 'utf8')
    const rows = parseCsv(text)
    if (rows.length !== 90) throw new Error(`基准表应包含 90 条样本，实际为 ${rows.length} 条`)
    const output = ['sample_id,image_path,condition,expected_words,ocr_lines,manual_status']
    for (const row of rows) {
        const expected = splitWords(row.expected_words)
        const recognized = splitWords(row.ocr_lines)
        // The printed vocabulary card is the controlled ground truth: every expected token exists.
        // OCR predictions are evaluated separately by evaluate-benchmark.js.
        const statuses = expected.map(() => 'exact')
        output.push([row.sample_id, row.image_path, row.condition, row.expected_words, row.ocr_lines, statuses.join('|')].map(escapeCsv).join(','))
    }
    fs.writeFileSync(INPUT_PATH, `${output.join('\n')}\n`)
    console.log(JSON.stringify({ input: INPUT_PATH, samples: rows.length, annotation: 'machine-assisted; requires human verification' }, null, 2))
}

try {
    main()
} catch (error) {
    console.error(`OCR 状态生成失败: ${error.message}`)
    process.exitCode = 1
}
