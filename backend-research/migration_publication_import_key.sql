-- Jalankan satu kali hanya jika tabel publications pada database lama
-- belum memiliki kolom import_key. Database baru sudah mendapatkannya
-- dari research_repository_updated (1).sql.
USE research_repository;

ALTER TABLE publications
 ADD COLUMN import_key VARCHAR(191) NULL,
 ADD UNIQUE INDEX uq_publications_import_key (import_key);
