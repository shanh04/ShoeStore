-- Chạy file này nếu bạn đã import schema.sql TRƯỚC giai đoạn 6 (không cần nếu import lại schema mới)
USE shoestore;
CREATE TABLE IF NOT EXISTS rate_limits (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  key_hash CHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rl_key_time (key_hash, created_at)
) ENGINE=InnoDB;
