const { query } = require('../config/database')

function normalizeAsset(row: any) {
    if (!row) {
        return null
    }

    return {
        id: row.id,
        provider: row.provider,
        text: row.text,
        lang: row.lang,
        voiceId: row.voice_id || row.voiceId,
        model: row.model,
        storageKey: row.storage_key || row.storageKey,
        url: row.url,
        contentType: row.content_type || row.contentType,
        durationMs: row.duration_ms || row.durationMs || null,
        sizeBytes: row.size_bytes || row.sizeBytes || null,
        sourceTraceId: row.source_trace_id || row.sourceTraceId || '',
        createdAt: row.create_time || row.createdAt,
        updatedAt: row.update_time || row.updatedAt
    }
}

class AudioAsset {
    static async findByStorageKey(storageKey: string) {
        const rows = await query(
            `
                SELECT
                    id,
                    provider,
                    text,
                    lang,
                    voice_id,
                    model,
                    storage_key,
                    url,
                    content_type,
                    duration_ms,
                    size_bytes,
                    source_trace_id,
                    create_time,
                    update_time
                FROM audio_assets
                WHERE storage_key = ?
                LIMIT 1
            `,
            [storageKey]
        )

        return normalizeAsset(rows[0])
    }

    static async upsert(asset: any) {
        await query(
            `
                INSERT INTO audio_assets
                    (provider, text, lang, voice_id, model, storage_key, url, content_type, duration_ms, size_bytes, source_trace_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    url = VALUES(url),
                    content_type = VALUES(content_type),
                    duration_ms = VALUES(duration_ms),
                    size_bytes = VALUES(size_bytes),
                    source_trace_id = VALUES(source_trace_id),
                    update_time = CURRENT_TIMESTAMP
            `,
            [
                asset.provider || 'minimax',
                asset.text,
                asset.lang || '',
                asset.voiceId || '',
                asset.model || '',
                asset.storageKey,
                asset.url,
                asset.contentType || 'audio/mpeg',
                asset.durationMs || null,
                asset.sizeBytes || null,
                asset.sourceTraceId || ''
            ]
        )

        return this.findByStorageKey(asset.storageKey)
    }
}

module.exports = AudioAsset
