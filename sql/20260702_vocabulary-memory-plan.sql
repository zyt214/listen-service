ALTER TABLE `study_vocabulary_sources`
  ADD COLUMN `mastered_words` int unsigned NOT NULL DEFAULT 0 AFTER `learned_words`;

ALTER TABLE `study_vocabulary_words`
  MODIFY COLUMN `status` enum('new','learning','learned','reviewing','mastered') NOT NULL DEFAULT 'new',
  ADD COLUMN `mastery_score` int unsigned NOT NULL DEFAULT 0 AFTER `status`,
  ADD COLUMN `streak_correct` int unsigned NOT NULL DEFAULT 0 AFTER `mastery_score`,
  ADD COLUMN `last_answered_at` datetime DEFAULT NULL AFTER `last_studied_at`,
  ADD COLUMN `next_review_at` datetime DEFAULT NULL AFTER `last_answered_at`,
  ADD COLUMN `review_interval_days` int unsigned NOT NULL DEFAULT 0 AFTER `next_review_at`,
  ADD COLUMN `difficult` tinyint NOT NULL DEFAULT 0 AFTER `review_interval_days`,
  ADD KEY `idx_vocab_word_user_source_review` (`user_id`, `source_type`, `source_id`, `next_review_at`);

UPDATE `study_vocabulary_words`
SET
  `status` = CASE
    WHEN `status` = 'learned' THEN 'reviewing'
    ELSE `status`
  END,
  `mastery_score` = CASE
    WHEN `status` = 'learned' THEN 60
    WHEN `correct_count` > 0 THEN LEAST(80, `correct_count` * 20)
    ELSE 0
  END,
  `review_interval_days` = CASE
    WHEN `correct_count` >= 3 THEN 7
    WHEN `correct_count` = 2 THEN 3
    WHEN `correct_count` = 1 THEN 1
    ELSE 0
  END,
  `difficult` = CASE
    WHEN `wrong_count` >= 2 THEN 1
    ELSE 0
  END;

ALTER TABLE `study_vocabulary_words`
  MODIFY COLUMN `status` enum('new','learning','reviewing','mastered') NOT NULL DEFAULT 'new';

UPDATE `study_vocabulary_sources` s
LEFT JOIN (
  SELECT
    `user_id`,
    `source_type`,
    `source_id`,
    COUNT(*) as total_words,
    SUM(CASE WHEN `status` IN ('reviewing', 'mastered') THEN 1 ELSE 0 END) as learned_words,
    SUM(CASE WHEN `status` = 'mastered' THEN 1 ELSE 0 END) as mastered_words
  FROM `study_vocabulary_words`
  GROUP BY `user_id`, `source_type`, `source_id`
) w ON w.`user_id` = s.`user_id`
  AND w.`source_type` = s.`source_type`
  AND w.`source_id` = s.`source_id`
SET
  s.`total_words` = COALESCE(w.total_words, 0),
  s.`learned_words` = COALESCE(w.learned_words, 0),
  s.`mastered_words` = COALESCE(w.mastered_words, 0);
