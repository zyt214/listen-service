const fs = require('fs')
const path = require('path')

const ROOT = __dirname
const MANIFEST_PATH = path.join(ROOT, 'manifest.csv')
const OUTPUT_PATH = path.join(ROOT, 'ocr-benchmark.csv')

function parseCsv(text) {
    return text.trim().split(/\r?\n/).slice(1).map((line) => {
        const fields = []
        let value = ''
        let quoted = false
        for (let index = 0; index < line.length; index += 1) {
            const char = line[index]
            if (char === '"') quoted = !quoted
            else if (char === ',' && !quoted) { fields.push(value); value = '' }
            else value += char
        }
        fields.push(value)
        return fields
    })
}

function escapeCsv(value) {
    const text = String(value ?? '')
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function main() {
    const rows = parseCsv(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    if (rows.length !== 90) throw new Error(`manifest 应包含 90 条样本，实际为 ${rows.length} 条`)
    const output = ['sample_id,image_path,condition,expected_words,ocr_lines,manual_status']
    for (const [sampleId, _sourceCard, condition, imagePath, expectedWords] of rows) {
        output.push([sampleId, imagePath, condition, expectedWords, '', ''].map(escapeCsv).join(','))
    }
    fs.writeFileSync(OUTPUT_PATH, `${output.join('\n')}\n`)
    console.log(JSON.stringify({ output: OUTPUT_PATH, samples: rows.length, status: 'template-generated' }, null, 2))
}

try {
    main()
} catch (error) {
    console.error(`OCR 基准模板生成失败: ${error.message}`)
    process.exitCode = 1
}
