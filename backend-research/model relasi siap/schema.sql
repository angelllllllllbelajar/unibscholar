-- Relational contract. SQLite-compatible; adapt types/migrations to your backend DB.
PRAGMA foreign_keys = ON;
CREATE TABLE institutions (
    institution_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL
);
CREATE TABLE authors (
    author_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    sinta_id TEXT UNIQUE, -- convert empty CSV values to NULL on import
    faculty TEXT,
    department TEXT,
    identity_status TEXT NOT NULL DEFAULT 'unspecified',
    identity_scope TEXT NOT NULL DEFAULT 'unspecified',
    source_work_id TEXT,
    source_url TEXT,
    source_byline_position INTEGER CHECK(source_byline_position > 0),
    CHECK(identity_scope != 'work_only' OR
          (source_work_id IS NOT NULL AND identity_status = 'unverified_author_label'))
);
CREATE TABLE works (
    work_id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    year INTEGER CHECK(year BETWEEN 1000 AND 9999),
    kind TEXT NOT NULL CHECK(kind IN ('publication', 'research', 'service')),
    doi TEXT UNIQUE, -- canonical lower-case DOI; empty -> NULL
    source TEXT,
    source_record_id TEXT,
    collaboration_status TEXT NOT NULL DEFAULT 'unverified'
        CHECK(collaboration_status IN ('unverified', 'verified', 'excluded')),
    authorship_evidence TEXT,
    authorship_completion_status TEXT,
    review_reason TEXT,
    review_source_url TEXT,
    review_note TEXT,
    CHECK(collaboration_status != 'verified' OR
          (authorship_evidence IS NOT NULL AND length(trim(authorship_evidence)) > 0)),
    UNIQUE(source, source_record_id)
);
CREATE TABLE authorships (
    work_id TEXT NOT NULL REFERENCES works(work_id),
    author_id TEXT NOT NULL REFERENCES authors(author_id),
    PRIMARY KEY(work_id, author_id)
);
CREATE TABLE affiliations (
    work_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    institution_id TEXT NOT NULL REFERENCES institutions(institution_id),
    PRIMARY KEY(work_id, author_id, institution_id),
    FOREIGN KEY(work_id, author_id) REFERENCES authorships(work_id, author_id)
);
CREATE TABLE work_topics (
    work_id TEXT NOT NULL REFERENCES works(work_id),
    topic TEXT NOT NULL,
    PRIMARY KEY(work_id, topic)
);
CREATE TABLE work_sdgs (
    work_id TEXT NOT NULL REFERENCES works(work_id),
    sdg INTEGER NOT NULL CHECK(sdg BETWEEN 1 AND 17),
    PRIMARY KEY(work_id, sdg)
);
CREATE INDEX authorships_author ON authorships(author_id, work_id);
CREATE INDEX affiliations_institution ON affiliations(institution_id, work_id);
CREATE INDEX works_year_kind ON works(year, kind);
-- Edges are derived from unique work IDs. Do not sum institution edges from
-- author-edge weights: that would count a work multiple times.
