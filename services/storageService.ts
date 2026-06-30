const crypto = require('crypto')
const COS = require('cos-nodejs-sdk-v5')
const STS = require('qcloud-cos-sts')
const { config } = require('../config/env')
const { serviceUnavailable } = require('../utils/httpError')

let cosClient: any = null

function getBucketSettings(): any {
    const { cosRegion, cosBucket } = config.integrations
    if (!cosRegion || !cosBucket) {
        throw serviceUnavailable('COS 存储服务未配置')
    }

    return {
        region: cosRegion,
        bucket: cosBucket
    }
}

function getCosSettings(): any {
    const { cosStsUrl, cosSecretId, cosSecretKey, cosTmpSecretId, cosTmpSecretKey, cosSecurityToken, cosRegion, cosBucket } = config.integrations

    const bucketSettings = getBucketSettings()
    if (cosStsUrl) {
        return {
            ...bucketSettings,
            stsUrl: cosStsUrl,
            credentialType: 'sts'
        }
    }

    if (cosTmpSecretId || cosTmpSecretKey || cosSecurityToken) {
        if (!cosTmpSecretId || !cosTmpSecretKey || !cosSecurityToken) {
            throw serviceUnavailable('COS 临时密钥配置不完整')
        }

        return {
            secretId: cosTmpSecretId,
            secretKey: cosTmpSecretKey,
            securityToken: cosSecurityToken,
            ...bucketSettings,
            credentialType: 'temporary'
        }
    }

    if (!cosSecretId || !cosSecretKey) {
        throw serviceUnavailable('COS 存储服务未配置')
    }

    return {
        secretId: cosSecretId,
        secretKey: cosSecretKey,
        securityToken: '',
        ...bucketSettings,
        credentialType: 'permanent'
    }
}

function normalizeStsCredentials(data: any) {
    const payload = data?.data || data
    const credentials = payload?.credentials || payload?.Credentials || payload
    const tmpSecretId = credentials?.tmpSecretId || credentials?.TmpSecretId
    const tmpSecretKey = credentials?.tmpSecretKey || credentials?.TmpSecretKey
    const sessionToken = credentials?.sessionToken || credentials?.SessionToken || credentials?.securityToken || credentials?.SecurityToken || credentials?.Token
    const startTime = Number(payload?.startTime || payload?.StartTime || credentials?.startTime || credentials?.StartTime)
    const expiredTime = Number(payload?.expiredTime || payload?.ExpiredTime || credentials?.expiredTime || credentials?.ExpiredTime)

    if (!tmpSecretId || !tmpSecretKey || !sessionToken || !startTime || !expiredTime) {
        throw new Error('STS credentials invalid')
    }

    return {
        TmpSecretId: tmpSecretId,
        TmpSecretKey: tmpSecretKey,
        SecurityToken: sessionToken,
        StartTime: startTime,
        ExpiredTime: expiredTime,
        ScopeLimit: false
    }
}

function isTencentCloudStsUrl(stsUrl: string) {
    return new URL(stsUrl).hostname === 'sts.tencentcloudapi.com'
}

function normalizeScopeAction(action: string) {
    if (!action) {
        return ''
    }

    return action.startsWith('name/cos:') ? action : `name/cos:${action}`
}

function createDefaultScope(settings: any) {
    return [
        {
            action: 'name/cos:HeadObject',
            bucket: settings.bucket,
            region: settings.region,
            prefix: 'audio/tts/*'
        },
        {
            action: 'name/cos:PutObject',
            bucket: settings.bucket,
            region: settings.region,
            prefix: 'audio/tts/*'
        },
        {
            action: 'name/cos:PutObjectACL',
            bucket: settings.bucket,
            region: settings.region,
            prefix: 'audio/tts/*'
        }
    ]
}

function createPolicy(settings: any) {
    return STS.getPolicy(createDefaultScope(settings))
}

async function fetchLocalStsCredentials(settings: any, options: any) {
    const { cosSecretId, cosSecretKey, cosStsDurationSeconds } = config.integrations
    if (!cosSecretId || !cosSecretKey) {
        throw new Error('COS_SECRET_ID and COS_SECRET_KEY are required for qcloud-cos-sts')
    }

    const data = await STS.getCredential({
        secretId: cosSecretId,
        secretKey: cosSecretKey,
        policy: createPolicy(settings),
        durationSeconds: cosStsDurationSeconds,
        host: new URL(settings.stsUrl).host
    })

    return normalizeStsCredentials(data)
}

