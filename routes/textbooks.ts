const express = require('express')
const textbookController = require('../controllers/textbookController')
const authRequired = require('../middlewares/authRequired')

const router = express.Router()

router.get('/', textbookController.listTextbooks)

// 固定路径必须放在 /:id 前面，避免被当成动态 id 匹配。
router.get('/group/publisher', textbookController.getTextbooksByPublisher)
router.put('/words/audio/batch', authRequired, textbookController.batchUpdateWordAudio)
router.put('/words/:id/audio', authRequired, textbookController.updateWordAudio)
router.post('/words/batch', textbookController.getWordsByIds)

router.get('/:id', textbookController.getTextbook)
router.get('/:id/words/search', textbookController.searchWords)
router.get('/:id/words', textbookController.listWords)
router.get('/:id/units', textbookController.listUnits)

module.exports = router
