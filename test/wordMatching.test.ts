import assert from 'node:assert/strict'
import test from 'node:test'

import { alignWordLists, matchOcrWords, normalizeOcrText, normalizedSimilarity } from '../../yylisten/src/utils/wordMatching'

test('OCR text normalization handles case, punctuation, digits, and single-character noise', () => {
    assert.deepEqual(normalizeOcrText(['1. APPLE,', 'can’t', 'a', '42']), ['apple', "can't"])
})

test('alignment keeps later exact words aligned when OCR inserts noise', () => {
    const matches = alignWordLists(['apple', 'banana'], ['apple', 'noise', 'banana'])
    assert.deepEqual(matches.map((item) => item.status), ['exact', 'exact'])
})

test('multi-word textbook entries consume their matching OCR token sequence', () => {
    const matches = matchOcrWords(['pencil box', 'book'], ['PENCIL', 'BOX', 'book'])
    assert.deepEqual(matches.map((item) => item.status), ['exact', 'exact'])
    assert.equal(matches[0].recognized, 'pencil box')
})

test('fuzzy matches are flagged for review and never treated as correct', () => {
    const [match] = matchOcrWords(['apple'], ['applf'])
    assert.equal(match.status, 'fuzzy')
    assert.equal(match.isCorrect, false)
    assert.equal(match.similarity, 0.8)
})

test('missing, incorrect, and duplicate words are represented deterministically', () => {
    const missing = alignWordLists(['apple', 'banana'], ['apple'])
    assert.deepEqual(missing.map((item) => item.status), ['exact', 'missing'])
    const incorrect = alignWordLists(['apple', 'banana'], ['apple', 'pear'])
    assert.deepEqual(incorrect.map((item) => item.status), ['exact', 'incorrect'])
    const duplicate = alignWordLists(['apple', 'apple'], ['apple', 'apple'])
    assert.deepEqual(duplicate.map((item) => item.status), ['exact', 'exact'])
    assert.equal(normalizedSimilarity('apple', 'pear') < 0.8, true)
})
