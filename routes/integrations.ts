const express = require('express')
const integrationController = require('../controllers/integrationController')
const authRequired = require('../middlewares/authRequired')

const router = express.Router()

router.post('/ocr', authRequired, integrationController.recognizeImage)
router.post('/tts', authRequired, integrationController.synthesizeSpeech)

module.exports = router
