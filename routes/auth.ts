const express = require('express')
const authController = require('../controllers/authController')
const authRequired = require('../middlewares/authRequired')

const router = express.Router()

router.post('/register', authController.register)
router.post('/login', authController.login)
router.post('/refresh', authController.refresh)
router.post('/logout', authController.logout)
router.get('/me', authRequired, authController.me)

module.exports = router
