const express = require('express')
const studyController = require('../controllers/studyController')
const authRequired = require('../middlewares/authRequired')

const router = express.Router()

router.use(authRequired)

router.post('/vocabulary/sources', studyController.upsertVocabularySource)
router.get('/vocabulary/progress', studyController.getVocabularyProgress)
router.post('/vocabulary/words/progress', studyController.updateVocabularyWordsProgress)

router.post('/dictation-records', studyController.createDictationRecord)
router.get('/dictation-records', studyController.listDictationRecords)
router.delete('/dictation-records', studyController.clearDictationRecords)
router.get('/dictation-records/:id', studyController.getDictationRecord)
router.delete('/dictation-records/:id', studyController.deleteDictationRecord)

router.post('/error-book-records', studyController.createErrorBookRecord)
router.get('/error-book-records', studyController.listErrorBookRecords)
router.delete('/error-book-records', studyController.clearErrorBookRecords)
router.delete('/error-book-records/:id', studyController.deleteErrorBookRecord)

router.post('/exam-records', studyController.createExamRecord)
router.get('/exam-records', studyController.listExamRecords)
router.get('/exam-records/check-name', studyController.checkExamName)
router.get('/exam-records/:id', studyController.getExamRecord)
router.delete('/exam-records/:id', studyController.deleteExamRecord)

module.exports = router
