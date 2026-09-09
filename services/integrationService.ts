const { config } = require('../config/env')
const { badRequest, serviceUnavailable } = require('../utils/httpError')
const AudioAsset = require('../models/audioAsset')
const storageService = require('./storageService')
const { normalizeOcrLines } = require('./ocrTextNormalizer')

function normalizeBase64Image(base64Image: unknown) {
    if (typeof base64Image !== 'string' || !base64Image.trim()) {
        throw badRequest('图片内容不能为空')
    }

    const trimmed = base64Image.trim()
    const base64Data = trimmed.replace(/^data:image\/[^;]+;base64,/, '')
    return `data:image/png;base64,${base64Data}`
}

function validateOcrLanguage(language: unknown) {
    const value = typeof language === 'string' && language.trim() ? language.trim() : 'eng'
    if (!/^[a-z]{3}$/i.test(value)) {
        throw badRequest('OCR 语言参数格式不正确')
    }

    return value
}

async function recognizeImage(payload: any) {
    if (!config.integrations.ocrSpaceApiKey) {
        throw serviceUnavailable('OCR 服务未配置')
    }

    const formData = new FormData()
    formData.append('apikey', config.integrations.ocrSpaceApiKey)
    formData.append('language', validateOcrLanguage(payload.language))
    formData.append('base64Image', normalizeBase64Image(payload.base64Image))
    formData.append('isOverlayRequired', payload.isOverlayRequired === false ? 'false' : 'true')
    formData.append('scale', payload.scale === false ? 'false' : 'true')
    formData.append('OCREngine', String(payload.ocrEngine || 2))

    const response = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        body: formData
    })

    const result = await response.json().catch(() => null)
    if (!response.ok || !result) {
        throw serviceUnavailable('OCR 服务请求失败')
    }

    const parsedText =
        result.ParsedResults?.map((item: any) => item.ParsedText)
            .filter(Boolean)
            .join('\n') || ''
    const overlayLines = result.ParsedResults?.flatMap((item: any) => item.TextOverlay?.Lines?.map((line: any) => line.LineText).filter(Boolean) || []) || []
    const textLines = parsedText
        .split(/\r?\n/)
        .map((line: string) => line.trim())
        .filter(Boolean)

    if ((result.IsErroredOnProcessing || (result.OCRExitCode && result.OCRExitCode !== 1)) && !parsedText) {
        const message = Array.isArray(result.ErrorMessage) ? result.ErrorMessage.join('；') : result.ErrorMessage
        throw serviceUnavailable(message || 'OCR 识别失败')
    }

    const rawLines = overlayLines.length > 0 ? overlayLines : textLines
    const lines = normalizeOcrLines(rawLines)
    const text = lines.join('\n')

    return {
        text,
        lines,
        raw: result
    }
}

function validateTtsText(text: unknown) {
    if (typeof text !== 'string' || !text.trim()) {
        throw badRequest('合成文本不能为空')
    }

    const value = text.trim()
    if (value.length > 500) {
        throw badRequest('合成文本不能超过 500 个字符')
    }

    return value
}

async function fetchJson(url: string, options: any, errorMessage: string) {
    try {
        const response = await fetch(url, options)
        const data = await response.json().catch(() => null)
        return { response, data }
    } catch (error) {
        console.error(errorMessage, {
            message: error?.message,
            cause: error?.cause?.message
        })
        throw serviceUnavailable(errorMessage)
    }
}

