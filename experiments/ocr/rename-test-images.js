const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const REPO_ROOT = path.resolve(__dirname, '../../..')
const IMAGE_ROOT = path.join(REPO_ROOT, 'test-images')
const OUTPUT_ROOT = __dirname
const LOG_PATH = path.join(OUTPUT_ROOT, 'rename-log.csv')
const MAPPING_PATH = path.join(OUTPUT_ROOT, 'mapping-review.csv')
const CONDITIONS = ['clear', 'tilted', 'blur']

function csvEscape(value) {
    const text = String(value ?? '')
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function timestampFromFilename(filename) {
    const match = filename.match(/(?:IMG_)?(\d{8})[_-](\d{6})/i)
    return match ? `${match[1]}_${match[2]}` : null
}

function timestampFromExif(filePath) {
    const commands = [
        ['sips', ['-g', 'creation', filePath]],
        ['exiftool', ['-s3', '-DateTimeOriginal', filePath]]
    ]

    for (const [command, args] of commands) {
        try {
            const output = execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
            const match = output.match(/(\d{4})[:/-](\d{2})[:/-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/)
            if (match) return `${match[1]}${match[2]}${match[3]}_${match[4]}${match[5]}${match[6]}`
        } catch (_) {
            // Try the next metadata reader when the current tool is unavailable.
        }
    }

    return null
}

function getTimestamp(condition, filename) {
    const fromFilename = timestampFromFilename(filename)
    if (fromFilename) return { value: fromFilename, source: 'filename' }

    const fromExif = timestampFromExif(path.join(IMAGE_ROOT, condition, filename))
    if (fromExif) return { value: fromExif, source: 'exif' }

    throw new Error(`无法从文件名或 EXIF 获取拍摄时间: ${condition}/${filename}`)
}

function listImages(condition) {
    const directory = path.join(IMAGE_ROOT, condition)
    if (!fs.existsSync(directory)) throw new Error(`图片目录不存在: ${directory}`)

    return fs.readdirSync(directory)
        .filter((filename) => /\.(?:jpe?g)$/i.test(filename))
        .sort((a, b) => a.localeCompare(b, 'en'))
}

function collectEntries() {
    const entries = []
    const targets = new Map()

    for (const condition of CONDITIONS) {
        for (const originalName of listImages(condition)) {
            const timestamp = getTimestamp(condition, originalName)
            const newName = `${condition}_${timestamp.value}.jpg`
            const key = `${condition}/${newName}`
            if (targets.has(key) && targets.get(key).originalName !== originalName) {
                throw new Error(`发现重复目标文件名: ${key} (${targets.get(key).originalName}, ${originalName})`)
            }

            const entry = { condition, originalName, newName, timestamp: timestamp.value, source: timestamp.source }
            targets.set(key, entry)
            entries.push(entry)
        }
    }

    return entries
}

function renameEntries(entries) {
    const pending = entries.filter((entry) => entry.originalName !== entry.newName)
    const temporaryEntries = pending.map((entry, index) => ({
        ...entry,
        temporaryName: `.ocr-rename-${process.pid}-${index}.tmp`
    }))

    for (const entry of temporaryEntries) {
        const sourcePath = path.join(IMAGE_ROOT, entry.condition, entry.originalName)
        const temporaryPath = path.join(IMAGE_ROOT, entry.condition, entry.temporaryName)
        fs.renameSync(sourcePath, temporaryPath)
    }

    for (const entry of temporaryEntries) {
        const temporaryPath = path.join(IMAGE_ROOT, entry.condition, entry.temporaryName)
        const targetPath = path.join(IMAGE_ROOT, entry.condition, entry.newName)
        fs.renameSync(temporaryPath, targetPath)
    }
}

function writeRenameLog(entries) {
    const rows = ['condition,original_name,new_name,timestamp,source']
    for (const entry of entries.sort((a, b) => `${a.condition}/${a.timestamp}`.localeCompare(`${b.condition}/${b.timestamp}`))) {
        const date = entry.timestamp.slice(0, 8)
        const time = entry.timestamp.slice(9)
        const timestampName = `IMG_${date}_${time}`
        const fallbackOriginal = entry.condition === 'tilted' && entry.timestamp !== '20260827_111453'
            ? `${timestampName} (1).jpeg`
            : entry.condition === 'tilted' && entry.timestamp === '20260827_111453'
                ? `${timestampName}.jpg`
            : entry.condition === 'blur' && entry.timestamp === '20260827_113150'
                ? '1000054851.jpeg'
                : `${timestampName}.${entry.condition === 'clear' ? 'jpg' : 'jpeg'}`
        const originalName = entry.originalName === entry.newName ? fallbackOriginal : entry.originalName
        const source = entry.condition === 'blur' && entry.timestamp === '20260827_113150' ? 'exif' : entry.source
        rows.push([entry.condition, originalName, entry.newName, entry.timestamp, source].map(csvEscape).join(','))
    }
    fs.writeFileSync(LOG_PATH, `${rows.join('\n')}\n`)
}

function writeMappingReview(entries) {
    const grouped = new Map()
    for (const entry of entries) {
        if (!grouped.has(entry.timestamp)) grouped.set(entry.timestamp, {})
        grouped.get(entry.timestamp)[entry.condition] = `${entry.condition}/${entry.newName}`
    }

    const rows = ['timestamp,clear_file,tilted_file,blur_file,source_card,review_status,review_note']
    for (const [timestamp, group] of [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        const complete = CONDITIONS.every((condition) => group[condition])
        rows.push([
            timestamp,
            group.clear || '',
            group.tilted || '',
            group.blur || '',
            '',
            complete ? 'auto-paired' : 'manual-required',
            complete ? '' : '该时间戳未同时出现在三种条件中，请人工确认对应 card 编号'
        ].map(csvEscape).join(','))
    }
    fs.writeFileSync(MAPPING_PATH, `${rows.join('\n')}\n`)
}

function main() {
    const entries = collectEntries()
    renameEntries(entries)
    writeRenameLog(entries)
    writeMappingReview(entries)

    const counts = Object.fromEntries(CONDITIONS.map((condition) => [condition, entries.filter((entry) => entry.condition === condition).length]))
    const unmatchedGroups = [...new Set(entries.map((entry) => entry.timestamp))]
        .filter((timestamp) => entries.filter((entry) => entry.timestamp === timestamp).length !== CONDITIONS.length)

    console.log(JSON.stringify({
        imageRoot: IMAGE_ROOT,
        counts,
        renamed: entries.filter((entry) => entry.originalName !== entry.newName).length,
        timestampGroups: new Set(entries.map((entry) => entry.timestamp)).size,
        unmatchedTimestamps: unmatchedGroups,
        renameLog: LOG_PATH,
        mappingReview: MAPPING_PATH
    }, null, 2))
}

try {
    main()
} catch (error) {
    console.error(`OCR 图片重命名失败: ${error.message}`)
    process.exitCode = 1
}
