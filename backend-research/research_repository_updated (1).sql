CREATE DATABASE IF NOT EXISTS research_repository
 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE research_repository;

-- 1. TABEL UTAMA: USERS
CREATE TABLE users (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(150) NOT NULL,
 email VARCHAR(191) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 role ENUM('admin','user') NOT NULL DEFAULT 'user',
 status ENUM('active','inactive') NOT NULL DEFAULT 'active',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. TABEL MASTER: FACULTIES (Fakultas)
CREATE TABLE faculties (
 id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 code VARCHAR(20) UNIQUE NOT NULL,       -- Contoh: FMIPA, FEB, FKIK
 full_name VARCHAR(150) NOT NULL         -- Contoh: Fakultas Matematika dan Ilmu Pengetahuan Alam
) ENGINE=InnoDB;

-- 3. TABEL: RESEARCHERS (Peneliti)
CREATE TABLE researchers (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NULL UNIQUE,
 full_name VARCHAR(150) NOT NULL,
 nidn VARCHAR(20) UNIQUE NULL,
 sinta_id VARCHAR(50) NULL,
 orcid VARCHAR(30) NULL,
 scopus_id VARCHAR(30) NULL,
 scholar_id VARCHAR(60) NULL,
 h_index SMALLINT UNSIGNED DEFAULT 0,
 scopus_h_index SMALLINT UNSIGNED NULL,
 google_scholar_h_index SMALLINT UNSIGNED NULL,
 sinta_score_3yr INT UNSIGNED NULL,
 sinta_score INT UNSIGNED NULL,
 affiliation_score_3yr INT UNSIGNED NULL,
 affiliation_score INT UNSIGNED NULL,
 academic_rank ENUM('asisten_ahli', 'lektor', 'lektor_kepala', 'guru_besar') DEFAULT 'asisten_ahli',
 institution VARCHAR(200) NULL,
 faculty_id TINYINT UNSIGNED NULL,
 department VARCHAR(150) NULL,
 expertise VARCHAR(255) NULL,
 email VARCHAR(191) NULL,
 biography TEXT NULL,
 photo_path VARCHAR(255) NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_researcher_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
 CONSTRAINT fk_res_faculty FOREIGN KEY (faculty_id) REFERENCES faculties(id) ON DELETE SET NULL,
 UNIQUE KEY uq_researchers_sinta_id (sinta_id)
) ENGINE=InnoDB;

-- 4. TABEL MASTER: CATEGORIES
CREATE TABLE categories (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL UNIQUE,
 slug VARCHAR(120) NOT NULL UNIQUE,
 description TEXT NULL
) ENGINE=InnoDB;

-- 5. TABEL MASTER: STUDY CENTERS (Pusat Studi)
CREATE TABLE study_centers (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(200) NOT NULL,
 description TEXT NULL,
 institution VARCHAR(200) NULL,
 faculty_id TINYINT UNSIGNED NULL,
 address TEXT NULL,
 email VARCHAR(191) NULL,
 website VARCHAR(255) NULL,
 head_researcher_id BIGINT UNSIGNED NULL,
 featured TINYINT(1) DEFAULT 0,
 status ENUM('active','inactive') NOT NULL DEFAULT 'active',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_sc_faculty FOREIGN KEY (faculty_id) REFERENCES faculties(id) ON DELETE SET NULL,
 CONSTRAINT fk_sc_head FOREIGN KEY (head_researcher_id) REFERENCES researchers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 6. TABEL MASTER: SDGS (Untuk Relasi & Mapping Logo)
CREATE TABLE sdgs (
 id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 sdg_number TINYINT UNSIGNED UNIQUE NOT NULL, -- 1 sampai 17
 title VARCHAR(150) NOT NULL,                 -- Contoh: "Quality Education"
 logo_slug VARCHAR(50) NOT NULL               -- Untuk fungsi penampil logo/ikon SDG di frontend
) ENGINE=InnoDB;

ALTER TABLE study_centers
 ADD COLUMN sdg_id TINYINT UNSIGNED NULL UNIQUE AFTER name,
 ADD CONSTRAINT fk_sc_sdg FOREIGN KEY (sdg_id) REFERENCES sdgs(id) ON DELETE SET NULL;

-- 7. TABEL MASTER: TOPICS
CREATE TABLE topics (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(150) UNIQUE NOT NULL
) ENGINE=InnoDB;

-- 8. TABEL: PUBLICATIONS
CREATE TABLE publications (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 title VARCHAR(300) NOT NULL,
 citation_count INT UNSIGNED DEFAULT 0,
 abstract TEXT NULL,
 publication_type ENUM('journal','conference','book','report','thesis','other') NOT NULL DEFAULT 'other',
 publication_date DATE NULL,
 journal_or_publisher VARCHAR(255) NULL,
 volume VARCHAR(50) NULL,
 issue VARCHAR(50) NULL,
 page_range VARCHAR(30) NULL,
 doi VARCHAR(150) UNIQUE NULL,
 isbn VARCHAR(30) NULL,
 source_identifier VARCHAR(150) NULL,
 import_key VARCHAR(191) NULL UNIQUE,
 authors_text TEXT NULL,
 external_url VARCHAR(500) NULL,
 file_path VARCHAR(255) NULL,
 image_path VARCHAR(255) NULL,
 category_id BIGINT UNSIGNED NULL,
 study_center_id BIGINT UNSIGNED NULL,
 faculty_id TINYINT UNSIGNED NULL,
 review_status ENUM('pending','verified','rejected') DEFAULT 'pending',
 source ENUM('manual','scopus','wos','sinta','scholar','national_node') DEFAULT 'manual',
 quartile ENUM('Q1','Q2','Q3','Q4') NULL,
 sinta_level TINYINT UNSIGNED NULL,
 impact_factor DECIMAL(4,2) NULL,
 status ENUM('draft','published') NOT NULL DEFAULT 'published',
 created_by BIGINT UNSIGNED NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_pub_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
 CONSTRAINT fk_pub_center FOREIGN KEY (study_center_id) REFERENCES study_centers(id) ON DELETE SET NULL,
 CONSTRAINT fk_pub_faculty FOREIGN KEY (faculty_id) REFERENCES faculties(id) ON DELETE SET NULL,
 CONSTRAINT fk_pub_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
 INDEX idx_pub_date (publication_date),
 INDEX idx_pub_source_identifier (source_identifier),
 INDEX idx_pub_status_category (status, category_id),
 FULLTEXT INDEX ft_publication_text (title, abstract)
) ENGINE=InnoDB;

-- 9. TABEL: PROJECTS
CREATE TABLE projects (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 project_code VARCHAR(50) UNIQUE NOT NULL,
 title VARCHAR(300) NOT NULL,
 description TEXT NULL,
 grant_type ENUM('research_grant','international_consortium','national_grant') DEFAULT 'research_grant',
 grant_status ENUM('funded','conference','strategic') DEFAULT 'funded',
 budget_idr DECIMAL(17,2) DEFAULT 0.00,
 budget_usd DECIMAL(14,2) DEFAULT 0.00,
 fiscal_year SMALLINT UNSIGNED NULL,
 start_date DATE NULL,
 end_date DATE NULL,
 implementing_institution VARCHAR(200) DEFAULT 'Universitas Bengkulu',
 category_id BIGINT UNSIGNED NULL,
 study_center_id BIGINT UNSIGNED NULL,
 faculty_id TINYINT UNSIGNED NULL,
 lead_researcher_id BIGINT UNSIGNED NULL,
 project_status ENUM('planned','ongoing','completed','cancelled','pending_review') NOT NULL DEFAULT 'planned',
 visibility ENUM('draft','published') NOT NULL DEFAULT 'published',
 funding_source VARCHAR(200) NULL,
 external_url VARCHAR(500) NULL,
 image_path VARCHAR(255) NULL,
 created_by BIGINT UNSIGNED NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_project_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
 CONSTRAINT fk_project_center FOREIGN KEY (study_center_id) REFERENCES study_centers(id) ON DELETE SET NULL,
 CONSTRAINT fk_project_faculty FOREIGN KEY (faculty_id) REFERENCES faculties(id) ON DELETE SET NULL,
 CONSTRAINT fk_project_lead FOREIGN KEY (lead_researcher_id) REFERENCES researchers(id) ON DELETE SET NULL,
 CONSTRAINT fk_project_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
 CONSTRAINT chk_project_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
 INDEX idx_project_dates (start_date, end_date),
 INDEX idx_project_visibility_category (visibility, category_id),
 INDEX idx_project_lead (lead_researcher_id),
 FULLTEXT INDEX ft_project_text (title, description)
) ENGINE=InnoDB;

-- 10. DATASET PENELITIAN HISTORIS DARI EXCEL
-- Dipisahkan dari projects karena data sumber berupa catatan penelitian
-- historis, bukan selalu proyek terkurasi dengan kode proyek.
CREATE TABLE research_records (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 title VARCHAR(1000) NOT NULL,
 research_year SMALLINT UNSIGNED NULL,
 lead_researcher_name VARCHAR(200) NULL,
 member_researchers_text TEXT NULL,
 scheme_name VARCHAR(255) NULL,
 scheme_code VARCHAR(100) NULL,
 funding_source VARCHAR(255) NULL,
 funding_amount DECIMAL(17,2) NULL,
 keywords TEXT NULL,
 sdg_numbers VARCHAR(100) NULL,
 source_page INT UNSIGNED NULL,
 source_row_order INT UNSIGNED NULL,
 quality_note TEXT NULL,
 duplicate_reference VARCHAR(255) NULL,
 source_file VARCHAR(255) NULL,
 source_row_number INT UNSIGNED NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_research_record_year (research_year),
 INDEX idx_research_record_scheme (scheme_code),
 INDEX idx_research_record_source_row (source_file, source_row_number),
 FULLTEXT INDEX ft_research_record_text (title, lead_researcher_name, member_researchers_text)
) ENGINE=InnoDB;

-- 11. DATASET KEGIATAN PENGABDIAN KEPADA MASYARAKAT
CREATE TABLE community_services (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 source_record_id VARCHAR(100) NULL,
 title VARCHAR(1000) NOT NULL,
 activity_year SMALLINT UNSIGNED NULL,
 leader_name VARCHAR(200) NULL,
 member_names TEXT NULL,
 all_personnel_text TEXT NULL,
 personnel_profiles_json LONGTEXT NULL,
 scheme VARCHAR(255) NULL,
 activity_type VARCHAR(150) NULL,
 funding_source VARCHAR(255) NULL,
 budget_amount DECIMAL(17,2) NULL,
 budget_text VARCHAR(255) NULL,
 affiliation VARCHAR(255) NULL,
 activity_status VARCHAR(100) NULL,
 location TEXT NULL,
 partners TEXT NULL,
 beneficiaries TEXT NULL,
 field_name VARCHAR(150) NULL,
 method TEXT NULL,
 outputs TEXT NULL,
 start_date DATE NULL,
 end_date DATE NULL,
 contract_number VARCHAR(150) NULL,
 summary MEDIUMTEXT NULL,
 keywords TEXT NULL,
 sdg_numbers VARCHAR(100) NULL,
 detail_url VARCHAR(1000) NULL,
 source_url VARCHAR(1000) NULL,
 source_page INT UNSIGNED NULL,
 source_row_order INT UNSIGNED NULL,
 metadata_json LONGTEXT NULL,
 links_json LONGTEXT NULL,
 raw_text MEDIUMTEXT NULL,
 content_hash CHAR(64) NULL,
 detail_status VARCHAR(100) NULL,
 detail_text MEDIUMTEXT NULL,
 detail_metadata_json LONGTEXT NULL,
 detail_links_json LONGTEXT NULL,
 duplicate_reference VARCHAR(100) NULL,
 collected_at DATETIME NULL,
 source_file VARCHAR(255) NULL,
 source_row_number INT UNSIGNED NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_community_service_year (activity_year),
 INDEX idx_community_service_source_id (source_record_id),
 INDEX idx_community_service_source_row (source_file, source_row_number),
 FULLTEXT INDEX ft_community_service_text (title, summary, keywords)
) ENGINE=InnoDB;

-- 12. DATASET HAK KEKAYAAN INTELEKTUAL (IPR)
CREATE TABLE intellectual_properties (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 title VARCHAR(1000) NOT NULL,
 inventor_names TEXT NULL,
 holder_description TEXT NULL,
 registration_year SMALLINT UNSIGNED NULL,
 application_number VARCHAR(100) NULL,
 ipr_type VARCHAR(150) NULL,
 source_page INT UNSIGNED NULL,
 source_url VARCHAR(1000) NULL,
 source_file VARCHAR(255) NULL,
 source_row_number INT UNSIGNED NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 INDEX idx_ipr_application_number (application_number),
 INDEX idx_ipr_year_type (registration_year, ipr_type),
 INDEX idx_ipr_source_row (source_file, source_row_number),
 FULLTEXT INDEX ft_ipr_text (title, inventor_names, holder_description)
) ENGINE=InnoDB;

-- =========================================================================
-- TABEL PIVOT / RELASI (MANY-TO-MANY)
-- =========================================================================

-- Relasi Publikasi ke Peneliti
CREATE TABLE publication_researchers (
 publication_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 author_order SMALLINT UNSIGNED NULL,
 PRIMARY KEY (publication_id, researcher_id),
 CONSTRAINT fk_pr_pub FOREIGN KEY (publication_id) REFERENCES publications(id) ON DELETE CASCADE,
 CONSTRAINT fk_pr_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Relasi Proyek ke Peneliti
CREATE TABLE project_researchers (
 project_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 project_role ENUM('lead_pi','co_investigator','member') NOT NULL DEFAULT 'member',
 PRIMARY KEY (project_id, researcher_id),
 CONSTRAINT fk_pjr_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
 CONSTRAINT fk_pjr_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Relasi catatan penelitian ke peneliti yang sudah berhasil dicocokkan
CREATE TABLE research_record_researchers (
 research_record_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 contributor_role ENUM('lead','member') NOT NULL DEFAULT 'member',
 author_order SMALLINT UNSIGNED NULL,
 PRIMARY KEY (research_record_id, researcher_id),
 CONSTRAINT fk_rrr_record FOREIGN KEY (research_record_id) REFERENCES research_records(id) ON DELETE CASCADE,
 CONSTRAINT fk_rrr_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Relasi kegiatan pengabdian ke peneliti yang sudah berhasil dicocokkan
CREATE TABLE community_service_researchers (
 community_service_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 service_role ENUM('leader','member','personnel') NOT NULL DEFAULT 'member',
 person_order SMALLINT UNSIGNED NULL,
 PRIMARY KEY (community_service_id, researcher_id),
 CONSTRAINT fk_csr_service FOREIGN KEY (community_service_id) REFERENCES community_services(id) ON DELETE CASCADE,
 CONSTRAINT fk_csr_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Relasi inventor IPR ke peneliti yang sudah berhasil dicocokkan
CREATE TABLE intellectual_property_inventors (
 intellectual_property_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 inventor_order SMALLINT UNSIGNED NULL,
 PRIMARY KEY (intellectual_property_id, researcher_id),
 CONSTRAINT fk_ipi_ipr FOREIGN KEY (intellectual_property_id) REFERENCES intellectual_properties(id) ON DELETE CASCADE,
 CONSTRAINT fk_ipi_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Relasi Publikasi ke SDGs (Many-to-Many)
CREATE TABLE publication_sdgs (
 publication_id BIGINT UNSIGNED NOT NULL,
 sdg_id TINYINT UNSIGNED NOT NULL,
 PRIMARY KEY (publication_id, sdg_id),
 CONSTRAINT fk_pub_sdgs_pub FOREIGN KEY (publication_id) REFERENCES publications(id) ON DELETE CASCADE,
 CONSTRAINT fk_pub_sdgs_sdg FOREIGN KEY (sdg_id) REFERENCES sdgs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Relasi Proyek ke SDGs (Many-to-Many)
CREATE TABLE project_sdgs (
 project_id BIGINT UNSIGNED NOT NULL,
 sdg_id TINYINT UNSIGNED NOT NULL,
 PRIMARY KEY (project_id, sdg_id),
 CONSTRAINT fk_proj_sdgs_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
 CONSTRAINT fk_proj_sdgs_sdg FOREIGN KEY (sdg_id) REFERENCES sdgs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Relasi Publikasi ke Topics
CREATE TABLE publication_topics (
 publication_id BIGINT UNSIGNED NOT NULL,
 topic_id INT UNSIGNED NOT NULL,
 PRIMARY KEY (publication_id, topic_id),
 CONSTRAINT fk_pub_top_pub FOREIGN KEY (publication_id) REFERENCES publications(id) ON DELETE CASCADE,
 CONSTRAINT fk_pub_top_top FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Relasi Proyek ke Topics
CREATE TABLE project_topics (
 project_id BIGINT UNSIGNED NOT NULL,
 topic_id INT UNSIGNED NOT NULL,
 PRIMARY KEY (project_id, topic_id),
 CONSTRAINT fk_proj_top_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
 CONSTRAINT fk_proj_top_top FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Anggota Pusat Studi
CREATE TABLE study_center_members (
 study_center_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 role VARCHAR(100) NULL,
 PRIMARY KEY (study_center_id, researcher_id),
 CONSTRAINT fk_scm_center FOREIGN KEY (study_center_id) REFERENCES study_centers(id) ON DELETE CASCADE,
 CONSTRAINT fk_scm_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. TABEL: SEARCH LOGS (Analitik Pencarian)
CREATE TABLE search_logs (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NULL,
 keyword VARCHAR(255) NOT NULL,
 category_id BIGINT UNSIGNED NULL,
 date_from DATE NULL,
 date_to DATE NULL,
 searched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_search_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
 CONSTRAINT fk_search_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
 INDEX idx_search_keyword (keyword),
 INDEX idx_search_time (searched_at)
) ENGINE=InnoDB;

-- =========================================================================
-- SEED DATA: KATEGORI & 17 SDGS (UNTUK MAPPING LOGO)
-- =========================================================================

INSERT INTO categories (name, slug, description) VALUES
('Artificial Intelligence', 'artificial-intelligence', 'Riset kecerdasan buatan dan machine learning'),
('Cyber Security', 'cyber-security', 'Riset keamanan informasi'),
('High Performance Computing', 'high-performance-computing', 'Riset komputasi kinerja tinggi'),
('Data Science', 'data-science', 'Riset analisis data');

INSERT INTO sdgs (sdg_number, title, logo_slug) VALUES
(1, 'No Poverty', 'sdg-1'),
(2, 'Zero Hunger', 'sdg-2'),
(3, 'Good Health and Well-being', 'sdg-3'),
(4, 'Quality Education', 'sdg-4'),
(5, 'Gender Equality', 'sdg-5'),
(6, 'Clean Water and Sanitation', 'sdg-6'),
(7, 'Affordable and Clean Energy', 'sdg-7'),
(8, 'Decent Work and Economic Growth', 'sdg-8'),
(9, 'Industry, Innovation and Infrastructure', 'sdg-9'),
(10, 'Reduced Inequality', 'sdg-10'),
(11, 'Sustainable Cities and Communities', 'sdg-11'),
(12, 'Responsible Consumption and Production', 'sdg-12'),
(13, 'Climate Action', 'sdg-13'),
(14, 'Life Below Water', 'sdg-14'),
(15, 'Life on Land', 'sdg-15'),
(16, 'Peace, Justice and Strong Institutions', 'sdg-16'),
(17, 'Partnerships for the Goals', 'sdg-17');

-- =========================================================================
-- HELPER FUNCTION: SINTA YEAR TO DATE
-- =========================================================================
DELIMITER $$
CREATE FUNCTION sinta_year_to_date(p_year VARCHAR(50))
RETURNS DATE
DETERMINISTIC
NO SQL
BEGIN
 DECLARE v_year VARCHAR(50);
 SET v_year = NULLIF(TRIM(p_year), '');

 IF v_year IS NULL THEN
 RETURN NULL;
 END IF;

 IF v_year NOT REGEXP '^[0-9]{4}$'
 OR CAST(v_year AS UNSIGNED) < 1000
 OR CAST(v_year AS UNSIGNED) > 9999 THEN
 SIGNAL SQLSTATE '45000'
 SET MESSAGE_TEXT = 'Tahun SINTA harus 4 digit (1000-9999)';
 END IF;

 RETURN STR_TO_DATE(CONCAT(v_year, '-01-01'), '%Y-%m-%d');
END$$
DELIMITER ;