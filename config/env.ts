const fs = require('fs')
const path = require('path')

function loadEnvFile() {
    const envPath = path.resolve(process.cwd(), '.env')
    if (!fs.existsSync(envPath)) {
        return
    }

    const content = fs.readFileSync(envPath, 'utf8')
    content.split(/\r?\n/).forEach((line: string) => {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith('#')) {
            return
        }

        const separatorIndex = trimmed.indexOf('=')
        if (separatorIndex === -1) {
            return
        }

        const key = trimmed.slice(0, separatorIndex).trim()
        const rawValue = trimmed.slice(separatorIndex + 1).trim()
        const value = rawValue.replace(/^["']|["']$/g, '')

        if (key && process.env[key] === undefined) {
            process.env[key] = value
        }
    })
}

loadEnvFile()

function getEnv(key: string, fallback = '') {
    return process.env[key] || fallback
}

function getRequiredEnv(key: string) {
    const value = getEnv(key)
    if (!value) {
        throw new Error(`Missing required environment variable: ${key}`)
    }

    return value
}

function getNumberEnv(key: string, fallback: number) {
    const value = getEnv(key)
    if (!value) {
        return fallback
    }

    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : fallback
}

const config = {
    nodeEnv: getEnv('NODE_ENV', 'development'),
    port: getNumberEnv('PORT', 3000),
    database: {
        host: getEnv('DB_HOST', '127.0.0.1'),
        port: getNumberEnv('DB_PORT', 3306),
        user: getEnv('DB_USER', 'root'),
        password: getEnv('DB_PASSWORD', ''),
        database: getEnv('DB_NAME', 'yylistern')
    },
    auth: {
        accessTokenSecret: getEnv('ACCESS_TOKEN_SECRET', 'yylisten-dev-access-secret'),
        accessTokenExpiresIn: getNumberEnv('ACCESS_TOKEN_EXPIRES_IN_SECONDS', 15 * 60)
    },
    integrations: {
        ocrSpaceApiKey: getEnv('OCR_SPACE_API_KEY'),
        miniMaxApiKey: getEnv('MINIMAX_API_KEY'),
        miniMaxApiUrl: getEnv('MINIMAX_API_URL', 'https://api.minimaxi.com/v1/t2a_v2'),
        miniMaxVoiceId: getEnv('MINIMAX_VOICE_ID', 'xinyuyanjiang20250625'),
        cosStsUrl: getEnv('COS_STS_URL'),
        cosStsName: getEnv('COS_STS_NAME', 'yylisten-cos-uploader'),
        cosStsDurationSeconds: getNumberEnv('COS_STS_DURATION_SECONDS', 1800),
        cosSecretId: getEnv('COS_SECRET_ID'),
        cosSecretKey: getEnv('COS_SECRET_KEY'),
        cosTmpSecretId: getEnv('COS_TMP_SECRET_ID'),
        cosTmpSecretKey: getEnv('COS_TMP_SECRET_KEY'),
        cosSecurityToken: getEnv('COS_SECURITY_TOKEN'),
        cosRegion: getEnv('COS_REGION', 'ap-beijing'),
        cosBucket: getEnv('COS_BUCKET', 'yylisten-1258828108'),
        cosBaseUrl: getEnv('COS_BASE_URL', '')
    }
}

module.exports = {
    config,
    getEnv,
    getRequiredEnv,
    getNumberEnv
}
