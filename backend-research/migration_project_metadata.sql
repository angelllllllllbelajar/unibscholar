USE research_repository;

ALTER TABLE research_records
 ADD COLUMN keywords TEXT NULL AFTER funding_amount,
 ADD COLUMN sdg_numbers VARCHAR(100) NULL AFTER keywords;

ALTER TABLE community_services
 ADD COLUMN sdg_numbers VARCHAR(100) NULL AFTER keywords;
