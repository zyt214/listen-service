/**
 * Normalize OCR lines for the English word-list use case.
 * Only English word tokens are exposed to consumers; page numbers and
 * separators such as "abandon / 329" are intentionally discarded.
 */
function normalizeOcrLine(line: unknown) {
    const normalized = String(line || '')
        .normalize('NFKC')
        .replace(/[’‘`]/g, "'")
        .toLowerCase()

    return (normalized.match(/[a-z]+(?:'[a-z]+)?/g) || [])
        .filter((token) => !/^[a-z]$/.test(token))
}

function normalizeOcrLines(lines: unknown[] = []) {
    return lines.flatMap((line) => normalizeOcrLine(line))
}

module.exports = {
    normalizeOcrLine,
    normalizeOcrLines
}
