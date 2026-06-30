const studyService = require('../services/studyService')
const { sendError, sendSuccess } = require('./controllerUtils')

function getUserId(req: any) {
    return req.auth?.userId
}

async function upsertVocabularySource(req: any, res: any) {
    try {
        const result = await studyService.upsertVocabularySource(getUserId(req), req.body)
        sendSuccess(res, {
            message: '背单词词库同步成功',
            data: result
        }, 201)
    } catch (error) {
        sendError(res, error, '同步背单词词库失败')
    }
}

async function getVocabularyProgress(req: any, res: any) {
    try {
        const result = await studyService.getVocabularyProgress(getUserId(req), req.query)
        sendSuccess(res, {
            data: result
        })
    } catch (error) {
        sendError(res, error, '获取背单词进度失败')
    }
}

async function updateVocabularyWordsProgress(req: any, res: any) {
    try {
        const result = await studyService.updateVocabularyWordsProgress(getUserId(req), req.body)
        sendSuccess(res, {
            message: '背单词进度更新成功',
            data: result
        })
    } catch (error) {
        sendError(res, error, '更新背单词进度失败')
    }
}

async function createDictationRecord(req: any, res: any) {
    try {
        const record = await studyService.createDictationRecord(getUserId(req), req.body)
        sendSuccess(res, {
            message: '听写记录保存成功',
            data: record
        }, 201)
    } catch (error) {
        sendError(res, error, '保存听写记录失败')
    }
}

async function listDictationRecords(req: any, res: any) {
    try {
        const result = await studyService.listDictationRecords(getUserId(req), req.query)
        sendSuccess(res, {
            data: result.records,
            meta: { pagination: result.pagination }
        })
    } catch (error) {
        sendError(res, error, '获取听写记录失败')
    }
}

async function getDictationRecord(req: any, res: any) {
    try {
        const record = await studyService.getDictationRecord(getUserId(req), req.params.id)
        sendSuccess(res, {
            data: record
        })
    } catch (error) {
        sendError(res, error, '获取听写记录详情失败')
    }
}

async function deleteDictationRecord(req: any, res: any) {
    try {
        await studyService.deleteDictationRecord(getUserId(req), req.params.id)
        sendSuccess(res, {
            message: '听写记录删除成功'
        })
    } catch (error) {
        sendError(res, error, '删除听写记录失败')
    }
}

async function clearDictationRecords(req: any, res: any) {
    try {
        await studyService.clearDictationRecords(getUserId(req))
        sendSuccess(res, {
            message: '听写记录已清空'
        })
    } catch (error) {
        sendError(res, error, '清空听写记录失败')
    }
}

async function createErrorBookRecord(req: any, res: any) {
    try {
        const record = await studyService.createErrorBookRecord(getUserId(req), req.body)
        sendSuccess(res, {
            message: '错题记录保存成功',
            data: record
        }, 201)
    } catch (error) {
        sendError(res, error, '保存错题记录失败')
    }
}

async function listErrorBookRecords(req: any, res: any) {
    try {
        const records = await studyService.listErrorBookRecords(getUserId(req))
        sendSuccess(res, {
            data: records,
            meta: { count: records.length }
        })
    } catch (error) {
        sendError(res, error, '获取错题记录失败')
    }
}

async function deleteErrorBookRecord(req: any, res: any) {
    try {
        await studyService.deleteErrorBookRecord(getUserId(req), req.params.id)
        sendSuccess(res, {
            message: '错题记录删除成功'
        })
    } catch (error) {
        sendError(res, error, '删除错题记录失败')
    }
}

async function clearErrorBookRecords(req: any, res: any) {
    try {
        await studyService.clearErrorBookRecords(getUserId(req))
        sendSuccess(res, {
            message: '错题记录已清空'
        })
    } catch (error) {
        sendError(res, error, '清空错题记录失败')
    }
}

async function createExamRecord(req: any, res: any) {
    try {
        const record = await studyService.createExamRecord(getUserId(req), req.body)
        sendSuccess(res, {
            message: '考试记录保存成功',
            data: record
        }, 201)
    } catch (error) {
        sendError(res, error, '保存考试记录失败')
    }
}

async function listExamRecords(req: any, res: any) {
    try {
        const result = await studyService.listExamRecords(getUserId(req), req.query)
        sendSuccess(res, {
            data: result.records,
            meta: { pagination: result.pagination }
        })
    } catch (error) {
        sendError(res, error, '获取考试记录失败')
    }
}

async function getExamRecord(req: any, res: any) {
    try {
        const record = await studyService.getExamRecord(getUserId(req), req.params.id)
        sendSuccess(res, {
            data: record
        })
    } catch (error) {
        sendError(res, error, '获取考试记录详情失败')
    }
}

async function deleteExamRecord(req: any, res: any) {
    try {
        await studyService.deleteExamRecord(getUserId(req), req.params.id)
        sendSuccess(res, {
            message: '考试记录删除成功'
        })
    } catch (error) {
        sendError(res, error, '删除考试记录失败')
    }
}

async function checkExamName(req: any, res: any) {
    try {
        const result = await studyService.checkExamName(getUserId(req), req.query)
        sendSuccess(res, {
            data: result
        })
    } catch (error) {
        sendError(res, error, '检查考试名称失败')
    }
}

module.exports = {
    upsertVocabularySource,
    getVocabularyProgress,
    updateVocabularyWordsProgress,
    createDictationRecord,
    listDictationRecords,
    getDictationRecord,
    deleteDictationRecord,
    clearDictationRecords,
    createErrorBookRecord,
    listErrorBookRecords,
    deleteErrorBookRecord,
    clearErrorBookRecords,
    createExamRecord,
    listExamRecords,
    getExamRecord,
    deleteExamRecord,
    checkExamName
}
