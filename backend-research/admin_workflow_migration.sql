USE research_repository;

ALTER TABLE users
  MODIFY COLUMN role ENUM('admin', 'operator', 'user') NOT NULL DEFAULT 'user';

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_auth_session_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_auth_sessions_expiry (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_change_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  entity ENUM('researchers', 'publications', 'projects', 'ipr') NOT NULL,
  action ENUM('add', 'edit', 'delete') NOT NULL,
  target_id VARCHAR(128) NULL,
  payload JSON NULL,
  label VARCHAR(1000) NOT NULL,
  submitted_by BIGINT UNSIGNED NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  decided_by BIGINT UNSIGNED NULL,
  decision_note VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT fk_admin_request_submitter
    FOREIGN KEY (submitted_by) REFERENCES users(id),
  CONSTRAINT fk_admin_request_reviewer
    FOREIGN KEY (decided_by) REFERENCES users(id),
  INDEX idx_admin_request_queue (status, created_at),
  INDEX idx_admin_request_entity (entity, status, created_at)
) ENGINE=InnoDB;