async function fetchProxyStsCredentials(settings: any, options: any) {
    const response = await fetch(settings.stsUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            bucket: settings.bucket,
            region: settings.region,
            action: options?.Action,
            method: options?.Method,
            pathname: options?.Pathname,
            scope: options?.Scope
        })
    })

    const data = await response.json().catch(() => null)
    if (!response.ok || !data) {
        throw new Error('COS STS credentials request failed')
    }

    return normalizeStsCredentials(data)
}

async function fetchStsCredentials(options: any) {
    const settings = getCosSettings()
    if (!settings.stsUrl) {
        throw new Error('COS STS URL is not configured')
    }

    if (isTencentCloudStsUrl(settings.stsUrl)) {
        return fetchLocalStsCredentials(settings, options)
    }

    return fetchProxyStsCredentials(settings, options)
}

function logCosError(message: string, error: any) {
    console.error(message, {
        message: error?.message,
        code: error?.code,
        statusCode: error?.statusCode || error?.status,
        requestId: error?.headers?.['x-cos-request-id'] || error?.RequestId
    })
}

function getClient() {
    if (!cosClient) {
        const settings = getCosSettings()
        if (settings.credentialType === 'sts') {
            cosClient = new COS({
                getAuthorization: async (options: any, callback: any) => {
                    try {
                        callback(await fetchStsCredentials(options))
                    } catch (error) {
                        logCosError('COS STS 临时密钥获取失败', error)
                        callback({})
                    }
                }
            })
        } else {
            cosClient = new COS({
                SecretId: settings.secretId,
                SecretKey: settings.secretKey,
                SecurityToken: settings.securityToken || undefined
            })
        }
    }

    return cosClient
}

function encodeObjectKey(key: string) {
    return key.split('/').map(encodeURIComponent).join('/')
}

function buildPublicUrl(key: string) {
    const settings = getBucketSettings()
    const baseUrl = config.integrations.cosBaseUrl || `https://${settings.bucket}.cos.${settings.region}.myqcloud.com`

    return `${baseUrl.replace(/\/+$/, '')}/${encodeObjectKey(key)}`
}

function createHash(input: string) {
    return crypto.createHash('sha256').update(input).digest('hex')
}

function createTtsAudioKey(payload: {
    text: string
    voiceId: string
    model: string
    lang?: string
    format?: string
    sampleRate?: number
    speed?: number
}) {
    const format = payload.format || 'mp3'
    const hash = createHash(
        JSON.stringify({
            text: payload.text,
            voiceId: payload.voiceId,
            model: payload.model,
            lang: payload.lang || '',
            format,
            sampleRate: payload.sampleRate || 32000,
            speed: payload.speed || 1.2
        })
    )

    return `audio/tts/${payload.voiceId}/${hash}.${format}`
}

function isNotFoundError(error: any) {
    const statusCode = Number(error?.statusCode || error?.status || error?.headers?.statusCode)
    return statusCode === 404 || error?.code === 'NoSuchKey' || error?.error?.Code === 'NoSuchKey'
}

async function objectExists(key: string) {
    const settings = getCosSettings()
    const client = getClient()
    return new Promise<boolean>((resolve, reject) => {
        client.headObject(
            {
                Bucket: settings.bucket,
                Region: settings.region,
                Key: key
            },
            (error: any) => {
                if (!error) {
                    resolve(true)
                    return
                }

                if (isNotFoundError(error)) {
                    resolve(false)
                    return
                }

                reject(error)
            }
        )
    })
}

async function uploadBuffer(options: { key: string; buffer: Buffer; contentType?: string; cacheControl?: string }) {
    const settings = getCosSettings()
    const client = getClient()

    await new Promise((resolve, reject) => {
        client.putObject(
            {
                Bucket: settings.bucket,
                Region: settings.region,
                Key: options.key,
                Body: options.buffer,
                ContentType: options.contentType || 'application/octet-stream',
                CacheControl: options.cacheControl || 'public, max-age=31536000, immutable',
                ACL: 'public-read'
            },
            (error: any, data: any) => {
                if (error) {
                    reject(error)
                    return
                }

                resolve(data)
            }
        )
    })

    return {
        key: options.key,
        url: buildPublicUrl(options.key)
    }
}

async function ensurePublicRead(key: string) {
    const settings = getCosSettings()
    const client = getClient()

    await new Promise((resolve, reject) => {
        client.putObjectAcl(
            {
                Bucket: settings.bucket,
                Region: settings.region,
                Key: key,
                ACL: 'public-read'
            },
            (error: any, data: any) => {
                if (error) {
                    reject(error)
                    return
                }

                resolve(data)
            }
        )
    })
}

module.exports = {
    buildPublicUrl,
    createTtsAudioKey,
    ensurePublicRead,
    logCosError,
    objectExists,
    uploadBuffer
}
