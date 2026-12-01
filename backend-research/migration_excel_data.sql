-- Migration tambahan untuk database research_repository yang sudah dibuat
-- dari skema sebelumnya. Jalankan satu kali saja di MySQL Workbench.
-- Untuk database baru, jalankan research_repository_updated (1).sql saja.
USE research_repository;

ALTER TABLE researchers
 ADD COLUMN scopus_h_index SMALLINT UNSIGNED NULL AFTER h_index,
 ADD COLUMN google_scholar_h_index SMALLINT UNSIGNED NULL AFTER scopus_h_index,
 ADD COLUMN sinta_score_3yr INT UNSIGNED NULL AFTER google_scholar_h_index,
 ADD COLUMN sinta_score INT UNSIGNED NULL AFTER sinta_score_3yr,
 ADD COLUMN affiliation_score_3yr INT UNSIGNED NULL AFTER sinta_score,
 ADD COLUMN affiliation_score INT UNSIGNED NULL AFTER affiliation_score_3yr;

ALTER TABLE publications
 ADD COLUMN isbn VARCHAR(30) NULL AFTER doi,
 ADD COLUMN source_identifier VARCHAR(150) NULL AFTER isbn,
 ADD COLUMN import_key VARCHAR(191) NULL AFTER source_identifier,
 ADD COLUMN authors_text TEXT NULL AFTER import_key,
 ADD UNIQUE INDEX uq_publications_import_key (import_key),
 ADD INDEX idx_pub_source_identifier (source_identifier);

CREATE TABLE IF NOT EXISTS research_records (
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

CREATE TABLE IF NOT EXISTS community_services (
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

CREATE TABLE IF NOT EXISTS intellectual_properties (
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

CREATE TABLE IF NOT EXISTS research_record_researchers (
 research_record_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 contributor_role ENUM('lead','member') NOT NULL DEFAULT 'member',
 author_order SMALLINT UNSIGNED NULL,
 PRIMARY KEY (research_record_id, researcher_id),
 CONSTRAINT fk_rrr_record FOREIGN KEY (research_record_id) REFERENCES research_records(id) ON DELETE CASCADE,
 CONSTRAINT fk_rrr_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS community_service_researchers (
 community_service_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 service_role ENUM('leader','member','personnel') NOT NULL DEFAULT 'member',
 person_order SMALLINT UNSIGNED NULL,
 PRIMARY KEY (community_service_id, researcher_id),
 CONSTRAINT fk_csr_service FOREIGN KEY (community_service_id) REFERENCES community_services(id) ON DELETE CASCADE,
 CONSTRAINT fk_csr_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS intellectual_property_inventors (
 intellectual_property_id BIGINT UNSIGNED NOT NULL,
 researcher_id BIGINT UNSIGNED NOT NULL,
 inventor_order SMALLINT UNSIGNED NULL,
 PRIMARY KEY (intellectual_property_id, researcher_id),
 CONSTRAINT fk_ipi_ipr FOREIGN KEY (intellectual_property_id) REFERENCES intellectual_properties(id) ON DELETE CASCADE,
 CONSTRAINT fk_ipi_researcher FOREIGN KEY (researcher_id) REFERENCES researchers(id) ON DELETE CASCADE
) ENGINE=InnoDB;
