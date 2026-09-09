const fs = require('fs')
const path = require('path')

const REPO_ROOT = path.resolve(__dirname, '../../..')
const IMAGE_ROOT = path.join(REPO_ROOT, 'test-images')
const OUTPUT_ROOT = __dirname
const MANIFEST_PATH = path.join(OUTPUT_ROOT, 'manifest.csv')
const MAPPING_PATH = path.join(OUTPUT_ROOT, 'mapping-review.csv')
const CONDITIONS = ['clear', 'tilted', 'blur']
const SPECIAL_CARD = {
    clear: '20260827_104849',
    tilted: '20260827_111453',
    blur: '20260827_113150'
}

function csvEscape(value) {
    const text = String(value ?? '')
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function parseCsvLine(line) {
    const columns = []
    let value = ''
    let quoted = false
    for (let index = 0; index < line.length; index += 1) {
        const char = line[index]
        if (char === '"') {
            if (quoted && line[index + 1] === '"') {
                value += '"'
                index += 1
            } else {
                quoted = !quoted
            }
        } else if (char === ',' && !quoted) {
            columns.push(value)
            value = ''
        } else {
            value += char
        }
    }
    columns.push(value)
    return columns
}

function readExpectedWords() {
    const lines = fs.readFileSync(MANIFEST_PATH, 'utf8').trim().split(/\r?\n/).slice(1)
    const result = new Map()
    for (const line of lines) {
        const columns = parseCsvLine(line)
        const sourceCard = columns[1]
        if (sourceCard && !result.has(sourceCard)) result.set(sourceCard, columns[4])
    }
    if (result.size !== 30) throw new Error(`现有 manifest 未包含完整 30 张词卡，实际为 ${result.size} 张`)
    return result
}

function listTimestampFiles(condition) {
    const directory = path.join(IMAGE_ROOT, condition)
    return fs.readdirSync(directory)
        .filter((filename) => new RegExp(`^${condition}_\\d{8}_\\d{6}\\.jpg$`, 'i').test(filename))
        .map((filename) => ({
            timestamp: filename.slice(condition.length + 1, -4),
            filename
        }))
}

function buildAssignments() {
    const byCondition = Object.fromEntries(CONDITIONS.map((condition) => [
        condition,
        new Map(listTimestampFiles(condition).map((entry) => [entry.timestamp, entry.filename]))
    ]))
    const timestamps = [...new Set(CONDITIONS.flatMap((condition) => [...byCondition[condition].keys()]))].sort()
    const specialTimestamps = new Set(Object.values(SPECIAL_CARD))
    const completeTimestamps = timestamps.filter((timestamp) => !specialTimestamps.has(timestamp))
    if (completeTimestamps.length !== 29) throw new Error(`完整时间戳组应为 29 组，实际为 ${completeTimestamps.length} 组`)

    const assignments = []
    for (const condition of CONDITIONS) {
        const timestamp = SPECIAL_CARD[condition]
        const filename = byCondition[condition].get(timestamp)
        if (!filename) throw new Error(`找不到特殊图片: ${condition}/${timestamp}`)
        assignments.push({ cardNumber: 1, condition, timestamp, filename, status: 'manual-confirmed' })
    }

    completeTimestamps.forEach((timestamp, index) => {
        const cardNumber = index + 2
        for (const condition of CONDITIONS) {
            const filename = byCondition[condition].get(timestamp)
            if (!filename) throw new Error(`时间戳 ${timestamp} 缺少 ${condition} 图片`)
            assignments.push({ cardNumber, condition, timestamp, filename, status: 'auto-paired' })
        }
    })
    return assignments
}

function writeMappingReview(assignments) {
    const groups = new Map()
    for (const assignment of assignments) {
        if (!groups.has(assignment.timestamp)) groups.set(assignment.timestamp, { cardNumber: assignment.cardNumber, status: assignment.status })
        groups.get(assignment.timestamp)[assignment.condition] = `${assignment.condition}/${assignment.filename}`
    }
    const rows = ['timestamp,clear_file,tilted_file,blur_file,source_card,review_status,review_note']
    for (const [timestamp, group] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        rows.push([
            timestamp,
            group.clear || '',
            group.tilted || '',
            group.blur || '',
            `card-${String(group.cardNumber).padStart(2, '0')}`,
            group.status,
            group.status === 'manual-confirmed' ? '三张特殊图片均由人工确认属于 card-01' : ''
        ].map(csvEscape).join(','))
    }
    fs.writeFileSync(MAPPING_PATH, `${rows.join('\n')}\n`)
}

function writeManifest(assignments, expectedWords) {
    const rows = ['sample_id,source_card,condition,image_path,expected_words,capture_note']
    for (let cardNumber = 1; cardNumber <= 30; cardNumber += 1) {
        const sourceCard = `card-${String(cardNumber).padStart(2, '0')}`
        const words = expectedWords.get(sourceCard)
        for (const condition of CONDITIONS) {
            const assignment = assignments.find((item) => item.cardNumber === cardNumber && item.condition === condition)
            if (!assignment) throw new Error(`${sourceCard} 缺少 ${condition} 图片映射`)
            rows.push([
                `c${String(cardNumber).padStart(2, '0')}-${condition}`,
                sourceCard,
                condition,
                `test-images/${condition}/${assignment.filename}`,
                words,
                condition === 'clear' ? 'real photo; camera parallel to card' : condition === 'tilted' ? 'real photo; camera tilted' : 'real photo; slight blur'
            ].map(csvEscape).join(','))
        }
    }
    fs.writeFileSync(MANIFEST_PATH, `${rows.join('\n')}\n`)
}

function validate(assignments, expectedWords) {
    if (assignments.length !== 90) throw new Error(`映射记录应为 90 条，实际为 ${assignments.length} 条`)
    for (const condition of CONDITIONS) {
        const count = assignments.filter((item) => item.condition === condition).length
        if (count !== 30) throw new Error(`${condition} 图片应为 30 张，实际为 ${count} 张`)
    }
    for (let cardNumber = 1; cardNumber <= 30; cardNumber += 1) {
        const count = assignments.filter((item) => item.cardNumber === cardNumber).length
        if (count !== 3 || !expectedWords.has(`card-${String(cardNumber).padStart(2, '0')}`)) throw new Error(`card-${String(cardNumber).padStart(2, '0')} 映射不完整`)
    }
}

function main() {
    const expectedWords = readExpectedWords()
    const assignments = buildAssignments()
    validate(assignments, expectedWords)
    writeMappingReview(assignments)
    writeManifest(assignments, expectedWords)
    console.log(JSON.stringify({ cards: 30, samples: assignments.length, specialCard: 'card-01', manifest: MANIFEST_PATH, mappingReview: MAPPING_PATH }, null, 2))
}

try {
    main()
} catch (error) {
    console.error(`OCR 清单生成失败: ${error.message}`)
    process.exitCode = 1
}
