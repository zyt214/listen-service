const fs = require('fs')
const path = require('path')
const { query, pool } = require('../../config/database')

const OUTPUT_ROOT = path.resolve(__dirname)
const CARDS_ROOT = path.join(OUTPUT_ROOT, 'cards')
const MANIFEST_PATH = path.join(OUTPUT_ROOT, 'manifest.csv')
const PRINT_HTML_PATH = path.join(OUTPUT_ROOT, 'printable-word-cards.html')
const SEED = 20260826
const CARD_COUNT = 30
const WORDS_PER_CARD = 10
const NOISE_RATE = 0.12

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

function wordLength(word) {
    return word.replace(/[^a-z]/gi, '').length
}

function isValidWord(word) {
    return /^[A-Za-z]+(?:[' ][A-Za-z]+)*$/.test(word) && wordLength(word) >= 3
}

function shuffle(values, random) {
    const copy = [...values]
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
}

function escapeXml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

function csvEscape(value) {
    const text = String(value ?? '')
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

async function loadVocabulary() {
    const rows = await query('SELECT word FROM ocr_word WHERE word IS NOT NULL AND TRIM(word) <> ? ORDER BY id ASC', [''])
    return rows
        .map((row) => String(row.word || ''))
        .map((word) => word.replace(/\s+/g, ' ').trim())
        .filter(isValidWord)
        .filter((word, index, all) => all.findIndex((item) => item.toLowerCase() === word.toLowerCase()) === index)
}

async function selectWords() {
    const random = seededRandom(SEED)
    const all = await loadVocabulary()
    const multi = shuffle(
        all.filter((word) => /[ ']/.test(word)),
        random
    )
    const short = shuffle(
        all.filter((word) => wordLength(word) >= 3 && wordLength(word) <= 5 && !multi.includes(word)),
        random
    )
    const medium = shuffle(
        all.filter((word) => wordLength(word) >= 6 && wordLength(word) <= 8 && !multi.includes(word)),
        random
    )
    const long = shuffle(
        all.filter((word) => wordLength(word) >= 9 && !multi.includes(word)),
        random
    )
    const selected = []
    const used = new Set()
    const add = (word) => {
        const key = word.toLowerCase()
        if (used.has(key)) return false
        used.add(key)
        selected.push(word)
        return true
    }

    multi.slice(0, 24).forEach(add)
    const buckets = [short, medium, long]
    let cursor = 0
    while (selected.length < CARD_COUNT * WORDS_PER_CARD) {
        const bucket = buckets[cursor % buckets.length]
        const next = bucket.find((word) => !used.has(word.toLowerCase()))
        if (!next) break
        add(next)
        cursor += 1
    }
    if (selected.length < CARD_COUNT * WORDS_PER_CARD) {
        throw new Error(`词库有效词条不足 300 个，当前仅有 ${selected.length} 个`)
    }
    return shuffle(selected.slice(0, CARD_COUNT * WORDS_PER_CARD), random)
}

function formatWordForCard(word, wordIndex, random) {
    if (random() >= NOISE_RATE) return word

    const number = 100 + Math.floor(random() * 800)
    const format = Math.floor(random() * 3)
    if (format === 0) return `${word} / ${number}`
    if (format === 1) return `${number}. ${word}`
    return `${word} (${number})`
}

function cardSvg(cardNumber, entries) {
    const rows = entries
        .map((entry, index) => {
            const y = 305 + index * 68
            return `<text x="148" y="${y}" class="word">${escapeXml(entry.display)}</text><line x1="145" y1="${y + 24}" x2="646" y2="${y + 24}" class="rule"/>`
        })
        .join('\n')
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 794 1123">
  <rect width="794" height="1123" fill="#ffffff"/>
  <rect x="54" y="54" width="686" height="1015" rx="8" fill="none" stroke="#111827" stroke-width="2"/>
  <text x="397" y="125" text-anchor="middle" class="title">English Word Card ${String(cardNumber).padStart(2, '0')}</text>
  <text x="397" y="170" text-anchor="middle" class="subtitle">Please keep the entire card in the photo</text>
  <line x1="112" y1="215" x2="682" y2="215" class="header-rule"/>
  ${rows}
  <text x="397" y="1035" text-anchor="middle" class="footer">OCR benchmark · card ${String(cardNumber).padStart(2, '0')}</text>
  <style>
    .title { font-family: Arial, sans-serif; font-size: 30px; font-weight: 700; fill: #111827; }
    .subtitle { font-family: Arial, sans-serif; font-size: 14px; fill: #6b7280; }
    .word { font-family: Arial, sans-serif; font-size: 31px; font-weight: 600; fill: #111827; }
    .rule { stroke: #e5e7eb; stroke-width: 1; }
    .header-rule { stroke: #111827; stroke-width: 2; }
    .footer { font-family: Arial, sans-serif; font-size: 12px; fill: #9ca3af; }
  </style>
</svg>`
}

function buildManifest(cards) {
    const rows = ['sample_id,source_card,condition,image_path,expected_words,capture_note']
    for (const card of cards) {
        for (const condition of ['clear', 'tilted', 'blur']) {
            const id = `c${String(card.number).padStart(2, '0')}-${condition}`
            rows.push(
                [
                    id,
                    `card-${String(card.number).padStart(2, '0')}`,
                    condition,
                    `images/${condition}/card-${String(card.number).padStart(2, '0')}.jpg`,
                    card.entries.map((entry) => entry.word).join('|'),
                    `${condition === 'clear' ? 'printed 24pt; camera parallel to card' : condition === 'tilted' ? 'printed 24pt; camera tilted 8-12 degrees' : 'printed 24pt; slight autofocus or motion blur'}; ${Math.round(NOISE_RATE * 100)}% deterministic page/index noise`
                ]
                    .map(csvEscape)
                    .join(',')
            )
        }
    }
    return `${rows.join('\n')}\n`
}

function buildPrintableHtml(cards) {
    const pages = cards
        .map((card) => {
            const svg = cardSvg(card.number, card.entries)
            return `<section class="page">${svg}</section>`
        })
        .join('\n')
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>OCR Word Cards</title><style>@page{size:A4;margin:0}html,body{margin:0;padding:0}.page{width:210mm;height:297mm;break-after:page;page-break-after:always}.page:last-child{break-after:auto;page-break-after:auto}.page svg{display:block;width:210mm;height:297mm}</style></head><body>${pages}</body></html>`
}

async function main() {
    fs.mkdirSync(CARDS_ROOT, { recursive: true })
    fs.mkdirSync(path.join(OUTPUT_ROOT, 'images/clear'), { recursive: true })
    fs.mkdirSync(path.join(OUTPUT_ROOT, 'images/tilted'), { recursive: true })
    fs.mkdirSync(path.join(OUTPUT_ROOT, 'images/blur'), { recursive: true })
    fs.mkdirSync(path.join(OUTPUT_ROOT, 'results'), { recursive: true })
    fs.mkdirSync(path.join(OUTPUT_ROOT, 'reports'), { recursive: true })
    const selected = await selectWords()
    const noiseRandom = seededRandom(SEED + 1)
    const cards = Array.from({ length: CARD_COUNT }, (_, index) => {
        const words = selected.slice(index * WORDS_PER_CARD, (index + 1) * WORDS_PER_CARD)
        const startIndex = index * WORDS_PER_CARD
        return {
            number: index + 1,
            entries: words.map((word, wordIndex) => ({
                word,
                display: formatWordForCard(word, startIndex + wordIndex, noiseRandom)
            }))
        }
    })
    cards.forEach((card) => fs.writeFileSync(path.join(CARDS_ROOT, `card-${String(card.number).padStart(2, '0')}.svg`), cardSvg(card.number, card.entries)))
    fs.writeFileSync(MANIFEST_PATH, buildManifest(cards))
    fs.writeFileSync(PRINT_HTML_PATH, buildPrintableHtml(cards))
    fs.writeFileSync(
        path.join(OUTPUT_ROOT, 'README.md'),
        `# OCR 图片实验卡片\n\n- 数据来源：MySQL ocr_word 表\n- 固定随机种子：${SEED}\n- 卡片数量：${CARD_COUNT}\n- 每卡词条：${WORDS_PER_CARD}\n- 词条总数：${selected.length}\n- 噪声注入率：${Math.round(NOISE_RATE * 100)}%，随机模拟页码或编号格式\n- 打印文件：printable-word-cards.html\n- 单卡文件：cards/card-01.svg 至 cards/card-30.svg\n\n请将合集按 A4、100% 比例打印或在 A4 尺寸页面展示，再用同一手机拍摄 clear、tilted、blur 三种条件。真实拍摄后将图片放入 images/ 对应目录。manifest.csv 只记录干净的标准词条。\n`
    )
    console.log(JSON.stringify({ seed: SEED, source: 'ocr_word', cards: cards.length, words: selected.length, manifest: MANIFEST_PATH, printable: PRINT_HTML_PATH }, null, 2))
}

main()
    .catch((error) => {
        console.error('生成 OCR 词卡失败:', error.message)
        process.exitCode = 1
    })
    .finally(() => pool.end())
