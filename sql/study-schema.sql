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

CREATE TABLE IF NOT EXISTS `study_dictation_records` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `textbook_name` varchar(255) DEFAULT '',
  `unit_name` varchar(255) DEFAULT '',
  `word_count` int NOT NULL DEFAULT 0,
  `correct_count` int NOT NULL DEFAULT 0,
  `wrong_count` int NOT NULL DEFAULT 0,
  `accuracy` decimal(5,2) NOT NULL DEFAULT 0.00,
  `started_at` datetime DEFAULT NULL,
  `finished_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_study_dictation_user_time` (`user_id`, `finished_at`),
  CONSTRAINT `fk_study_dictation_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `study_dictation_words` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `record_id` bigint unsigned NOT NULL,
  `word` varchar(100) NOT NULL,
  `meaning` varchar(255) DEFAULT '',
  `user_answer` varchar(100) DEFAULT '',
  `is_correct` tinyint NOT NULL DEFAULT 0,
  `audio_en` varchar(1024) DEFAULT '',
  `audio_zh` varchar(1024) DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_study_dictation_words_record` (`record_id`),
  CONSTRAINT `fk_study_dictation_words_record` FOREIGN KEY (`record_id`) REFERENCES `study_dictation_records` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `study_error_book_records` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `source_type` enum('dictation','exam','photo_correction') NOT NULL DEFAULT 'photo_correction',
  `source_record_id` bigint unsigned DEFAULT NULL,
  `textbook_name` varchar(255) DEFAULT '',
  `unit_name` varchar(255) DEFAULT '',
  `total_words` int NOT NULL DEFAULT 0,
  `correct_count` int NOT NULL DEFAULT 0,
  `error_count` int NOT NULL DEFAULT 0,
  `mastered` tinyint NOT NULL DEFAULT 0,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_study_error_book_user_time` (`user_id`, `create_time`),
  CONSTRAINT `fk_study_error_book_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `study_error_words` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `record_id` bigint unsigned NOT NULL,
  `word` varchar(100) NOT NULL,
  `meaning` varchar(255) DEFAULT '',
  `dictation_word` varchar(100) DEFAULT '',
  `recognized_word` varchar(100) DEFAULT '',
  `audio_en` varchar(1024) DEFAULT '',
  `audio_zh` varchar(1024) DEFAULT '',
  `mistake_count` int NOT NULL DEFAULT 1,
  `mastered` tinyint NOT NULL DEFAULT 0,
  `last_mistake_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_study_error_words_record` (`record_id`),
  KEY `idx_study_error_words_word` (`word`),
  CONSTRAINT `fk_study_error_words_record` FOREIGN KEY (`record_id`) REFERENCES `study_error_book_records` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `study_exam_records` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `name` varchar(100) NOT NULL,
  `textbook_name` varchar(255) DEFAULT '',
  `word_count` int NOT NULL DEFAULT 0,
  `correct_count` int NOT NULL DEFAULT 0,
  `wrong_count` int NOT NULL DEFAULT 0,
  `score` decimal(5,2) NOT NULL DEFAULT 0.00,
  `status` enum('created','submitted') NOT NULL DEFAULT 'created',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `submitted_at` datetime DEFAULT NULL,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_study_exam_user_name` (`user_id`, `name`),
  KEY `idx_study_exam_user_time` (`user_id`, `created_at`),
  CONSTRAINT `fk_study_exam_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `study_exam_words` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `exam_id` bigint unsigned NOT NULL,
  `word` varchar(100) NOT NULL,
  `meaning` varchar(255) DEFAULT '',
  `user_answer` varchar(100) DEFAULT '',
  `is_correct` tinyint DEFAULT NULL,
  `audio_en` varchar(1024) DEFAULT '',
  `audio_zh` varchar(1024) DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_study_exam_words_exam` (`exam_id`),
  CONSTRAINT `fk_study_exam_words_exam` FOREIGN KEY (`exam_id`) REFERENCES `study_exam_records` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `study_vocabulary_review_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `source_type` enum('material','textbook') NOT NULL,
  `source_id` varchar(191) NOT NULL,
  `word_key` varchar(191) NOT NULL,
  `word` varchar(100) NOT NULL,
  `answer_is_correct` tinyint NOT NULL,
  `previous_score` int unsigned NOT NULL DEFAULT 0,
  `previous_streak` int unsigned NOT NULL DEFAULT 0,
  `previous_interval_days` int unsigned NOT NULL DEFAULT 0,
  `next_score` int unsigned NOT NULL DEFAULT 0,
  `next_streak` int unsigned NOT NULL DEFAULT 0,
  `next_interval_days` int unsigned NOT NULL DEFAULT 0,
  `next_review_at` datetime NOT NULL,
  `review_reason` varchar(32) NOT NULL DEFAULT '',
  `algorithm_version` varchar(64) NOT NULL,
  `reviewed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_vocab_review_event_user_time` (`user_id`, `reviewed_at`),
  KEY `idx_vocab_review_event_word` (`user_id`, `source_type`, `source_id`, `word_key`),
  CONSTRAINT `fk_vocab_review_event_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
