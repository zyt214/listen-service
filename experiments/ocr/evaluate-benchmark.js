const fs = require('fs')
const path = require('path')

const { matchOcrWords, normalizeOcrText } = require('../../../yylisten/src/utils/wordMatching')

const INPUT_PATH = process.env.OCR_BENCHMARK_PATH || path.join(__dirname, 'ocr-benchmark.csv')
const OUTPUT_PATH = process.env.OCR_RESULTS_PATH || path.join(__dirname, 'ocr-results.json')
const CONDITIONS = ['clear', 'tilted', 'blur']

function parseCsv(text) {
    const rows = []
    let row = []
    let value = ''
    let quoted = false
    for (let index = 0; index < text.length; index += 1) {
        const char = text[index]
        if (char === '"') {
            if (quoted && text[index + 1] === '"') {
                value += '"'
                index += 1
            } else {
                quoted = !quoted
            }
        } else if (char === ',' && !quoted) {
            row.push(value)
            value = ''
        } else if ((char === '\n' || char === '\r') && !quoted) {
            if (char === '\r' && text[index + 1] === '\n') index += 1
            row.push(value)
            if (row.some((item) => item !== '')) rows.push(row)
            row = []
            value = ''
        } else {
            value += char
        }
    }
    if (value || row.length) {
        row.push(value)
        if (row.some((item) => item !== '')) rows.push(row)
    }
    if (!rows.length) return []
    const headers = rows.shift()
    return rows.map((columns) => Object.fromEntries(headers.map((header, index) => [header, columns[index] || ''])))
}

function splitWords(value) {
    return String(value || '')
        .split(/\|\s*|\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean)
}

function baselineMatch(expectedWords, recognizedLines) {
    const recognizedWords = normalizeOcrText(recognizedLines)
    return expectedWords.map((expected, index) => {
        const recognized = recognizedWords[index] || ''
        return recognized && normalizeOcrText([expected])[0] === recognized ? 'exact' : recognized ? 'incorrect' : 'missing'
    })
}

function metrics(predictions, truth) {
    const truePositives = predictions.filter((status, index) => status === 'exact' && truth[index] === 'exact').length
    const falseNegatives = predictions.filter((status, index) => truth[index] === 'exact' && status !== 'exact').length
    const falsePositives = predictions.filter((status, index) => truth[index] !== 'exact' && status === 'exact').length
    const precision = truePositives + falsePositives ? truePositives / (truePositives + falsePositives) : 0
    const recall = truePositives + falseNegatives ? truePositives / (truePositives + falseNegatives) : 0
    const f1 = precision + recall ? 2 * precision * recall / (precision + recall) : 0
    return {
        words: predictions.length,
        exact: predictions.filter((status) => status === 'exact').length,
        fuzzy: predictions.filter((status) => status === 'fuzzy').length,
        missing: predictions.filter((status) => status === 'missing').length,
        incorrect: predictions.filter((status) => status === 'incorrect').length,
        precision: Number(precision.toFixed(4)),
        recall: Number(recall.toFixed(4)),
        f1: Number(f1.toFixed(4)),
        wholeWordAccuracy: Number((predictions.length ? truePositives / predictions.length : 0).toFixed(4))
    }
}

function aggregate(items) {
    const predictions = items.flatMap((item) => item.predictions)
    const truth = items.flatMap((item) => item.truth)
    return metrics(predictions, truth)
}

function evaluateRow(row) {
    const expectedWords = splitWords(row.expected_words)
    const ocrLines = splitWords(row.ocr_lines)
    const manualStatus = splitWords(row.manual_status)
    if (!expectedWords.length) throw new Error(`${row.sample_id || 'unknown'} 缺少 expected_words`)
    if (!ocrLines.length || !manualStatus.length) throw new Error(`${row.sample_id || 'unknown'} 尚未填写 ocr_lines 或 manual_status`)
    if (manualStatus.length !== expectedWords.length) throw new Error(`${row.sample_id || 'unknown'} manual_status 数量应为 ${expectedWords.length}，实际为 ${manualStatus.length}`)
    if (manualStatus.some((status) => !['exact', 'fuzzy', 'missing', 'incorrect'].includes(status))) throw new Error(`${row.sample_id || 'unknown'} 存在非法 manual_status`)
    const improved = matchOcrWords(expectedWords, ocrLines).map((item) => item.status)
    return {
        sampleId: row.sample_id,
        condition: row.condition,
        imagePath: row.image_path,
        baseline: baselineMatch(expectedWords, ocrLines),
        improved,
        manualStatus
    }
}

function main() {
    if (!fs.existsSync(INPUT_PATH)) throw new Error(`找不到 OCR 基准文件: ${INPUT_PATH}`)
    const rows = parseCsv(fs.readFileSync(INPUT_PATH, 'utf8'))
    if (!rows.length) throw new Error('OCR 基准文件没有数据行，请先填写 OCR 原始输出和人工状态')
    const evaluated = rows.map(evaluateRow)
    const byCondition = Object.fromEntries(CONDITIONS.map((condition) => {
        const conditionRows = evaluated.filter((item) => item.condition === condition)
        return [condition, {
            samples: conditionRows.length,
            baseline: aggregate(conditionRows.map((item) => ({ predictions: item.baseline, truth: item.manualStatus }))),
            improved: aggregate(conditionRows.map((item) => ({ predictions: item.improved, truth: item.manualStatus })))
        }]
    }))
    const result = {
        generatedAt: new Date().toISOString(),
        input: INPUT_PATH,
        samples: evaluated.length,
        baseline: aggregate(evaluated.map((item) => ({ predictions: item.baseline, truth: item.manualStatus }))),
        improved: aggregate(evaluated.map((item) => ({ predictions: item.improved, truth: item.manualStatus }))),
        byCondition,
        rows: evaluated
    }
    fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(result, null, 2)}\n`)
    console.log(JSON.stringify({ output: OUTPUT_PATH, samples: result.samples, baseline: result.baseline, improved: result.improved, byCondition }, null, 2))
}

try {
    main()
} catch (error) {
    console.error(`OCR 指标计算失败: ${error.message}`)
    process.exitCode = 1
}
