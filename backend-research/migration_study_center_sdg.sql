-- Jalankan satu kali pada database research_repository yang sudah ada.
-- Database baru sudah mendapat kolom ini dari research_repository_updated (1).sql.
USE research_repository;

ALTER TABLE study_centers
 ADD COLUMN sdg_id TINYINT UNSIGNED NULL UNIQUE AFTER name,
 ADD CONSTRAINT fk_sc_sdg FOREIGN KEY (sdg_id) REFERENCES sdgs(id) ON DELETE SET NULL;
