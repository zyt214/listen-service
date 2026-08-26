const express = require('express')
const ocrController = require('../controllers/ocrController')
const authRequired = require('../middlewares/authRequired')

const router = express.Router()

router.post('/', authRequired, ocrController.createOcrResult)
router.get('/', ocrController.listOcrResults)

// 固定路径必须放在 /:id 前面，避免被当成动态 id 匹配。
router.get('/stats', ocrController.getOcrStats)

router.get('/:id', ocrController.getOcrResult)
router.put('/:id', authRequired, ocrController.updateOcrResult)
router.delete('/:id', authRequired, ocrController.deleteOcrResult)

router.post('/:id/words', authRequired, ocrController.createOcrWord)
router.post('/:id/words/batch', authRequired, ocrController.createOcrWordsBatch)
router.get('/:id/words', ocrController.listOcrWords)
router.get('/:id/words/stats', ocrController.getOcrWordStats)
router.put('/:id/words/:wordId', authRequired, ocrController.updateOcrWord)
router.delete('/:id/words/:wordId', authRequired, ocrController.deleteOcrWord)

module.exports = router
