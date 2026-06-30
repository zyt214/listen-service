const express = require('express')
const { testConnection, query } = require('./config/database')
const authRoutes = require('./routes/auth')
const studyRoutes = require('./routes/study')
const textbookRoutes = require('./routes/textbooks')
const ocrRoutes = require('./routes/ocr')
const integrationRoutes = require('./routes/integrations')
const { config } = require('./config/env')
const app = express()
const port = config.port

// 中间件
app.use(express.json({ limit: '10mb' }))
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
        success: true,
        message: '欢迎使用 yylisten-service API',
        data: {
            service: 'yylisten-service',
            version: '1.0.0'
        }
    })
})

// 测试数据库连接的路由
app.get('/api/db-test', async (req, res) => {
    try {
        const isConnected = await testConnection()
        if (isConnected) {
            res.json({
                success: true,
                message: '数据库连接正常',
                data: {
                    database: config.database.database
                }
            })
        } else {
            res.status(500).json({
                success: false,
                message: '数据库连接失败',
                error: {
                    code: 500,
                    message: '数据库连接失败'
                }
            })
        }
    } catch (error) {
        res.status(500).json({
            success: false,
            message: '数据库连接错误',
            error: {
                code: 500,
                message: error.message
            }
        })
    }
})

// 示例：获取当前时间的数据库查询
app.get('/api/time', async (req, res) => {
    try {
        const result = await query('SELECT NOW() as current_time')
        res.json({
            success: true,
            data: {
                currentTime: result[0].current_time
            }
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: '查询失败',
            error: {
                code: 500,
                message: error.message
            }
        })
    }
})

// auth 相关路由
app.use('/api/auth', authRoutes)

// 学习记录相关路由
app.use('/api/study', studyRoutes)

// textbook 相关路由
app.use('/api/textbooks', textbookRoutes)

// OCR 相关路由
app.use('/api/ocr', ocrRoutes)

// 第三方能力代理路由
app.use('/api/integrations', integrationRoutes)

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: '接口不存在',
        error: {
            code: 404,
            message: `${req.method} ${req.originalUrl} 未定义`
        }
    })
})

app.use((error: Error & { statusCode?: number }, _req: any, res: any, _next: any) => {
    const statusCode = error.statusCode || 500
    res.status(statusCode).json({
        success: false,
        message: statusCode >= 500 ? '服务器内部错误' : error.message,
        error: {
            code: statusCode,
            message: error.message
        }
    })
})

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
