import assert from 'node:assert/strict'
import test from 'node:test'

const studyService = require('../services/studyService')
const authRequired = require('../middlewares/authRequired')
const { createTtsAudioKey } = require('../services/storageService')

test('vocabulary progress rejects invalid sources and empty word lists before database access', async () => {
    await assert.rejects(
        () => studyService.updateVocabularyWordsProgress(1, { sourceType: 'invalid', sourceId: 'x', words: [{ word: 'apple' }] }),
        { statusCode: 400 }
    )
    await assert.rejects(
        () => studyService.updateVocabularyWordsProgress(1, { sourceType: 'textbook', sourceId: 'x', words: [] }),
        { statusCode: 400 }
    )
    await assert.rejects(
        () => studyService.updateVocabularyWordsProgress(1, { sourceType: 'textbook', sourceId: 'x', words: [{ word: 'apple', isCorrect: 'yes' }] }),
        { statusCode: 400 }
    )
})

test('protected study routes reject requests without a bearer token', async () => {
    let response: any
    const res = {
        status: (code: number) => ({
            json: (body: any) => {
                response = { code, body }
            }
        })
    }
    await authRequired({ headers: {} }, res, () => undefined)
    assert.equal(response.code, 401)
    assert.equal(response.body.success, false)
})

test('TTS cache keys are stable for identical synthesis parameters and distinct for audio variants', () => {
    const base = { text: 'apple', voiceId: 'voice-a', model: 'speech-2.8-hd', lang: 'en-US', sampleRate: 32000, speed: 1.2, format: 'mp3' }
    assert.equal(createTtsAudioKey(base), createTtsAudioKey({ ...base }))
    assert.notEqual(createTtsAudioKey(base), createTtsAudioKey({ ...base, voiceId: 'voice-b' }))
    assert.notEqual(createTtsAudioKey(base), createTtsAudioKey({ ...base, speed: 0.9 }))
})
