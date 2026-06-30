const mysql = require('mysql2/promise')
const { config } = require('./env')

// 数据库配置
const dbConfig = config.database

// 创建连接池
const pool = mysql.createPool(dbConfig)

// 测试数据库连接
async function testConnection() {
    try {
        const connection = await pool.getConnection()
        console.log('✅ 数据库连接成功')
        connection.release()
        return true
    } catch (error) {
        console.error('❌ 数据库连接失败:', error.message)
        return false
    }
}

// 执行查询的通用函数
async function query(sql, params = []) {
    try {
        const [rows] = await pool.execute(sql, params)
        return rows
    } catch (error) {
        console.error('数据库查询错误:', error)
        throw error
    }
}

module.exports = {
    pool,
    testConnection,
    query
}
