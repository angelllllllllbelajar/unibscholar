const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');

const ROOT = __dirname;
const MODEL_PATH = path.join(ROOT, 'model.json');
const MAPPING_PATH = path.join(ROOT, 'researcher_mappings.json');
const SNAPSHOT_PATH = path.join(ROOT, 'portal_collaboration_snapshot.json');
const pool = require('../db');

function normalizeTitle(value) {
  return String(value || '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function workKey(title, year) {
  const normalizedTitle = normalizeTitle(title);
  return normalizedTitle ? `${normalizedTitle}|${String(year || '')}` : '';
}

function stableId(prefix, value) {
  return `${prefix}:${createHash('sha256').update(value).digest('hex').slice(0, 24)}`;
}

function appendUnique(current, value) {
  const values = String(current || '').split(' | ').filter(Boolean);
  if (value && !values.includes(value)) values.push(value);
  return values.join(' | ');
}

function csvValue(value) {
  if (value === null || value === undefined) return '';
  return Array.isArray(value) || (typeof value === 'object' && value !== null)
    ? JSON.stringify(value)
    : String(value);
}

async function writeCsvTables(model) {
  const requiredHeaders = {
    institutions: ['institution_id', 'name'],
    authors: ['author_id', 'name', 'sinta_id', 'faculty', 'department'],
    works: ['work_id', 'title', 'year', 'kind', 'doi', 'source', 'source_record_id', 'topics', 'sdgs'],
    authorships: ['work_id', 'author_id'],
    affiliations: ['work_id', 'author_id', 'institution_id'],
  };
  for (const [tableName, rows] of Object.entries(model.tables)) {
    const headers = [...new Set([
      ...(requiredHeaders[tableName] || []),
      ...rows.flatMap((row) => Object.keys(row)),
    ])];
    const escape = (value) => `"${csvValue(value).replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escape).join(','),
      ...rows.map((row) => headers.map((header) => escape(row[header])).join(',')),
    ];
    await fs.writeFile(
      path.join(ROOT, 'tables', `${tableName}.csv`),
      `\uFEFF${lines.join('\r\n')}\r\n`,
      'utf8'
    );
  }
}

async function loadSourceData() {
  const [researcherRows] = await pool.query(
    'SELECT id, full_name, sinta_id, department FROM researchers ORDER BY id'
  );
  const [publicationRows] = await pool.query(`
    SELECT p.id, p.title, DATE_FORMAT(p.publication_date, '%Y') AS publication_year,
           p.doi, p.journal_or_publisher, p.external_url, p.review_status, p.status,
           p.source, p.authors_text, COUNT(DISTINCT pr.researcher_id) AS author_count
    FROM publications p
    JOIN publication_researchers pr ON pr.publication_id = p.id
    WHERE p.status = 'published'
    GROUP BY p.id, p.title, p.publication_date, p.doi, p.journal_or_publisher,
             p.external_url, p.review_status, p.status, p.source, p.authors_text
    HAVING author_count > 1
    ORDER BY p.id
  `);
  if (!publicationRows.length) return { researcherRows, publicationRows, relationRows: [] };
  const placeholders = publicationRows.map(() => '?').join(',');
  const [relationRows] = await pool.query(
    `SELECT publication_id, researcher_id, author_order
     FROM publication_researchers
     WHERE publication_id IN (${placeholders})
     ORDER BY publication_id, author_order, researcher_id`,
    publicationRows.map((row) => row.id)
  );
  return { researcherRows, publicationRows, relationRows };
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const [{ researcherRows, publicationRows, relationRows }, model, mappingData] = await Promise.all([
    loadSourceData(),
    fs.readFile(MODEL_PATH, 'utf8').then(JSON.parse),
    fs.readFile(MAPPING_PATH, 'utf8').then(JSON.parse),
  ]);
  const mappings = mappingData.researchers || {};
  const profilesById = new Map(researcherRows.map((row) => [String(row.id), row]));
  const linksByPublication = new Map();
  for (const relation of relationRows) {
    const key = String(relation.publication_id);
    if (!linksByPublication.has(key)) linksByPublication.set(key, []);
    linksByPublication.get(key).push(relation);
  }
  const modelAuthors = model.tables.authors;
  const modelWorks = model.tables.works;
  const modelAuthorships = model.tables.authorships;
  const authorsById = new Map(modelAuthors.map((row) => [String(row.author_id), row]));
  const worksById = new Map(modelWorks.map((row) => [String(row.work_id), row]));
  const worksByDoi = new Map();
  const worksByTitleYear = new Map();
  const authorshipPairs = new Set(
    modelAuthorships.map((row) => `${row.work_id}\u0000${row.author_id}`)
  );
  const sintaCounts = new Map();
  for (const profile of researcherRows) {
    const sintaId = String(profile.sinta_id || '').trim();
    if (sintaId) sintaCounts.set(sintaId, (sintaCounts.get(sintaId) || 0) + 1);
  }
  const usedSintaIds = new Set(
    modelAuthors.map((row) => String(row.sinta_id || '').trim()).filter(Boolean)
  );
  for (const work of modelWorks) {
    const doi = String(work.doi || '').trim().toLowerCase();
    const key = workKey(work.title, work.year);
    if (doi) {
      if (!worksByDoi.has(doi)) worksByDoi.set(doi, []);
      worksByDoi.get(doi).push(work);
    }
    if (key) {
      if (!worksByTitleYear.has(key)) worksByTitleYear.set(key, []);
      worksByTitleYear.get(key).push(work);
    }
  }

  const publicationIdsByResearcher = new Map();
  let newAuthors = 0;
  let newMappings = 0;
  let newWorks = 0;
  let newAuthorships = 0;
  const snapshotWorks = [];

  const authorIdFor = (researcherId) => {
    const key = String(researcherId);
    return mappings[key]?.author_id || `portal-researcher:${key}`;
  };
  for (const publication of publicationRows) {
    const publicationId = String(publication.id);
    const relations = linksByPublication.get(publicationId) || [];
    if (relations.length < 2) continue;
    const authors = [];
    for (const relation of relations) {
      const researcherId = String(relation.researcher_id);
      const profile = profilesById.get(researcherId);
      if (!profile) continue;
      const authorId = authorIdFor(researcherId);
      authors.push({
        researcher_id: researcherId,
        author_id: authorId,
        name: profile.full_name || '',
        author_order: relation.author_order,
      });
      if (!mappings[researcherId] && !authorsById.has(authorId)) {
        const rawSintaId = String(profile.sinta_id || '').trim();
        const sintaId = rawSintaId && sintaCounts.get(rawSintaId) === 1 && !usedSintaIds.has(rawSintaId)
          ? rawSintaId
          : '';
        const author = {
          author_id: authorId,
          name: profile.full_name || `Researcher ${researcherId}`,
          sinta_id: sintaId,
          faculty: '',
          department: profile.department || '',
          identity_scope: 'portal_researcher',
          identity_status: 'verified_portal_researcher',
          source_byline_position: relation.author_order == null ? '' : String(relation.author_order),
          source_url: `portal://researcher/${researcherId}`,
          source_work_id: '',
          portal_researcher_id: researcherId,
        };
        modelAuthors.push(author);
        authorsById.set(authorId, author);
        if (sintaId) usedSintaIds.add(sintaId);
        newAuthors += 1;
      }
      if (!mappings[researcherId]) {
        if (!publicationIdsByResearcher.has(researcherId)) {
          publicationIdsByResearcher.set(researcherId, new Set());
        }
        publicationIdsByResearcher.get(researcherId).add(publicationId);
      }
    }
    if (authors.length < 2) continue;

    const year = String(publication.publication_year || '');
    const doi = String(publication.doi || '').trim().toLowerCase();
    const doiMatches = doi ? worksByDoi.get(doi) || [] : [];
    const titleYearMatches = worksByTitleYear.get(workKey(publication.title, year)) || [];
    let work = doiMatches.length === 1 ? doiMatches[0] :
      (!doiMatches.length && titleYearMatches.length === 1 ? titleYearMatches[0] : null);
    if (!work) {
      const workId = `portal-publication:${publicationId}`;
      work = worksById.get(workId);
      if (!work) {
        work = {
          work_id: workId,
          title: publication.title || `Publication ${publicationId}`,
          year,
          kind: 'publication',
          doi: publication.doi || '',
          source: 'UNIB Scholar local publication records',
          source_record_id: publicationId,
          topics: '',
          sdgs: '',
          authors_truncated: 'unknown',
          authorship_completion_status: 'portal_relation_table',
          authorship_evidence: '',
          collaboration_status: 'unverified',
          journal_raw: publication.journal_or_publisher || '',
          raw_authors: publication.authors_text || '',
          source_csv_record: publicationId,
          source_page: publication.external_url || `portal://publication/${publicationId}`,
          portal_publication_ids: [],
        };
        modelWorks.push(work);
        worksById.set(workId, work);
        newWorks += 1;
      }
      const key = workKey(work.title, work.year);
      if (key) {
        if (!worksByTitleYear.has(key)) worksByTitleYear.set(key, []);
        if (!worksByTitleYear.get(key).includes(work)) worksByTitleYear.get(key).push(work);
      }
      if (work.doi) {
        const workDoi = String(work.doi).trim().toLowerCase();
        if (!worksByDoi.has(workDoi)) worksByDoi.set(workDoi, []);
        if (!worksByDoi.get(workDoi).includes(work)) worksByDoi.get(workDoi).push(work);
      }
    }
    work.portal_publication_ids = Array.isArray(work.portal_publication_ids)
      ? work.portal_publication_ids : [];
    if (!work.portal_publication_ids.includes(publicationId)) {
      work.portal_publication_ids.push(publicationId);
    }
    const sourceNote = `Portal publication_researchers links researcher IDs to publication ${publicationId}; review status: ${publication.review_status || 'not recorded'}.`;
    work.authorship_evidence = appendUnique(work.authorship_evidence, sourceNote);
    if (publication.authors_text) work.raw_authors = appendUnique(work.raw_authors, publication.authors_text);
    if (publication.external_url) work.source_page = appendUnique(work.source_page, publication.external_url);

    for (const author of authors) {
      const pair = `${work.work_id}\u0000${author.author_id}`;
      if (!authorshipPairs.has(pair)) {
        modelAuthorships.push({ work_id: work.work_id, author_id: author.author_id });
        authorshipPairs.add(pair);
        newAuthorships += 1;
      }
    }
    snapshotWorks.push({
      publication_id: publicationId,
      title: publication.title,
      year,
      doi: publication.doi || '',
      review_status: publication.review_status || '',
      publication_status: publication.status || '',
      source: publication.source || '',
      external_url: publication.external_url || '',
      authors,
    });
  }

  for (const [researcherId, publicationIds] of publicationIdsByResearcher) {
    const profile = profilesById.get(researcherId);
    const authorId = authorIdFor(researcherId);
    const author = authorsById.get(authorId);
    const sourcePublicationIds = [...publicationIds].sort((a, b) => Number(a) - Number(b));
    if (!mappings[researcherId]) {
      const sintaId = String(author?.sinta_id || '').trim();
      mappings[researcherId] = {
        author_id: authorId,
        source_label: author.name,
        display_name: profile.full_name || author.name,
        sinta_name: profile.full_name || author.name,
        sinta_id: sintaId,
        department: profile.department || '',
        researcher_id: researcherId,
        source_url: `portal://researcher/${researcherId}`,
        source_publication_ids: sourcePublicationIds,
        confirmation: 'database_researcher_id',
        match_method: 'publication_researchers_foreign_key',
      };
      newMappings += 1;
    } else {
      mappings[researcherId].database_publication_ids = [
        ...new Set([
          ...(mappings[researcherId].database_publication_ids || []),
          ...sourcePublicationIds,
        ]),
      ];
    }
  }

  const report = {
    local_database_publications: snapshotWorks.length,
    new_works: newWorks,
    new_authors: newAuthors,
    new_profile_mappings: newMappings,
    new_authorship_links: newAuthorships,
    total_model_works: modelWorks.length,
    total_model_authors: modelAuthors.length,
    total_profile_mappings: Object.keys(mappings).length,
    pending_review_records: snapshotWorks.filter((work) => work.review_status === 'pending').length,
    dry_run: dryRun,
  };
  if (!dryRun) {
    const databaseMappingCount = Object.values(mappings).filter(
      (mapping) => mapping.confirmation === 'database_researcher_id'
    ).length;
    model.metadata.sample_rows = modelWorks.length;
    model.metadata.portal_collaboration_import = {
      source: 'UNIB Scholar publication_researchers foreign keys',
      imported_publications: snapshotWorks.length,
      profile_mappings: databaseMappingCount,
      review_status: 'pending records remain unverified',
      updated_at: new Date().toISOString(),
    };
    model.dataset_label = 'Jejaring UNIB · data kandidat SINTA/Google Scholar dan portal';
    await fs.writeFile(MODEL_PATH, `${JSON.stringify(model, null, 2)}\n`, 'utf8');
    mappingData.researchers = Object.fromEntries(
      Object.entries(mappings).sort(([left], [right]) => Number(left) - Number(right))
    );
    await fs.writeFile(MAPPING_PATH, `${JSON.stringify(mappingData, null, 2)}\n`, 'utf8');
    await writeCsvTables(model);
    await fs.writeFile(SNAPSHOT_PATH, `${JSON.stringify({
      schema_version: 1,
      source: 'UNIB Scholar publication_researchers foreign keys',
      retrieved_at: new Date().toISOString(),
      works: snapshotWorks,
    }, null, 2)}\n`, 'utf8');
  }
  console.log(JSON.stringify(report, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
