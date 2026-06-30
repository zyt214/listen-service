const integrationService = require('../services/integrationService')
const { sendError, sendSuccess } = require('./controllerUtils')

async function recognizeImage(req: any, res: any) {
    try {
        const result = await integrationService.recognizeImage(req.body)
        sendSuccess(res, { data: result })
    } catch (error) {
        sendError(res, error, 'OCR 识别失败')
    }
}

async function synthesizeSpeech(req: any, res: any) {
    try {
        const result = await integrationService.synthesizeSpeech(req.body)
        sendSuccess(res, { data: result })
    } catch (error) {
        sendError(res, error, '语音合成失败')
    }
}

module.exports = {
    recognizeImage,
    synthesizeSpeech
}
