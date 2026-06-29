const mysql = require('mysql2/promise')

// 数据库配置
const dbConfig = {
    host: '0.0.0.0',
    port: 3306,
    user: 'root',
    password: '123456',
    database: 'yylistern' // 您可以根据需要修改数据库名称
}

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
