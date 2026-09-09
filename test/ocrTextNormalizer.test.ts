import assert from 'node:assert/strict'
import test from 'node:test'

const { normalizeOcrLine, normalizeOcrLines } = require('../services/ocrTextNormalizer')

test('OCR normalizer lowercases words and removes numeric suffixes with separators', () => {
    assert.deepEqual(normalizeOcrLine('ABANDON / 329'), ['abandon'])
    assert.deepEqual(normalizeOcrLine('APPLE-12'), ['apple'])
    assert.deepEqual(normalizeOcrLine('329 / BANANA'), ['banana'])
})

test('OCR normalizer removes noise and keeps valid apostrophe words', () => {
    assert.deepEqual(normalizeOcrLines(['(CAN’T)!', '42', 'a', '---', 'well-being']), ["can't", 'well', 'being'])
})