async function fetchBuffer(url: string, errorMessage: string) {
    try {
        const response = await fetch(url)
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`)
        }

        return Buffer.from(await response.arrayBuffer())
    } catch (error) {
        console.error(errorMessage, {
            message: error?.message,
            cause: error?.cause?.message
        })
        throw serviceUnavailable(errorMessage)
    }
}

async function synthesizeSpeech(payload: any) {
    const startedAt = Date.now()
    const withLatency = (result: any) => ({ ...result, latencyMs: Date.now() - startedAt })
    if (!config.integrations.miniMaxApiKey) {
        throw serviceUnavailable('语音合成服务未配置')
    }

    const text = validateTtsText(payload.text)
    const model = payload.model || 'speech-2.8-hd'
    const voiceId = payload.voiceId || config.integrations.miniMaxVoiceId
    const sampleRate = 32000
    const format = 'mp3'
    const speed = 1.2
    const storageKey = storageService.createTtsAudioKey({
        text,
        voiceId,
        model,
        lang: payload.lang,
        format,
        sampleRate,
        speed
    })

    const existingAsset = await AudioAsset.findByStorageKey(storageKey)
    if (existingAsset?.url) {
        try {
            await storageService.ensurePublicRead(storageKey)
        } catch (error) {
            storageService.logCosError('历史音频对象 ACL 修正失败', error)
        }

        return withLatency({
            audio: existingAsset.url,
            storageKey: existingAsset.storageKey,
            audioAssetId: existingAsset.id,
            cached: true,
            traceId: existingAsset.sourceTraceId || '',
            extraInfo: null
        })
    }

    try {
        const exists = await storageService.objectExists(storageKey)
        if (exists) {
            const storedUrl = storageService.buildPublicUrl(storageKey)
            const asset = await AudioAsset.upsert({
                provider: 'minimax',
                text,
                lang: payload.lang,
                voiceId,
                model,
                storageKey,
                url: storedUrl,
                contentType: 'audio/mpeg'
            })

            return withLatency({
                audio: storedUrl,
                storageKey,
                audioAssetId: asset?.id || null,
                cached: true,
                traceId: '',
                extraInfo: null
            })
        }
    } catch (error) {
        storageService.logCosError('COS 音频缓存检查失败，将继续调用语音合成', error)
    }

    const { response, data: result } = await fetchJson(
        config.integrations.miniMaxApiUrl,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${config.integrations.miniMaxApiKey}`
            },
            body: JSON.stringify({
                model,
                text,
                stream: false,
                voice_setting: {
                    voice_id: voiceId
                },
                audio_setting: {
                    sample_rate: sampleRate,
                    format,
                    speed
                },
                output_format: 'url'
            })
        },
        '语音合成服务请求失败'
    )
    if (!response.ok || !result) {
        throw serviceUnavailable('语音合成服务请求失败')
    }

    if (result.base_resp && result.base_resp.status_code !== 0) {
        throw serviceUnavailable(result.base_resp.status_msg || '语音合成失败')
    }

    if (!result.data?.audio) {
        throw serviceUnavailable('语音合成结果为空')
    }

    const temporaryAudioUrl = String(result.data.audio).replace(/`/g, '')
    const audioBuffer = await fetchBuffer(temporaryAudioUrl, '语音合成音频下载失败')
    if (!audioBuffer.length) {
        throw serviceUnavailable('语音合成音频内容为空')
    }

    let storedAudio: { key: string; url: string }
    try {
        storedAudio = await storageService.uploadBuffer({
            key: storageKey,
            buffer: audioBuffer,
            contentType: 'audio/mpeg'
        })
    } catch (error) {
        storageService.logCosError('语音合成音频上传 COS 失败', error)
        throw serviceUnavailable('语音合成音频上传 COS 失败')
    }

    const asset = await AudioAsset.upsert({
        provider: 'minimax',
        text,
        lang: payload.lang,
        voiceId,
        model,
        storageKey: storedAudio.key,
        url: storedAudio.url,
        contentType: 'audio/mpeg',
        sizeBytes: audioBuffer.length,
        sourceTraceId: result.trace_id || ''
    })

    return withLatency({
        audio: storedAudio.url,
        storageKey: storedAudio.key,
        audioAssetId: asset?.id || null,
        cached: false,
        traceId: result.trace_id || '',
        extraInfo: result.extra_info || null
    })
}

module.exports = {
    recognizeImage,
    synthesizeSpeech
}
