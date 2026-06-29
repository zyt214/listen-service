const express = require('express')
const { testConnection, query } = require('./config/database')
const authRoutes = require('./routes/auth')
const textbookRoutes = require('./routes/textbooks')
const ocrRoutes = require('./routes/ocr')
const app = express()
const port = 3000

// 中间件
app.use(express.json())
app.use((req, _res, next) => {
    const cookieHeader = req.headers.cookie || ''
    req.cookies = cookieHeader.split(';').reduce((cookies, item) => {
        const [rawKey, ...rawValue] = item.trim().split('=')
        if (!rawKey) {
            return cookies
        }

        cookies[rawKey] = decodeURIComponent(rawValue.join('=') || '')
        return cookies
    }, {})

    next()
})

// 根路由
app.get('/', (req, res) => {
    res.json({
        message: '欢迎使用 yylisten-service API',
        database: 'MySQL 连接服务已配置'
    })
})

// 测试数据库连接的路由
app.get('/api/db-test', async (req, res) => {
    try {
        const isConnected = await testConnection()
        if (isConnected) {
            res.json({
                success: true,
                message: '数据库连接正常'
            })
        } else {
            res.status(500).json({
                success: false,
                message: '数据库连接失败'
            })
        }
    } catch (error) {
        res.status(500).json({
            success: false,
            message: '数据库连接错误',
            error: error.message
        })
    }
})

// 示例：获取当前时间的数据库查询
app.get('/api/time', async (req, res) => {
    try {
        const result = await query('SELECT NOW() as current_time')
        res.json({
            success: true,
            current_time: result[0].current_time
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: '查询失败',
            error: error.message
        })
    }
})

// auth 相关路由
app.use('/api/auth', authRoutes)

// textbook 相关路由
app.use('/api/textbooks', textbookRoutes)

// OCR 相关路由
app.use('/api/ocr', ocrRoutes)

// 启动服务器
app.listen(port, async () => {
    console.log(`🚀 yylisten-service 服务启动在端口 ${port}`)

    // 启动时测试数据库连接
    console.log('🔌 正在测试数据库连接...')
    const isConnected = await testConnection()
    if (isConnected) {
        console.log('✅ 数据库连接成功')
    } else {
        console.log('❌ 数据库连接失败，请检查配置')
    }
})
