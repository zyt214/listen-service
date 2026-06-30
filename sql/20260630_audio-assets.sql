CREATE TABLE IF NOT EXISTS `audio_assets` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `provider` varchar(50) NOT NULL DEFAULT 'minimax',
  `text` varchar(500) NOT NULL,
  `lang` varchar(20) DEFAULT '',
  `voice_id` varchar(100) DEFAULT '',
  `model` varchar(100) DEFAULT '',
  `storage_key` varchar(500) NOT NULL,
  `url` varchar(1024) NOT NULL,
  `content_type` varchar(50) DEFAULT 'audio/mpeg',
  `duration_ms` int DEFAULT NULL,
  `size_bytes` int DEFAULT NULL,
  `source_trace_id` varchar(100) DEFAULT '',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_audio_asset_storage_key` (`storage_key`),
  KEY `idx_audio_asset_text` (`text`),
  KEY `idx_audio_asset_provider_time` (`provider`, `create_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `study_dictation_words`
  MODIFY `audio_en` varchar(1024) DEFAULT '',
  MODIFY `audio_zh` varchar(1024) DEFAULT '';

ALTER TABLE `study_error_words`
  MODIFY `audio_en` varchar(1024) DEFAULT '',
  MODIFY `audio_zh` varchar(1024) DEFAULT '';

ALTER TABLE `study_exam_words`
  MODIFY `audio_en` varchar(1024) DEFAULT '',
  MODIFY `audio_zh` varchar(1024) DEFAULT '';

ALTER TABLE `word`
  MODIFY `audio_en` varchar(1024) DEFAULT '',
  MODIFY `audio_zh` varchar(1024) DEFAULT '';
