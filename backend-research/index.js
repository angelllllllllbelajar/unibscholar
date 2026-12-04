const express = require('express');
const cors = require('cors');
const path = require('node:path');
const { readSheet } = require('read-excel-file/node');
const pool = require('./db');
const { registerAdminWorkflow } = require('./admin-workflow');
const facultyDepartmentData = require('./faculty-departments.json');

const app = express();
app.use(cors());
app.use(express.json());
registerAdminWorkflow(app, pool, { getLecturerRoster, normalizeLecturerName });

const lecturerWorkbookPath = path.join(
  __dirname,
  'DATA BARU',
  'Dokumen dari FIKRAN ALFARIZI.xlsx'
);
let lecturerRosterPromise;

function normalizeLecturerName(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('id');
}

async function loadLecturerRoster() {
  const rows = await readSheet(lecturerWorkbookPath, 'Dosen');
  if (rows.length < 2) {
    throw new Error('Sheet Dosen tidak berisi data kontak dosen.');
  }

  const headers = rows[0].map((header) => String(header ?? '').trim());
  const requiredHeaders = ['NIP', 'Nama', 'Email'];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    throw new Error(`Kolom kontak dosen tidak ditemukan: ${missingHeaders.join(', ')}.`);
  }

  const indexes = Object.fromEntries(headers.map((header, index) => [header, index]));
  return rows.slice(1).map((cells) => ({
    nip: String(cells[indexes.NIP] ?? '').trim(),
    name: String(cells[indexes.Nama] ?? '').trim(),
    email: String(cells[indexes.Email] ?? '').trim(),
    unit: indexes.Unit === undefined ? '' : String(cells[indexes.Unit] ?? '').trim()
  })).filter((lecturer) => lecturer.name);
}

async function getLecturerRoster() {
  if (!lecturerRosterPromise) {
    lecturerRosterPromise = loadLecturerRoster();
  }

  try {
    return await lecturerRosterPromise;
  } catch (error) {
    lecturerRosterPromise = null;
    throw error;
  }
}

function parseSdgNumber(value) {
  if (value === undefined) {
    return undefined;
  }

  const rawValue = String(value).trim();
  if (!/^\d+$/.test(rawValue)) {
    return null;
  }

  const sdgNumber = Number(rawValue);
  return sdgNumber >= 1 && sdgNumber <= 17 ? sdgNumber : null;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const projectTopicRules = [
  {
    name: 'Education & Learning',
    keywords: ['pendidikan', 'pembelajaran', 'belajar', 'literasi', 'sekolah', 'guru', 'siswa', 'mahasiswa', 'kuliah', 'pengajaran', 'kurikulum']
  },
  {
    name: 'Technology & Information Systems',
    keywords: ['teknologi informasi', 'sistem informasi', 'digital', 'aplikasi', 'website', 'android', 'komputer', 'internet', 'jaringan', 'platform', 'machine learning', 'artificial intelligence', 'kecerdasan buatan', 'komputasi', 'cloud', 'digitalisasi', 'cyber']
  },
  {
    name: 'Health & Nutrition',
    keywords: ['kesehatan', 'covid', 'stunting', 'gizi', 'penyakit', 'sanitasi', 'posyandu', 'obat', 'kesejahteraan', 'pencegahan', 'kebersihan', 'antibiotik', 'pasien', 'klinis', 'farmasi', 'stroke', 'hipertensi', 'diabetes', 'kanker', 'perawat', 'rumah sakit', 'medis', 'hamil', 'menyusui', 'terapi', 'konseling', 'narkotika', 'adiksi', 'hemodinamik', 'antibakteri']
  },
  {
    name: 'Mathematics & Statistics',
    keywords: ['matematika', 'mathematics', 'statistika', 'statistik', 'statistics', 'statistical']
  },
  {
    name: 'Physics & Earth Sciences',
    keywords: ['fisika', 'physics', 'geofisika', 'geophysics']
  },
  {
    name: 'Chemistry & Biotechnology',
    keywords: ['kimia', 'ekstrak', 'senyawa', 'karakterisasi', 'biologi', 'bioteknologi', 'bakteri', 'antioksidan', 'fermentasi', 'katalis', 'mikrobiologi', 'metabolit', 'flavonoid', 'fitokimia', 'mineral', 'zeolit', 'adsorpsi', 'desorpsi', 'nanopartikel']
  },
  {
    name: 'Agriculture & Food Science',
    keywords: ['pertanian', 'tanaman', 'pangan', 'padi', 'jagung', 'kopi', 'kelapa', 'budidaya', 'petani', 'perkebunan', 'hortikultura', 'sayuran', 'buah']
  },
  {
    name: 'Fisheries & Animal Science',
    keywords: ['perikanan', 'ikan', 'nelayan', 'kelautan', 'akuakultur', 'peternakan', 'ternak', 'sapi', 'kambing', 'unggas', 'pakan', 'hewan']
  },
  {
    name: 'Economics & Entrepreneurship',
    keywords: ['ekonomi', 'umkm', 'usaha', 'produk', 'keuangan', 'pemasaran', 'wirausaha', 'kewirausahaan', 'bisnis', 'koperasi', 'industri', 'pengolahan', 'kemiskinan', 'perusahaan', 'manajemen', 'pengeluaran publik', 'pembangunan manusia', 'work engagement', 'kinerja', 'sumber daya manusia']
  },
  {
    name: 'Disaster Risk Reduction & Mitigation',
    keywords: ['bencana', 'mitigasi', 'banjir', 'longsor', 'gempa', 'tsunami', 'kebakaran', 'erupsi', 'disaster']
  },
  {
    name: 'Environment & Waste Management',
    keywords: ['lingkungan', 'limbah', 'sampah', 'organik', 'ekosistem', 'hutan', 'konservasi', 'pencemaran', 'air', 'energi', 'iklim', 'reklamasi', 'pertambangan', 'tambang', 'tanah', 'lahan', 'lamun', 'food waste', 'waste']
  },
  {
    name: 'Law & Governance',
    keywords: ['hukum', 'kebijakan', 'pemerintahan', 'administrasi', 'peraturan', 'perundangan', 'pajak', 'pelayanan', 'tata kelola', 'birokrasi', 'restrukturisasi', 'kelembagaan', 'kependudukan', 'pidana', 'peradilan', 'hak']
  },
  {
    name: 'Social, Cultural & Communication Studies',
    keywords: ['sosial', 'budaya', 'bahasa', 'seni', 'komunikasi', 'adat', 'gender', 'keluarga', 'perempuan', 'psikologi', 'jurnalisme', 'linguistik', 'sastra', 'perpustakaan', 'sains informasi', 'konten', 'instagram', 'wacana', 'pemberitaan', 'retorika', 'perilaku', 'motivasi', 'kekerasan', 'anak', 'kemiskinan']
  },
  {
    name: 'Infrastructure & Engineering',
    keywords: ['infrastruktur', 'teknik', 'bangunan', 'jalan', 'jembatan', 'konstruksi', 'drainase', 'irigasi', 'listrik', 'mesin', 'rekayasa']
  },
  {
    name: 'Tourism & Regional Development',
    keywords: ['wisata', 'pariwisata', 'destinasi', 'tourism', 'potensi', 'wilayah', 'pesisir']
  },
  {
    name: 'Community Empowerment',
    keywords: ['pemberdayaan', 'masyarakat', 'pelatihan', 'pendampingan', 'sosialisasi', 'pengabdian', 'penyuluhan', 'keterampilan', 'penguatan', 'edukasi', 'capacity building']
  }
].map((topic) => ({
  ...topic,
  sqlPattern: `(^|[^[:alnum:]])(${topic.keywords.map(escapeRegex).join('|')})([^[:alnum:]]|$)`,
  jsPattern: new RegExp(
    `(^|[^\\p{L}\\p{N}])(?:${topic.keywords.map(escapeRegex).join('|')})(?=$|[^\\p{L}\\p{N}])`,
    'iu'
  )
}));

const facultyList = facultyDepartmentData.faculties.map((faculty) => ({
  faculty_id: faculty.faculty_id,
  name: faculty.name,
  departments: faculty.departments,
}));
const facultyByDepartment = new Map();
for (const faculty of facultyList) {
  for (const department of faculty.departments) {
    if (facultyByDepartment.has(department)) {
      throw new Error(`Program studi dipetakan ke lebih dari satu fakultas: ${department}`);
    }
    facultyByDepartment.set(department, faculty.faculty_id);
  }
}
const facultyById = new Map(facultyList.map((faculty) => [faculty.faculty_id, faculty]));

function getProjectTopics(project) {
  const text = `${project.title || ''} ${project.summary || ''}`;
  const topic = projectTopicRules.find((candidate) => candidate.jsPattern.test(text));
  return topic ? [topic.name] : [];
}

async function getStudyCenterTags(studyCenterIds) {
  const tagsByCenter = new Map(
    studyCenterIds.map((id) => [String(id), { sdgs: [], topics: [] }])
  );
  if (studyCenterIds.length === 0) {
    return tagsByCenter;
  }

  const placeholders = studyCenterIds.map(() => '?').join(', ');
  const [sdgs] = await pool.query(
    `SELECT linked.study_center_id, s.id, s.sdg_number, s.title, s.logo_slug
     FROM (
      SELECT sc.id AS study_center_id, sc.sdg_id
      FROM study_centers sc
      WHERE sc.sdg_id IS NOT NULL AND sc.id IN (${placeholders})
      UNION
       SELECT p.study_center_id, ps.sdg_id
       FROM publications p
       INNER JOIN publication_sdgs ps ON ps.publication_id = p.id
       WHERE p.status = 'published' AND p.study_center_id IN (${placeholders})
       UNION
       SELECT p.study_center_id, ps.sdg_id
       FROM projects p
       INNER JOIN project_sdgs ps ON ps.project_id = p.id
       WHERE p.visibility = 'published' AND p.study_center_id IN (${placeholders})
     ) linked
     INNER JOIN sdgs s ON s.id = linked.sdg_id
     ORDER BY linked.study_center_id, s.sdg_number`,
    [...studyCenterIds, ...studyCenterIds, ...studyCenterIds]
  );
  for (const sdg of sdgs) {
    tagsByCenter.get(String(sdg.study_center_id)).sdgs.push({
      id: sdg.id,
      sdg_number: sdg.sdg_number,
      title: sdg.title,
      logo_slug: sdg.logo_slug
    });
  }

  const [topics] = await pool.query(
    `SELECT linked.study_center_id, t.id, t.name
     FROM (
       SELECT p.study_center_id, pt.topic_id
       FROM publications p
       INNER JOIN publication_topics pt ON pt.publication_id = p.id
       WHERE p.status = 'published' AND p.study_center_id IN (${placeholders})
       UNION
       SELECT p.study_center_id, pt.topic_id
       FROM projects p
       INNER JOIN project_topics pt ON pt.project_id = p.id
       WHERE p.visibility = 'published' AND p.study_center_id IN (${placeholders})
     ) linked
     INNER JOIN topics t ON t.id = linked.topic_id
     ORDER BY linked.study_center_id, t.name`,
    [...studyCenterIds, ...studyCenterIds]
  );
  for (const topic of topics) {
    tagsByCenter.get(String(topic.study_center_id)).topics.push({
      id: topic.id,
      name: topic.name
    });
  }

  return tagsByCenter;
}

const projectFeedQuery = `
  SELECT CONCAT('research:', rr.id) AS id, rr.id AS source_id,
         'research' AS source_type, 'Penelitian' AS source_label,
         rr.title, rr.research_year AS year, rr.lead_researcher_name AS leader_name,
         rr.member_researchers_text AS members, rr.scheme_name AS scheme,
         rr.funding_source, rr.funding_amount, rr.keywords, rr.sdg_numbers,
         NULL AS summary, NULL AS location, NULL AS detail_url
  FROM research_records rr
  UNION ALL
  SELECT CONCAT('community_service:', cs.id) AS id, cs.id AS source_id,
         'community_service' AS source_type, 'Pengabdian kepada Masyarakat' AS source_label,
         cs.title, cs.activity_year AS year, cs.leader_name AS leader_name,
         COALESCE(NULLIF(cs.all_personnel_text, ''), cs.member_names) AS members,
         cs.scheme, cs.funding_source, cs.budget_amount AS funding_amount,
         cs.keywords, cs.sdg_numbers,
         LEFT(COALESCE(NULLIF(cs.summary, ''), cs.outputs), 500) AS summary,
         cs.location, COALESCE(NULLIF(cs.detail_url, ''), cs.source_url) AS detail_url
  FROM community_services cs
`;

async function getResearcherMetrics(researchers) {
  if (researchers.length === 0) return [];

  const researcherIds = researchers.map((researcher) => Number(researcher.id));
  const placeholders = researcherIds.map(() => '?').join(', ');
  const metrics = new Map(researcherIds.map((id) => [
    id,
    { publicationsCount: 0, projects: new Set(), citationsCount: 0, sdgs: new Set() }
  ]));

  const [
    publicationMetrics,
    publicationSdgs,
    activities,
    directProjectLinks,
    duplicateResearcherNames
  ] = await Promise.all([
    pool.query(
      `SELECT pr.researcher_id,
              COUNT(DISTINCT p.id) AS publications_count,
              COALESCE(SUM(p.citation_count), 0) AS citations_count
       FROM publication_researchers pr
       INNER JOIN publications p ON p.id = pr.publication_id
       WHERE pr.researcher_id IN (${placeholders})
       GROUP BY pr.researcher_id`,
      researcherIds
    ),
    pool.query(
      `SELECT DISTINCT pr.researcher_id, s.sdg_number
       FROM publication_researchers pr
       INNER JOIN publications p ON p.id = pr.publication_id
       INNER JOIN publication_sdgs ps ON ps.publication_id = p.id
       INNER JOIN sdgs s ON s.id = ps.sdg_id
       WHERE pr.researcher_id IN (${placeholders})`,
      researcherIds
    ),
    pool.query(
      `SELECT activity.source_type, activity.source_id, activity.leader_name,
              activity.members, activity.sdg_numbers
       FROM (${projectFeedQuery}) activity`
    ),
    pool.query(
      `SELECT 'research' AS source_type, research_record_id AS source_id, researcher_id
       FROM research_record_researchers
       UNION ALL
       SELECT 'community_service' AS source_type, community_service_id AS source_id, researcher_id
       FROM community_service_researchers`
    ),
    pool.query(
      `SELECT LOWER(TRIM(full_name)) AS normalized_name
       FROM researchers
       GROUP BY LOWER(TRIM(full_name))
       HAVING COUNT(*) > 1`
    )
  ]);

  for (const row of publicationMetrics[0]) {
    const metric = metrics.get(Number(row.researcher_id));
    if (!metric) continue;
    metric.publicationsCount = Number(row.publications_count) || 0;
    metric.citationsCount = Number(row.citations_count) || 0;
  }
  for (const row of publicationSdgs[0]) {
    metrics.get(Number(row.researcher_id))?.sdgs.add(Number(row.sdg_number));
  }

  const ambiguousNames = new Set(
    duplicateResearcherNames[0].map((row) => String(row.normalized_name || '').trim().toLocaleLowerCase('id'))
  );
  const researcherIdsByName = new Map(
    researchers
      .map((researcher) => [
        String(researcher.full_name || '').trim().toLocaleLowerCase('id'),
        Number(researcher.id)
      ])
      .filter(([name]) => name && !ambiguousNames.has(name))
  );
  const projectResearcherIds = new Map();
  for (const row of directProjectLinks[0]) {
    const key = `${row.source_type}:${row.source_id}`;
    if (!projectResearcherIds.has(key)) projectResearcherIds.set(key, new Set());
    projectResearcherIds.get(key).add(Number(row.researcher_id));
  }

  for (const activity of activities[0]) {
    const key = `${activity.source_type}:${activity.source_id}`;
    const linkedResearchers = projectResearcherIds.get(key) || new Set();
    const participantNames = [
      activity.leader_name,
      ...String(activity.members || '').split(/[;|\r\n]+/)
    ];
    for (const name of participantNames) {
      const researcherId = researcherIdsByName.get(String(name || '').trim().toLocaleLowerCase('id'));
      if (researcherId) linkedResearchers.add(researcherId);
    }

    const sdgNumbers = String(activity.sdg_numbers || '')
      .split(/[^\d]+/)
      .map(Number)
      .filter((number) => Number.isInteger(number) && number >= 1 && number <= 17);
    for (const researcherId of linkedResearchers) {
      const metric = metrics.get(researcherId);
      if (!metric) continue;
      metric.projects.add(key);
      sdgNumbers.forEach((number) => metric.sdgs.add(number));
    }
  }

  return researchers.map((researcher) => {
    const metric = metrics.get(Number(researcher.id));
    return {
      ...researcher,
      publications_count: metric.publicationsCount,
      projects_count: metric.projects.size,
      citations_count: metric.citationsCount,
      sdg_numbers: [...metric.sdgs].sort((left, right) => left - right)
    };
  });
}

const projectSimilarityStopWords = new Set([
  'dan', 'yang', 'untuk', 'dengan', 'dalam', 'pada', 'oleh', 'dari', 'terhadap',
  'sebagai', 'melalui', 'the', 'and', 'for', 'with', 'from', 'into', 'using',
]);

function projectTitleSet(value) {
  return new Set((String(value || '').toLocaleLowerCase('id').match(/[\p{L}\p{N}]{3,}/gu) || [])
    .filter((word) => !projectSimilarityStopWords.has(word)));
}

function projectSdgSet(value) {
  return new Set(String(value || '')
    .split(/[^\d]+/)
    .map(Number)
    .filter((number) => Number.isInteger(number) && number >= 1 && number <= 17));
}

function projectRelationKey(sourceType, sourceId) {
  return `${sourceType}:${sourceId}`;
}

function normalizeProjectParticipantName(value) {
  return String(value || '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('id');
}

function normalizePublicationAuthorLabel(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase('id')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function canonicalizeUnmatchedPublicationAuthorLabel(value) {
  const normalized = normalizePublicationAuthorLabel(value);
  const parts = normalized.split(' ').filter(Boolean);
  if (parts.length < 2) return normalized;
  const rawParts = String(value || '').normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const initials = parts.slice(0, -1).map((part, index) => {
    const rawPart = rawParts[index] || '';
    return /^[A-Z]{2,3}$/.test(rawPart) ? rawPart.toLowerCase() : Array.from(part)[0];
  });
  return `${initials.join('')} ${parts[parts.length - 1]}`;
}

function getPublicationAuthorAliases(fullName) {
  const normalizedName = normalizePublicationAuthorLabel(fullName);
  const nameParts = normalizedName.split(' ').filter(Boolean);
  if (nameParts.length < 2) return [normalizedName];

  const initials = nameParts.slice(0, -1).map((part) => Array.from(part)[0]);
  const surname = nameParts[nameParts.length - 1];
  return [...new Set([
    normalizedName,
    `${initials.join('')} ${surname}`,
    `${initials.join(' ')} ${surname}`,
  ])];
}

function buildPublicationAuthorIndex(researchers) {
  const researcherIdsByAlias = new Map();
  for (const researcher of researchers) {
    for (const alias of getPublicationAuthorAliases(researcher.full_name)) {
      if (!alias) continue;
      if (!researcherIdsByAlias.has(alias)) researcherIdsByAlias.set(alias, new Set());
      researcherIdsByAlias.get(alias).add(String(researcher.id));
    }
  }
  return new Map(
    [...researcherIdsByAlias]
      .filter(([, researcherIds]) => researcherIds.size === 1)
      .map(([alias, researcherIds]) => [alias, researcherIds.values().next().value])
  );
}

function buildAllUnibAuthorAliases(researchers) {
  const aliases = new Set();
  for (const researcher of researchers) {
    const normalized = normalizePublicationAuthorLabel(researcher.full_name);
    const parts = normalized.split(' ').filter(Boolean);
    if (parts.length === 1 && parts[0].length > 1) {
      // Handle Google Scholar single-name duplication/initial forms (e.g. "HELMIZAR" -> "H Helmizar", "Helmizar Helmizar")
      aliases.add(parts[0]);
      aliases.add(`${Array.from(parts[0])[0]} ${parts[0]}`);
    }
    for (const alias of getPublicationAuthorAliases(researcher.full_name)) {
      if (alias) aliases.add(alias);
    }
    const canonical = canonicalizeUnmatchedPublicationAuthorLabel(researcher.full_name);
    if (canonical) aliases.add(canonical);
  }
  return aliases;
}

function matchesAnyUnibAlias(normalizedLabel, canonicalLabel, allUnibAliases) {
  if (!normalizedLabel && !canonicalLabel) return false;
  if (allUnibAliases.has(normalizedLabel) || (canonicalLabel && allUnibAliases.has(canonicalLabel))) {
    return true;
  }
  const parts = normalizedLabel.split(' ').filter(Boolean);
  for (let start = 1; start < parts.length; start += 1) {
    const suffix = parts.slice(start).join(' ');
    if (allUnibAliases.has(suffix)) return true;
  }
  return false;
}

function isNoiseAuthorLabel(rawLabel) {
  const cleaned = String(rawLabel || '').normalize('NFKC').trim();
  if (!cleaned) return true;
  if (/\.{2,}|…/.test(cleaned)) return true;
  if (/^(?:et\s+al\.?|dkk\.?|others?)$/i.test(cleaned)) return true;
  const lettersOnly = cleaned.replace(/[^\p{L}]/gu, '');
  return lettersOnly.length < 2;
}

async function loadResearcherPublicationNetwork(researcherId) {
  const [targetRows] = await pool.query(
    `SELECT id, full_name, sinta_id, department, institution
     FROM researchers
     WHERE id = ? OR sinta_id = ?
     LIMIT 1`,
    [researcherId, researcherId]
  );
  if (!targetRows.length) return null;

  const target = targetRows[0];
  const targetId = String(target.id);
  const [researcherRows] = await pool.query(
    `SELECT id, full_name, sinta_id, department, institution
     FROM researchers
     WHERE full_name IS NOT NULL AND full_name <> ''`
  );
  const researcherIdsByAuthorAlias = buildPublicationAuthorIndex(researcherRows);
  const targetAliases = getPublicationAuthorAliases(target.full_name)
    .filter((alias) => researcherIdsByAuthorAlias.get(alias) === targetId);
  const targetAliasPredicates = targetAliases.flatMap((alias) => [
    { sql: 'p.authors_text LIKE ?', value: `%${alias}%` },
    {
      sql: `LOWER(REPLACE(REPLACE(REPLACE(p.authors_text, '.', ''), ' ', ''), ',', '')) LIKE ?`,
      value: `%${alias.replace(/\s+/g, '')}%`
    }
  ]);
  const publicationConditions = [
    'EXISTS (SELECT 1 FROM publication_researchers target_pr WHERE target_pr.publication_id = p.id AND target_pr.researcher_id = ?)'
  ];
  const publicationParams = [target.id];
  if (targetAliasPredicates.length) {
    publicationConditions.push(
      targetAliasPredicates.map((predicate) => predicate.sql).join(' OR ')
    );
    publicationParams.push(...targetAliasPredicates.map((predicate) => predicate.value));
  }
  const [publicationRows] = await pool.query(
    `SELECT p.id, p.title, DATE_FORMAT(p.publication_date, '%Y') AS publication_year,
            p.doi, p.source, p.external_url, p.review_status, p.authors_text
     FROM publications p
     WHERE p.status = 'published'
       AND (${publicationConditions.join(' OR ')})
     ORDER BY p.publication_date DESC, p.id DESC`,
    publicationParams
  );
  const publicationIds = publicationRows.map((publication) => publication.id);
  let relationRows = [];
  if (publicationIds.length) {
    const placeholders = publicationIds.map(() => '?').join(',');
    [relationRows] = await pool.query(
      `SELECT publication_id, researcher_id
       FROM publication_researchers
       WHERE publication_id IN (${placeholders})`,
      publicationIds
    );
  }

  const researchersById = new Map(
    researcherRows.map((researcher) => [String(researcher.id), researcher])
  );
  const allUnibAliases = buildAllUnibAuthorAliases(researcherRows);
  const targetSelfAliases = new Set([
    ...getPublicationAuthorAliases(target.full_name),
    canonicalizeUnmatchedPublicationAuthorLabel(target.full_name),
  ].filter(Boolean));
  const targetTokens = normalizePublicationAuthorLabel(target.full_name).split(' ').filter(Boolean);
  const targetSelfSurnames = new Set();
  for (const publication of publicationRows) {
    const rawLabels = String(publication.authors_text || '')
      .split(/[;,|\r\n]+/)
      .map((label) => label.trim())
      .filter((label) => !isNoiseAuthorLabel(label));
    if (rawLabels.length === 1) {
      const normalizedSolo = normalizePublicationAuthorLabel(rawLabels[0]);
      const canonicalSolo = canonicalizeUnmatchedPublicationAuthorLabel(rawLabels[0]);
      if (normalizedSolo) targetSelfAliases.add(normalizedSolo);
      if (canonicalSolo) targetSelfAliases.add(canonicalSolo);
      const soloParts = normalizedSolo.split(' ').filter(Boolean);
      if (soloParts.length >= 2) targetSelfSurnames.add(soloParts[soloParts.length - 1]);
    }
  }
  const matchesTargetSelf = (normalizedLabel, canonicalLabel) => {
    if (targetSelfAliases.has(normalizedLabel) || (canonicalLabel && targetSelfAliases.has(canonicalLabel))) {
      return true;
    }
    const parts = normalizedLabel.split(' ').filter(Boolean);
    if (parts.length >= 2 && targetSelfSurnames.has(parts[parts.length - 1])) {
      const firstInitial = Array.from(parts[0])[0];
      return targetTokens.some((token) => Array.from(token)[0] === firstInitial);
    }
    return false;
  };

  const authorsByPublication = new Map(
    publicationRows.map((publication) => [String(publication.id), new Map()])
  );
  const addPublicationAuthor = (publicationId, authorId, basis, label = '') => {
    const normalizedPublicationId = String(publicationId);
    const normalizedAuthorId = String(authorId);
    const publicationAuthors = authorsByPublication.get(normalizedPublicationId);
    if (!publicationAuthors || !researchersById.has(normalizedAuthorId)) return;
    if (!publicationAuthors.has(normalizedAuthorId)) {
      publicationAuthors.set(normalizedAuthorId, { bases: new Set(), labels: new Set() });
    }
    const evidence = publicationAuthors.get(normalizedAuthorId);
    evidence.bases.add(basis);
    if (label) evidence.labels.add(label.trim());
  };

  for (const relation of relationRows) {
    addPublicationAuthor(
      relation.publication_id,
      relation.researcher_id,
      'publication_researchers'
    );
  }
  const publicationRecords = publicationRows.map((publication) => {
    const authorLabels = String(publication.authors_text || '').split(/[;,|\r\n]+/);
    const unmatchedAuthorLabels = new Set();
    const externalAuthors = new Map();
    for (const rawLabel of authorLabels) {
      const label = rawLabel.trim();
      if (isNoiseAuthorLabel(label)) continue;
      const normalizedLabel = normalizePublicationAuthorLabel(label);
      if (!normalizedLabel) continue;
      const researcherId = researcherIdsByAuthorAlias.get(normalizedLabel);
      if (researcherId) {
        addPublicationAuthor(
          publication.id,
          researcherId,
          'unique_byline_alias',
          label
        );
      } else {
        const canonicalLabel = canonicalizeUnmatchedPublicationAuthorLabel(label);
        unmatchedAuthorLabels.add(canonicalLabel);
        if (
          canonicalLabel &&
          !matchesAnyUnibAlias(normalizedLabel, canonicalLabel, allUnibAliases) &&
          !matchesTargetSelf(normalizedLabel, canonicalLabel)
        ) {
          const existing = externalAuthors.get(canonicalLabel);
          if (!existing || label.length > existing.length) {
            externalAuthors.set(canonicalLabel, label);
          }
        }
      }
    }
    return {
      ...publication,
      authors: authorsByPublication.get(String(publication.id)),
      external_authors: externalAuthors,
      unmatched_author_labels: [...unmatchedAuthorLabels].sort()
    };
  }).filter((publication) => publication.authors.has(targetId));

  const potentialWorkGroups = new Map();
  const canonicalDoi = (publication) => String(publication.doi || '').trim().toLowerCase()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, '');
  for (const publication of publicationRecords) {
    const normalizedTitle = normalizePublicationAuthorLabel(publication.title);
    const year = String(publication.publication_year || '');
    const authorSignature = JSON.stringify({
      ids: [...publication.authors.keys()].sort(),
      unmatched: publication.unmatched_author_labels
    });
    const workKey = normalizedTitle && year ?
      `title-year:${normalizedTitle}|${year}|${authorSignature}` :
      `publication:${publication.id}`;
    if (!potentialWorkGroups.has(workKey)) potentialWorkGroups.set(workKey, []);
    potentialWorkGroups.get(workKey).push(publication);
  }

  const mergePublicationRecords = (records) => {
    const authors = new Map();
    const externalAuthors = new Map();
    for (const publication of records) {
      for (const [authorId, evidence] of publication.authors) {
        if (!authors.has(authorId)) authors.set(authorId, { bases: new Set(), labels: new Set() });
        const combinedEvidence = authors.get(authorId);
        for (const basis of evidence.bases) combinedEvidence.bases.add(basis);
        for (const label of evidence.labels) combinedEvidence.labels.add(label);
      }
      for (const [extKey, extLabel] of publication.external_authors || []) {
        const existing = externalAuthors.get(extKey);
        if (!existing || extLabel.length > existing.length) {
          externalAuthors.set(extKey, extLabel);
        }
      }
    }
    return {
      ...records[0],
      id: records.reduce((lowestId, publication) =>
        Number(publication.id) < Number(lowestId) ? publication.id : lowestId,
      records[0].id),
      doi: records.find((publication) => publication.doi)?.doi || '',
      authors,
      external_authors: externalAuthors,
      source_publications: records
    };
  };
  const groupedPublications = [];
  for (const records of potentialWorkGroups.values()) {
    const doiValues = new Set(records.map(canonicalDoi).filter(Boolean));
    if (doiValues.size <= 1) {
      groupedPublications.push(mergePublicationRecords(records));
      continue;
    }
    const doiGroups = new Map();
    for (const publication of records) {
      const doi = canonicalDoi(publication);
      const key = doi ? `doi:${doi}` : `publication:${publication.id}`;
      if (!doiGroups.has(key)) doiGroups.set(key, []);
      doiGroups.get(key).push(publication);
    }
    for (const doiRecords of doiGroups.values()) {
      groupedPublications.push(mergePublicationRecords(doiRecords));
    }
  }

  return {
    target,
    targetId,
    researchersById,
    publications: groupedPublications.map((publication) => ({
      ...publication,
      source_publications: publication.source_publications.sort(
        (left, right) => Number(left.id) - Number(right.id)
      )
    }))
  };
}

function buildProjectCollaborationIndex(projects, researchers, relationRows) {
  const researchersByProject = new Map();
  const projectsByResearcher = new Map();
  const researcherIdsByName = new Map();
  for (const researcher of researchers) {
    const name = normalizeProjectParticipantName(researcher.full_name);
    if (!name) continue;
    if (!researcherIdsByName.has(name)) researcherIdsByName.set(name, []);
    researcherIdsByName.get(name).push(String(researcher.id));
  }
  const uniqueResearcherIdsByName = new Map(
    [...researcherIdsByName].filter(([, ids]) => ids.length === 1).map(([name, ids]) => [name, ids[0]])
  );
  const addProjectResearcher = (projectKey, researcherId) => {
    const normalizedId = String(researcherId);
    if (!researchersByProject.has(projectKey)) researchersByProject.set(projectKey, new Set());
    if (!projectsByResearcher.has(normalizedId)) projectsByResearcher.set(normalizedId, new Set());
    researchersByProject.get(projectKey).add(normalizedId);
    projectsByResearcher.get(normalizedId).add(projectKey);
  };

  for (const row of relationRows) {
    addProjectResearcher(
      projectRelationKey(row.source_type, row.source_id),
      row.researcher_id
    );
  }
  for (const project of projects) {
    const projectKey = projectRelationKey(project.source_type, project.source_id);
    const participantNames = [
      project.leader_name,
      ...String(project.members || '').split(/[;|\r\n]+/)
    ];
    for (const participantName of participantNames) {
      const researcherId = uniqueResearcherIdsByName.get(
        normalizeProjectParticipantName(participantName)
      );
      if (researcherId) addProjectResearcher(projectKey, researcherId);
    }
  }
  return { researchersByProject, projectsByResearcher };
}

function jaccardSimilarity(left, right) {
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  for (const value of left) {
    if (right.has(value)) intersection += 1;
  }
  return intersection / (left.size + right.size - intersection);
}

function sharedProjectHistorySimilarity(targetKey, candidateKey, targetTeam, candidateTeam, projectsByResearcher) {
  const memberPairs = new Map();
  for (const targetId of targetTeam) {
    for (const candidateId of candidateTeam) {
      const pair = targetId < candidateId
        ? [targetId, candidateId]
        : [candidateId, targetId];
      memberPairs.set(pair.join('\u0000'), pair);
    }
  }
  if (memberPairs.size === 0) return 0;

  let sharedProjectCount = 0;
  for (const [leftId, rightId] of memberPairs.values()) {
    const leftProjects = projectsByResearcher.get(leftId) || new Set();
    const rightProjects = projectsByResearcher.get(rightId) || new Set();
    const [smaller, larger] = leftProjects.size <= rightProjects.size
      ? [leftProjects, rightProjects]
      : [rightProjects, leftProjects];
    for (const projectKey of smaller) {
      if (projectKey !== targetKey && projectKey !== candidateKey && larger.has(projectKey)) {
        sharedProjectCount += 1;
      }
    }
  }
  return 1 - Math.exp(-sharedProjectCount / memberPairs.size);
}

function projectSimilarityScore(target, candidate, collaborationIndex) {
  const signals = [];
  const targetKey = projectRelationKey(target.source_type, target.source_id);
  const candidateKey = projectRelationKey(candidate.source_type, candidate.source_id);
  const targetTeam = collaborationIndex.researchersByProject.get(targetKey) || new Set();
  const candidateTeam = collaborationIndex.researchersByProject.get(candidateKey) || new Set();
  const targetTopics = new Set(getProjectTopics(target));
  const candidateTopics = new Set(getProjectTopics(candidate));
  const targetSdgs = projectSdgSet(target.sdg_numbers);
  const candidateSdgs = projectSdgSet(candidate.sdg_numbers);
  const targetTitle = projectTitleSet(target.title);
  const candidateTitle = projectTitleSet(candidate.title);

  if (targetTeam.size) {
    signals.push([
      candidateTeam.size ? jaccardSimilarity(targetTeam, candidateTeam) : 0,
      0.3,
    ]);
    signals.push([
      candidateTeam.size ? sharedProjectHistorySimilarity(
        targetKey,
        candidateKey,
        targetTeam,
        candidateTeam,
        collaborationIndex.projectsByResearcher
      ) : 0,
      0.3,
    ]);
  }
  if (targetTopics.size && candidateTopics.size) {
    signals.push([jaccardSimilarity(targetTopics, candidateTopics), 0.25]);
  }
  if (targetSdgs.size && candidateSdgs.size) {
    signals.push([jaccardSimilarity(targetSdgs, candidateSdgs), 0.1]);
  }
  if (targetTitle.size && candidateTitle.size) {
    signals.push([jaccardSimilarity(targetTitle, candidateTitle), 0.05]);
  }
  if (!signals.length) return 0;

  const totalWeight = signals.reduce((sum, [, weight]) => sum + weight, 0);
  return signals.reduce((sum, [score, weight]) => sum + score * weight, 0) / totalWeight;
}

const intellectualPropertyStopWords = new Set([
  ...projectSimilarityStopWords,
  'hak', 'cipta', 'paten', 'desain', 'industri', 'merek', 'dagang',
  'intelektual', 'prof', 'profesor', 'dr', 'doktor', 'ir', 'phd'
]);

function intellectualPropertyTokens(value) {
  const words = String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase('id')
    .match(/[\p{L}\p{N}]{3,}/gu) || [];
  return new Set(words.filter((word) => !intellectualPropertyStopWords.has(word)));
}

const intellectualPropertyDegreeTokens = new Set([
  'apt', 'ma', 'mba', 'mh', 'mkes', 'mkom', 'mp', 'mpd', 'mpt', 'msi', 'mt',
  'phd', 'se', 'sh', 'skom', 'sos', 'sp', 'spd', 'sph', 'spt', 'ssi', 'st', 'sst'
]);

function intellectualPropertyInventors(value) {
  return new Set(
    String(value || '')
      .normalize('NFKC')
      .split(/[;,|\r\n]+/)
      .map((name) => [...intellectualPropertyTokens(name)]
        .filter((token) => !intellectualPropertyDegreeTokens.has(token))
        .sort()
        .join(' '))
      .filter(Boolean)
  );
}

function intellectualPropertySimilarityScore(target, candidate) {
  const titleSimilarity = jaccardSimilarity(
    intellectualPropertyTokens(target.title),
    intellectualPropertyTokens(candidate.title)
  );
  const targetInventors = intellectualPropertyInventors(target.inventor_names);
  const candidateInventors = intellectualPropertyInventors(candidate.inventor_names);
  const sharedInventorCount = [...targetInventors].filter((name) => candidateInventors.has(name)).length;
  const inventorSimilarity = targetInventors.size && candidateInventors.size
    ? jaccardSimilarity(targetInventors, candidateInventors)
    : 0;
  const hasSharedType = Boolean(
    target.ipr_type && candidate.ipr_type &&
    String(target.ipr_type).trim().toLocaleLowerCase('id') ===
      String(candidate.ipr_type).trim().toLocaleLowerCase('id')
  );

  if (!sharedInventorCount && titleSimilarity < 0.4) return 0;

  return (
    inventorSimilarity * 0.6 +
    titleSimilarity * 0.3 +
    (hasSharedType ? 1 : 0) * 0.1
  );
}

const publicationTitleStopWords = new Set([
  'dan', 'dengan', 'dari', 'dalam', 'untuk', 'pada', 'yang', 'the', 'and',
  'for', 'with', 'from', 'in', 'of', 'to', 'a', 'an', 'on', 'by', 'at',
  'studi', 'study', 'analisis', 'analysis', 'pengaruh', 'peran', 'kajian'
]);

function publicationTitleTokens(title) {
  const words = String(title || '')
    .normalize('NFKC')
    .toLocaleLowerCase('id')
    .match(/[\p{L}\p{N}]+/gu) || [];
  return new Set(words.filter((word) => word.length > 2 && !publicationTitleStopWords.has(word)));
}

function getPublicationTopics(publication) {
  const linkedTopics = String(publication.linked_topics || '')
    .split('|||')
    .map((topic) => topic.trim())
    .filter(Boolean);
  return linkedTopics.length
    ? linkedTopics
    : getProjectTopics({ title: publication.title, summary: publication.abstract });
}

function publicationSimilarityScore(target, candidate) {
  const signals = [];
  const targetTopics = new Set(getPublicationTopics(target));
  const candidateTopics = new Set(getPublicationTopics(candidate));
  const targetTitle = publicationTitleTokens(target.title);
  const candidateTitle = publicationTitleTokens(candidate.title);

  if (targetTopics.size) signals.push([jaccardSimilarity(targetTopics, candidateTopics), 0.6]);
  if (targetTitle.size) signals.push([jaccardSimilarity(targetTitle, candidateTitle), 0.4]);
  if (!signals.length) return 0;

  const totalWeight = signals.reduce((sum, [, weight]) => sum + weight, 0);
  return signals.reduce((sum, [score, weight]) => sum + score * weight, 0) / totalWeight;
}

// 1. Endpoint untuk mengambil daftar researchers (dengan opsional pencarian)
app.get('/researchers', async (req, res) => {
  try {
    const searchQuery = req.query.search || '';
    const sdgNumber = parseSdgNumber(req.query.sdg);
    if (sdgNumber === null) {
      return res.status(400).json({ error: "Parameter sdg harus berupa angka 1 sampai 17" });
    }

    let query = `SELECT r.* FROM researchers r`;
    const conditions = [];
    const queryParams = [];

    if (searchQuery.trim() !== '') {
      conditions.push(`(r.full_name LIKE ? OR r.sinta_id LIKE ?)`);
      queryParams.push(`%${searchQuery}%`, `%${searchQuery}%`);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    const [rows] = await pool.query(query, queryParams);
    const data = await getResearcherMetrics(rows);
    res.json({
      data: sdgNumber === undefined
        ? data
        : data.filter((researcher) => researcher.sdg_numbers.includes(sdgNumber))
    });
  } catch (err) {
    console.error("Database error (researchers):", err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('Database error (health check):', error);
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

const SINTA_AFFILIATION_URL = process.env.SINTA_AFFILIATION_URL || 'https://sinta.kemdiktisaintek.go.id/affiliations/profile/402';
const SINTA_AFFILIATION_FALLBACK_SCORE = Number(process.env.SINTA_AFFILIATION_SCORE || 673903);
const SINTA_AFFILIATION_FALLBACK_3YR = 253318;
const SINTA_SCORE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

let officialSintaCache = null;
let officialSintaInflight = null;

function parseSintaInteger(value) {
  const digits = String(value || '').replace(/[^\d]/g, '');
  if (!digits) return null;
  const parsed = Number(digits);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

async function getOfficialUnibSintaScore() {
  if (officialSintaCache && (Date.now() - officialSintaCache.fetchedAt) < SINTA_SCORE_CACHE_TTL_MS) {
    return officialSintaCache.value;
  }
  if (officialSintaInflight) return officialSintaInflight;

  officialSintaInflight = (async () => {
    try {
      const response = await fetch(SINTA_AFFILIATION_URL, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; UNIBScholar/1.0)' },
        signal: AbortSignal.timeout(4000)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = await response.text();
      let overall = null;
      let threeYear = null;
      const matches = html.matchAll(/<div[^>]*class="pr-num"[^>]*>([\s\S]*?)<\/div>\s*<div[^>]*class="pr-txt"[^>]*>([\s\S]*?)<\/div>/gi);
      for (const match of matches) {
        const label = match[2].replace(/<[^>]+>/g, '').trim();
        const num = parseSintaInteger(match[1].replace(/<[^>]+>/g, ''));
        if (/^SINTA Score Overall$/i.test(label) && num) overall = num;
        else if (/^SINTA Score 3Yr$/i.test(label) && num) threeYear = num;
      }
      if (!overall) throw new Error('SINTA Score Overall metric not found in response HTML');

      const value = {
        overall,
        threeYear: threeYear ?? SINTA_AFFILIATION_FALLBACK_3YR,
        source: 'sinta_official'
      };
      officialSintaCache = { value, fetchedAt: Date.now() };
      return value;
    } catch (err) {
      if (officialSintaCache) return officialSintaCache.value;
      return {
        overall: Number.isFinite(SINTA_AFFILIATION_FALLBACK_SCORE) && SINTA_AFFILIATION_FALLBACK_SCORE > 0
          ? SINTA_AFFILIATION_FALLBACK_SCORE
          : 673903,
        threeYear: SINTA_AFFILIATION_FALLBACK_3YR,
        source: 'sinta_fallback'
      };
    } finally {
      officialSintaInflight = null;
    }
  })();

  return officialSintaInflight;
}

app.get('/home/summary', async (req, res) => {
  try {
    const reportYear = new Date().getFullYear();
    const [[summaryRows], [projectRows], [dashboardRows], [projectColumns], officialSinta] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*) FROM researchers) AS researcher_count,
          (SELECT COALESCE(SUM(sinta_score), 0) FROM researchers) AS sinta_score_total,
          (SELECT COUNT(*) FROM publications) AS publication_count
      `),
      pool.query(`SELECT COUNT(*) AS project_count FROM (${projectFeedQuery}) activity`),
      pool.query(`
        SELECT
          (SELECT COUNT(*) FROM publications
           WHERE status = 'published' AND publication_date >= ? AND publication_date < ?) AS publications_in_year,
          (SELECT COUNT(*) FROM projects WHERE project_status = 'ongoing') AS active_grant_count
      `, [`${reportYear}-01-01`, `${reportYear + 1}-01-01`]),
      pool.query(`
       SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'projects'
         AND COLUMN_NAME IN ('budget_idr', 'budget_usd')
      `),
      getOfficialUnibSintaScore()
    ]);
    const summary = summaryRows[0];
    const dashboard = dashboardRows[0];
    const budgetColumns = new Set(projectColumns.map((column) => column.COLUMN_NAME));
    const budgetDataAvailable = budgetColumns.has('budget_idr') && budgetColumns.has('budget_usd');
    const budgetRows = budgetDataAvailable
      ? (await pool.query(`
       SELECT
         COALESCE(SUM(budget_idr), 0) AS allocated_funds_idr,
         COALESCE(SUM(budget_usd), 0) AS allocated_funds_usd
       FROM projects
       WHERE project_status = 'ongoing'
      `))[0]
      : null;

    res.json({
      data: {
        researcher_count: Number(summary.researcher_count),
        sinta_score_total: officialSinta.overall,
        sinta_score_3yr: officialSinta.threeYear,
        sinta_score_source: officialSinta.source,
        sinta_score_researchers_sum: Number(summary.sinta_score_total),
        publication_count: Number(summary.publication_count),
        project_count: Number(projectRows[0].project_count),
        dashboard: {
          total_researchers: Number(summary.researcher_count),
          publication_year: reportYear,
          publications_in_year: Number(dashboard.publications_in_year),
          active_grant_count: Number(dashboard.active_grant_count),
          allocated_funds_idr: budgetRows ? Number(budgetRows[0].allocated_funds_idr) : null,
          allocated_funds_usd: budgetRows ? Number(budgetRows[0].allocated_funds_usd) : null,
          budget_data_available: budgetDataAvailable
        }
      }
    });
  } catch (err) {
    console.error('Database error (home summary):', err);
    res.status(500).json({ error: 'Gagal memuat ringkasan statistik.' });
  }
});

// Daftar SDG untuk filter, termasuk jumlah publikasi dan peneliti terkait.
app.get('/sdgs', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.id, s.sdg_number, s.title, s.logo_slug,
              COUNT(DISTINCT p.id) AS publication_count,
              COUNT(DISTINCT pr.researcher_id) AS researcher_count
       FROM sdgs s
       LEFT JOIN publication_sdgs ps ON ps.sdg_id = s.id
       LEFT JOIN publications p ON p.id = ps.publication_id
       LEFT JOIN publication_researchers pr ON pr.publication_id = p.id
       GROUP BY s.id, s.sdg_number, s.title, s.logo_slug
       ORDER BY s.sdg_number`
    );

    res.json({ data: rows });
  } catch (err) {
    console.error("Database error (SDGs):", err);
    res.status(500).json({ error: err.message });
  }
});

const collaborationNetworkPrefix = '/collaboration-network';
const collaborationNetworkServiceUrl =
  process.env.COLLABORATION_NETWORK_SERVICE_URL || 'http://127.0.0.1:8768';

app.get('/researchers/collaboration-network', (req, res, next) => {
  if (req.path.endsWith('/')) {
    return next();
  }
  const query = req.originalUrl.slice(req.path.length);
  return res.redirect(308, `${req.path}/${query}`);
});

const collaborationNetworkProxy = async (req, res) => {
  if (req.method !== 'GET') {
    res.set('Allow', 'GET');
    return res.status(405).json({ error: 'Metode hanya mendukung GET.' });
  }

  const servicePath = req.originalUrl.slice(req.baseUrl.length) || '/';
  const serviceRoute = servicePath.split('?')[0];
  const isApiRoute = /^\/api\/(health|catalog|researcher-mappings|network|path|evidence)$/.test(serviceRoute);
  const isWebAsset = ['/', '/app.js', '/style.css'].includes(serviceRoute);
  if (!isApiRoute && !isWebAsset) {
    return res.status(404).json({ error: 'Endpoint model relasi/network tidak ditemukan.' });
  }

  try {
    const serviceResponse = await fetch(
      new URL(servicePath, collaborationNetworkServiceUrl),
      { signal: AbortSignal.timeout(30000) }
    );
    let body = await serviceResponse.text();
    if (serviceRoute === '/') {
      body = body
        .replace('href="/style.css"', 'href="/researchers/collaboration-network/style.css"')
        .replace('href="/" aria-label="UNIB Scholar"', 'href="/researchers" aria-label="UNIB Scholar"')
        .replace(/src="\/app\.js(\?[^"]*)?"/, 'src="/researchers/collaboration-network/app.js$1"');
    } else if (serviceRoute === '/app.js') {
      body = body.replaceAll('/api/', '/researchers/collaboration-network/api/');
    }
    const contentType = serviceResponse.headers.get('content-type');
    if (contentType) {
      res.set('Content-Type', contentType);
    }
    const cacheControl = serviceResponse.headers.get('cache-control');
    if (cacheControl) {
      res.set('Cache-Control', cacheControl);
    }
    return res.status(serviceResponse.status).send(body);
  } catch (err) {
    console.error('Collaboration network service error:', err);
    return res.status(503).json({ error: 'Layanan model relasi/network tidak tersedia.' });
  }
};

app.use('/researchers/collaboration-network', collaborationNetworkProxy);
app.use(collaborationNetworkPrefix, collaborationNetworkProxy);

const similarityModelServiceUrl =
  process.env.SIMILARITY_MODEL_SERVICE_URL || 'http://127.0.0.1:8769';

function normalizeSimilarityTitle(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function fetchSimilarityRecommendations(payload, timeoutMs = 4000) {
  try {
    const response = await fetch(
      new URL('/recommend', similarityModelServiceUrl),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      }
    );
    if (!response.ok) return null;
    const data = await response.json();
    return Array.isArray(data?.recommendations) ? data : null;
  } catch {
    return null;
  }
}

app.get('/api/similarity/health', async (_req, res) => {
  try {
    const response = await fetch(
      new URL('/health', similarityModelServiceUrl),
      { signal: AbortSignal.timeout(4000) }
    );
    const body = await response.text();
    const contentType = response.headers.get('content-type');
    if (contentType) res.set('Content-Type', contentType);
    return res.status(response.status).send(body);
  } catch (err) {
    console.error('Similarity model health error:', err);
    return res.status(503).json({ error: 'Layanan model similarity v11 tidak tersedia.' });
  }
});

app.post('/api/similarity/recommend', async (req, res) => {
  try {
    const response = await fetch(
      new URL('/recommend', similarityModelServiceUrl),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body ?? {}),
        signal: AbortSignal.timeout(8000),
      }
    );
    const body = await response.text();
    const contentType = response.headers.get('content-type');
    if (contentType) res.set('Content-Type', contentType);
    return res.status(response.status).send(body);
  } catch (err) {
    console.error('Similarity model recommend error:', err);
    return res.status(503).json({ error: 'Layanan model similarity v11 tidak tersedia.' });
  }
});

const sdgModelServiceUrl =
  process.env.SDG_MODEL_SERVICE_URL || 'http://127.0.0.1:8770';

app.get('/api/sdg-model/health', async (_req, res) => {
  try {
    const response = await fetch(
      new URL('/health', sdgModelServiceUrl),
      { signal: AbortSignal.timeout(4000) }
    );
    const body = await response.text();
    const contentType = response.headers.get('content-type');
    if (contentType) res.set('Content-Type', contentType);
    return res.status(response.status).send(body);
  } catch (err) {
    console.error('SDG model health error:', err);
    return res.status(503).json({ error: 'Layanan model kandidat SDG tidak tersedia.' });
  }
});

app.post('/api/sdg-model/predict', async (req, res) => {
  try {
    const response = await fetch(
      new URL('/predict', sdgModelServiceUrl),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body ?? {}),
        signal: AbortSignal.timeout(8000),
      }
    );
    const body = await response.text();
    const contentType = response.headers.get('content-type');
    if (contentType) res.set('Content-Type', contentType);
    return res.status(response.status).send(body);
  } catch (err) {
    console.error('SDG model predict error:', err);
    return res.status(503).json({ error: 'Layanan model kandidat SDG tidak tersedia.' });
  }
});

// SDG yang terhubung ke setiap publikasi melalui tabel relasi.
app.get('/publication-sdgs', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT ps.publication_id, s.sdg_number, s.title
       FROM publication_sdgs ps
       INNER JOIN sdgs s ON s.id = ps.sdg_id
       ORDER BY s.sdg_number, ps.publication_id`
    );

    res.json({ data: rows });
  } catch (err) {
    console.error("Database error (publication SDGs):", err);
    res.status(500).json({ error: err.message });
  }
});

// Endpoint kontak dosen dari workbook UNIB; nama yang tidak unik tidak dipetakan.
app.get('/researchers/:id/contact', async (req, res) => {
  try {
    const researcherId = req.params.id;
    const [researchers] = await pool.query(
      'SELECT id, full_name, email FROM researchers WHERE id = ? OR sinta_id = ?',
      [researcherId, researcherId]
    );

    if (researchers.length === 0) {
      return res.status(404).json({ error: 'Peneliti tidak ditemukan.' });
    }

    const dbEmail = String(researchers[0].email ?? '').trim();
    const researcherName = normalizeLecturerName(researchers[0].full_name);
    let matchingLecturers = [];
    try {
      matchingLecturers = (await getLecturerRoster()).filter(
        (lecturer) => normalizeLecturerName(lecturer.name) === researcherName
      );
    } catch (rosterErr) {
      if (!dbEmail) throw rosterErr;
    }

    if (matchingLecturers.length === 1) {
      const lecturer = matchingLecturers[0];
      return res.json({
        data: {
          nip: lecturer.nip || null,
          name: lecturer.name,
          email: dbEmail || lecturer.email || null,
          unit: lecturer.unit || null
        }
      });
    }

    if (dbEmail) {
      return res.json({
        data: {
          nip: null,
          name: researchers[0].full_name,
          email: dbEmail,
          unit: null
        }
      });
    }

    if (matchingLecturers.length === 0) {
      return res.status(404).json({ error: 'Kontak dosen tidak ditemukan pada data UNIB.' });
    }
    return res.status(409).json({ error: 'Nama dosen cocok dengan beberapa kontak; email tidak dapat dipastikan.' });
  } catch (err) {
    console.error('Database error (researcher contact):', err);
    res.status(500).json({ error: err.message });
  }
});

// Endpoint untuk mengambil detail satu peneliti berdasarkan ID / SINTA ID
app.get('/researchers/:id', async (req, res) => {
  try {
    const researcherId = req.params.id;
    const [rows] = await pool.query(`SELECT * FROM researchers WHERE id = ? OR sinta_id = ?`, [researcherId, researcherId]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: "Peneliti tidak ditemukan" });
    }

    const [publications] = await pool.query(
      `SELECT p.id, p.title, p.publication_date, p.journal_or_publisher,
              p.citation_count, p.doi, p.source, p.external_url, p.quartile
       FROM publications p
       INNER JOIN publication_researchers pr ON pr.publication_id = p.id
       WHERE pr.researcher_id = ?
       ORDER BY p.publication_date DESC, p.title`,
      [rows[0].id]
    );
    const [researcher] = await getResearcherMetrics(rows);
    const publicationCounts = {
      manual: 0,
      scopus: 0,
      wos: 0,
      sinta: 0,
      scholar: 0,
      national_node: 0
    };
    for (const publication of publications) {
      publicationCounts[publication.source] += 1;
    }

    res.json({
      data: {
        ...researcher,
        publications,
        publication_counts: publicationCounts
      }
    });
  } catch (err) {
    console.error("Database error (researcher detail):", err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/researchers/:id/collaboration-network', async (req, res) => {
  try {
    const minWeightValue = String(req.query.min_weight || '1').trim();
    const maxNodesValue = String(req.query.max_nodes || '100').trim();
    const scope = String(req.query.scope || 'internal').trim().toLowerCase();
    if (scope !== 'internal' && scope !== 'external') {
      return res.status(400).json({ error: 'scope harus bernilai internal atau external.' });
    }
    if (!/^[1-9]\d*$/.test(minWeightValue) || !/^[1-9]\d*$/.test(maxNodesValue)) {
      return res.status(400).json({ error: 'min_weight dan max_nodes harus berupa bilangan bulat positif.' });
    }
    const minWeight = Number(minWeightValue);
    const maxNodes = Number(maxNodesValue);
    if (!Number.isSafeInteger(minWeight) || !Number.isSafeInteger(maxNodes) || maxNodes > 500) {
      return res.status(400).json({ error: 'min_weight atau max_nodes di luar batas yang diizinkan.' });
    }

    const profile = await loadResearcherPublicationNetwork(req.params.id);
    if (!profile) {
      return res.status(404).json({ error: 'Peneliti tidak ditemukan.' });
    }

    const buildNetworkResponse = (collaborators, toNode) => {
      const totalNodes = collaborators.length + 1;
      const focalNodeId = `portal-researcher:${profile.targetId}`;
      const focalDegree = collaborators.length;
      const focalStrength = collaborators.reduce((total, entry) => total + entry.workIds.size, 0);
      const nodes = [
        {
          id: focalNodeId,
          portal_researcher_id: profile.targetId,
          label: profile.target.full_name,
          type: 'author',
          affiliation_scope: 'internal',
          is_focal: true,
          degree: focalDegree,
          strength: focalStrength,
          degree_centrality: totalNodes > 1 ? focalDegree / (totalNodes - 1) : 0,
          work_count: profile.publications.length,
          faculty: profile.target.department || '',
          department: profile.target.department || '',
          identity_status: 'portal_researcher_profile',
          identity_scope: 'portal_profile_id',
          identity_evidence: 'researcher_profile_id',
          matched_byline_labels: [],
          component: 1,
          hop: 0,
        },
        ...collaborators.map((entry) => toNode(entry, totalNodes)),
      ];
      const edges = collaborators.map((entry) => ({
        source: focalNodeId,
        target: entry.nodeId,
        weight: entry.workIds.size,
        distance: 1 / entry.workIds.size,
        work_ids: [...entry.workIds].sort().map((workId) => `portal-publication:${workId}`),
        is_focal: true,
        evidence_status: 'candidate',
      }));
      return { nodes, edges, totalNodes };
    };

    let selectedCollaborators = [];
    let eligibleCount = 0;
    let nodes = [];
    let edges = [];
    let collaborationPublicationCount = 0;

    if (scope === 'external') {
      const workIdsByExternal = new Map();
      const displayNameByExternal = new Map();
      for (const publication of profile.publications) {
        for (const [extKey, extLabel] of publication.external_authors || []) {
          if (!workIdsByExternal.has(extKey)) workIdsByExternal.set(extKey, new Set());
          workIdsByExternal.get(extKey).add(String(publication.id));
          const existing = displayNameByExternal.get(extKey);
          if (!existing || extLabel.length > existing.length) {
            displayNameByExternal.set(extKey, extLabel);
          }
        }
      }
      const eligibleExternal = [...workIdsByExternal]
        .map(([externalKey, workIds]) => ({
          externalKey,
          nodeId: `external-author:${externalKey}`,
          label: displayNameByExternal.get(externalKey) || externalKey,
          workIds,
        }))
        .filter((entry) => entry.workIds.size >= minWeight)
        .sort((left, right) =>
          right.workIds.size - left.workIds.size ||
          left.label.localeCompare(right.label, 'id')
        );
      eligibleCount = eligibleExternal.length;
      selectedCollaborators = eligibleExternal.slice(0, Math.max(0, maxNodes - 1));
      collaborationPublicationCount = new Set(
        [...workIdsByExternal.values()].flatMap((workIds) => [...workIds])
      ).size;

      ({ nodes, edges } = buildNetworkResponse(selectedCollaborators, (entry, totalNodes) => ({
        id: entry.nodeId,
        external_key: entry.externalKey,
        label: entry.label,
        type: 'author',
        affiliation_scope: 'external',
        is_focal: false,
        degree: 1,
        strength: entry.workIds.size,
        degree_centrality: totalNodes > 1 ? 1 / (totalNodes - 1) : 0,
        work_count: entry.workIds.size,
        faculty: 'Eksternal UNIB',
        department: 'Kolaborator Eksternal (di luar UNIB)',
        identity_status: 'external_byline_collaborator',
        identity_scope: 'external_publication_candidate',
        identity_evidence: 'byline_non_unib',
        matched_byline_labels: [entry.label],
        component: 1,
        hop: 1,
      })));
    } else {
      const workIdsByCollaborator = new Map();
      for (const publication of profile.publications) {
        const authorIds = [...publication.authors.keys()];
        if (!authorIds.includes(profile.targetId)) continue;
        for (const authorId of authorIds) {
          if (authorId === profile.targetId) continue;
          if (!workIdsByCollaborator.has(authorId)) {
            workIdsByCollaborator.set(authorId, new Set());
          }
          workIdsByCollaborator.get(authorId).add(String(publication.id));
        }
      }

      const eligibleInternal = [...workIdsByCollaborator]
        .map(([researcherId, workIds]) => ({
          researcherId,
          nodeId: `portal-researcher:${researcherId}`,
          workIds,
          researcher: profile.researchersById.get(researcherId),
        }))
        .filter((entry) => entry.researcher && entry.workIds.size >= minWeight)
        .sort((left, right) =>
          right.workIds.size - left.workIds.size ||
          left.researcher.full_name.localeCompare(right.researcher.full_name, 'id')
        );
      eligibleCount = eligibleInternal.length;
      selectedCollaborators = eligibleInternal.slice(0, Math.max(0, maxNodes - 1));
      collaborationPublicationCount = new Set(
        [...workIdsByCollaborator.values()].flatMap((workIds) => [...workIds])
      ).size;

      ({ nodes, edges } = buildNetworkResponse(selectedCollaborators, (entry, totalNodes) => {
        const bases = new Set();
        const matchedLabels = new Set();
        for (const publication of profile.publications) {
          const evidence = publication.authors.get(entry.researcherId);
          if (!evidence) continue;
          for (const item of evidence.bases) bases.add(item);
          for (const label of evidence.labels) matchedLabels.add(label);
        }
        return {
          id: entry.nodeId,
          portal_researcher_id: entry.researcherId,
          label: entry.researcher.full_name,
          type: 'author',
          affiliation_scope: 'internal',
          is_focal: false,
          degree: 1,
          strength: entry.workIds.size,
          degree_centrality: totalNodes > 1 ? 1 / (totalNodes - 1) : 0,
          work_count: entry.workIds.size,
          faculty: entry.researcher.department || '',
          department: entry.researcher.department || '',
          identity_status: bases.has('publication_researchers')
            ? 'verified_portal_researcher'
            : 'unique_portal_alias_candidate',
          identity_scope: 'portal_publication_candidate',
          identity_evidence: [...bases].sort().join(','),
          matched_byline_labels: [...matchedLabels].sort(),
          component: 1,
          hop: 1,
        };
      }));
    }

    const totalNodes = selectedCollaborators.length + 1;
    res.json({
      level: 'author',
      focal_id: `portal-researcher:${profile.targetId}`,
      nodes,
      edges,
      displayed_nodes: nodes.length,
      displayed_edges: edges.length,
      eligible_nodes: eligibleCount + 1,
      truncated: selectedCollaborators.length < eligibleCount,
      stats: {
        nodes: nodes.length,
        edges: edges.length,
        components: 1,
        isolates: edges.length ? 0 : 1,
        density: totalNodes > 1 ? (2 * edges.length) / (totalNodes * (totalNodes - 1)) : 0
      },
      filters: { evidence_scope: 'candidate', min_weight: minWeight, scope },
      metadata: {
        provisional: true,
        scope,
        source: 'portal_publication_byline_aliases',
        researcher_id: profile.targetId,
        researcher_name: profile.target.full_name,
        publication_count: profile.publications.length,
        publication_record_count: profile.publications.reduce(
          (total, publication) => total + publication.source_publications.length,
          0
        ),
        collaboration_publication_count: collaborationPublicationCount,
        matching_method: scope === 'external' ? 'non_unib_byline_collaborator' : 'unique_exact_portal_alias',
        relationships_verified: false
      },
      warnings: scope === 'external'
        ? [
            'Kolaborator eksternal diturunkan dari penulis pendamping pada publikasi profil yang tidak tercatat sebagai dosen Universitas Bengkulu.',
            'Variasi penulisan nama penulis eksternal pada metadata publikasi dikelompokkan berdasarkan nama/inisial dan bersifat kandidat.'
          ]
        : [
            'Jejaring kandidat dihitung dari relasi publikasi portal dan alias byline yang cocok unik dengan profil peneliti.',
            'Nama byline ambigu atau tidak cocok tidak dipetakan; relasi ini belum terverifikasi.'
          ]
    });
  } catch (error) {
    console.error('Database error (researcher collaboration network):', error);
    res.status(500).json({ error: 'Gagal membentuk jejaring kolaborasi peneliti.' });
  }
});

app.get('/researchers/:id/collaboration-network/evidence', async (req, res) => {
  try {
    const coauthorId = String(req.query.coauthor_id || '').trim();
    const externalKey = String(req.query.external_key || '').trim();
    if (!coauthorId && !externalKey) {
      return res.status(400).json({ error: 'coauthor_id atau external_key wajib diisi.' });
    }
    if (coauthorId && !/^[1-9]\d*$/.test(coauthorId)) {
      return res.status(400).json({ error: 'coauthor_id harus berupa ID peneliti positif.' });
    }
    const profile = await loadResearcherPublicationNetwork(req.params.id);
    if (!profile) {
      return res.status(404).json({ error: 'Peneliti tidak ditemukan.' });
    }

    let matchingPublications = [];
    let getMatchSummary;

    if (externalKey) {
      matchingPublications = profile.publications.filter(
        (publication) =>
          publication.authors.has(profile.targetId) &&
          publication.external_authors?.has(externalKey)
      );
      getMatchSummary = (sourceRecord) => {
        const extLabel = sourceRecord.external_authors?.get(externalKey) || externalKey;
        return `${extLabel} tercatat sebagai kolaborator eksternal pada byline publikasi bersama ${profile.target.full_name}`;
      };
    } else {
      if (coauthorId === profile.targetId) {
        return res.status(400).json({ error: 'coauthor_id harus berbeda dari ID peneliti profil.' });
      }
      const coauthor = profile.researchersById.get(coauthorId);
      if (!coauthor) {
        return res.status(404).json({ error: 'Profil kolaborator tidak ditemukan.' });
      }
      matchingPublications = profile.publications.filter(
        (publication) =>
          publication.authors.has(profile.targetId) &&
          publication.authors.has(coauthorId)
      );
      getMatchSummary = (sourceRecord) =>
        [profile.targetId, coauthorId]
          .map((researcherId) => {
            const researcher = profile.researchersById.get(researcherId);
            const match = sourceRecord.authors.get(researcherId);
            const bylineLabels = [...(match?.labels || [])];
            if (match?.bases.has('unique_byline_alias') && bylineLabels.length) {
              return `${bylineLabels.join(', ')} cocok unik dengan profil ${researcher.full_name}`;
            }
            return `${researcher.full_name} terhubung melalui relasi publication_researchers`;
          })
          .join('; ');
    }

    const uniqueValues = (values) => [...new Set(values.filter(Boolean))];
    const works = matchingPublications
      .map((publication) => {
        const sourceRecords = publication.source_publications
          .filter((sourceRecord) =>
            externalKey
              ? sourceRecord.authors.has(profile.targetId) && sourceRecord.external_authors?.has(externalKey)
              : sourceRecord.authors.has(profile.targetId) && sourceRecord.authors.has(coauthorId)
          )
          .map((sourceRecord) => ({
            publication_id: sourceRecord.id,
            source: sourceRecord.source || '',
            external_url: sourceRecord.external_url || '',
            review_status: sourceRecord.review_status || '',
            raw_authors: sourceRecord.authors_text || '',
            author_match_evidence: getMatchSummary(sourceRecord),
          }));
        return {
          work_id: `portal-publication:${publication.id}`,
          title: publication.title || `Publikasi ${publication.id}`,
          year: publication.publication_year || null,
          kind: 'publication',
          source: uniqueValues(sourceRecords.map((record) => record.source)).join(' | '),
          doi: publication.doi || '',
          raw_authors: uniqueValues(sourceRecords.map((record) => record.raw_authors)).join(' | '),
          review_status: uniqueValues(sourceRecords.map((record) => record.review_status)).join(' | '),
          external_url: sourceRecords.find((record) => record.external_url)?.external_url || '',
          authorship_evidence: `Relasi kandidat dari publikasi portal ${publication.id}.`,
          author_match_evidence: uniqueValues(
            sourceRecords.map((record) => record.author_match_evidence)
          ).join(' | '),
          source_record_count: sourceRecords.length,
          source_records: sourceRecords
        };
      })
      .sort((left, right) =>
        String(right.year || '').localeCompare(String(left.year || '')) ||
        left.title.localeCompare(right.title, 'id')
      );
    if (!works.length) {
      return res.status(404).json({ error: 'Tidak ditemukan publikasi bersama yang mendukung relasi ini.' });
    }
    res.json({ weight: works.length, works });
  } catch (error) {
    console.error('Database error (researcher collaboration evidence):', error);
    res.status(500).json({ error: 'Gagal mengambil bukti kolaborasi peneliti.' });
  }
});

app.get('/researchers/:id/similar', async (req, res) => {
  try {
    const researcherId = req.params.id;
    const [targetRows] = await pool.query(
      `SELECT id
       FROM researchers
       WHERE id = ? OR sinta_id = ?
       LIMIT 1`,
      [researcherId, researcherId]
    );
    if (!targetRows.length) {
      return res.status(404).json({ error: 'Peneliti tidak ditemukan.' });
    }

    const targetId = Number(targetRows[0].id);
    const [
      [projectRows],
      [projectResearcherRows],
      [researcherRows],
      [publicationRelationRows],
      [publicationRows]
    ] = await Promise.all([
      pool.query(
        `SELECT activity.source_type, activity.source_id, activity.leader_name, activity.members
         FROM (${projectFeedQuery}) activity`
      ),
      pool.query(
        `SELECT 'research' AS source_type, research_record_id AS source_id, researcher_id
         FROM research_record_researchers
         UNION ALL
         SELECT 'community_service' AS source_type, community_service_id AS source_id, researcher_id
         FROM community_service_researchers`
      ),
      pool.query(
        `SELECT id, full_name, sinta_id, department, institution,
                h_index, scopus_h_index, google_scholar_h_index
         FROM researchers
         WHERE full_name IS NOT NULL AND full_name <> ''`
      ),
      pool.query(
        `SELECT publication_id, researcher_id
         FROM publication_researchers`
      ),
      pool.query(
        `SELECT id AS publication_id, authors_text
         FROM publications
         WHERE authors_text IS NOT NULL
           AND TRIM(authors_text) <> ''`
      )
    ]);

    const collaborationIndex = buildProjectCollaborationIndex(
      projectRows,
      researcherRows,
      projectResearcherRows
    );
    const sharedWorkByResearcher = new Map();
    const getMetrics = (candidateId) => {
      if (!sharedWorkByResearcher.has(candidateId)) {
        sharedWorkByResearcher.set(candidateId, {
          shared_projects: 0,
          shared_publications: 0
        });
      }
      return sharedWorkByResearcher.get(candidateId);
    };

    const publicationResearchersById = new Map();
    const addPublicationResearcher = (publicationId, researcherId) => {
      const normalizedPublicationId = String(publicationId);
      if (!publicationResearchersById.has(normalizedPublicationId)) {
        publicationResearchersById.set(normalizedPublicationId, new Set());
      }
      publicationResearchersById.get(normalizedPublicationId).add(String(researcherId));
    };
    for (const link of publicationRelationRows) {
      addPublicationResearcher(link.publication_id, link.researcher_id);
    }

    const researcherIdsByAuthorAlias = buildPublicationAuthorIndex(researcherRows);
    for (const publication of publicationRows) {
      const authors = String(publication.authors_text || '').split(/[;,|\r\n]+/);
      for (const author of authors) {
        const researcherId = researcherIdsByAuthorAlias.get(
          normalizePublicationAuthorLabel(author)
        );
        if (researcherId) addPublicationResearcher(publication.publication_id, researcherId);
      }
    }

    const sharedPublicationIdsByResearcher = new Map();
    const addSharedPublication = (candidateId, publicationId) => {
      const normalizedCandidateId = String(candidateId);
      if (normalizedCandidateId === String(targetId)) return;
      if (!sharedPublicationIdsByResearcher.has(normalizedCandidateId)) {
        sharedPublicationIdsByResearcher.set(normalizedCandidateId, new Set());
      }
      sharedPublicationIdsByResearcher.get(normalizedCandidateId).add(String(publicationId));
    };
    const publicationCountsByResearcher = new Map();
    for (const [publicationId, publicationResearchers] of publicationResearchersById) {
      for (const researcherId of publicationResearchers) {
        publicationCountsByResearcher.set(
          researcherId,
          (publicationCountsByResearcher.get(researcherId) || 0) + 1
        );
        if (researcherId === String(targetId)) {
          for (const candidateId of publicationResearchers) {
            addSharedPublication(candidateId, publicationId);
          }
        }
      }
    }
    for (const [candidateId, publicationIds] of sharedPublicationIdsByResearcher) {
      getMetrics(candidateId).shared_publications = publicationIds.size;
    }

    const targetProjectIds = collaborationIndex.projectsByResearcher.get(String(targetId)) || new Set();
    for (const projectId of targetProjectIds) {
      const projectResearchers = collaborationIndex.researchersByProject.get(projectId) || new Set();
      for (const candidateId of projectResearchers) {
        if (candidateId === String(targetId)) continue;
        getMetrics(candidateId).shared_projects += 1;
      }
    }

    const researchersById = new Map(
      researcherRows.map((researcher) => [String(researcher.id), researcher])
    );
    const targetProjectCount = targetProjectIds.size;
    const targetPublicationCount = publicationCountsByResearcher.get(String(targetId)) || 0;
    const similarityDimensions = [
      targetProjectCount > 0 ? 'projects' : null,
      targetPublicationCount > 0 ? 'publications' : null
    ].filter(Boolean);
    const data = [...sharedWorkByResearcher]
      .map(([candidateId, metrics]) => {
        const researcher = researchersById.get(candidateId);
        if (!researcher) return null;

        const candidateProjectCount =
          collaborationIndex.projectsByResearcher.get(candidateId)?.size || 0;
        const candidatePublicationCount = publicationCountsByResearcher.get(candidateId) || 0;
        const similarityScore = similarityDimensions.reduce((total, dimension) => {
          if (dimension === 'projects') {
            return total + metrics.shared_projects / targetProjectCount;
          }
          return total + metrics.shared_publications / targetPublicationCount;
        }, 0);

        return {
          ...researcher,
          ...metrics,
          publications_count: candidatePublicationCount,
          projects_count: candidateProjectCount,
          similarity_percent: Math.round(
            (similarityDimensions.length ? similarityScore / similarityDimensions.length : 0) * 100
          )
        };
      })
      .filter(Boolean)
      .sort((left, right) =>
        right.similarity_percent - left.similarity_percent ||
        (right.shared_projects + right.shared_publications) -
          (left.shared_projects + left.shared_publications) ||
        right.shared_publications - left.shared_publications ||
        right.shared_projects - left.shared_projects ||
        left.full_name.localeCompare(right.full_name)
      )
      .slice(0, 6);

    res.json({ data });
  } catch (error) {
    console.error('Database error (similar researchers):', error);
    res.status(500).json({ error: 'Gagal mengambil peneliti serupa.' });
  }
});

// 3. Endpoint untuk mengambil data publications (dengan dukungan pencarian)
app.get('/publications', async (req, res) => {
  try {
    const searchQuery = req.query.search || '';
    const sdgNumber = parseSdgNumber(req.query.sdg);
    if (sdgNumber === null) {
      return res.status(400).json({ error: "Parameter sdg harus berupa angka 1 sampai 17" });
    }

    let query = `SELECT p.* FROM publications p`;
    const conditions = [];
    const queryParams = [];

    if (searchQuery.trim() !== '') {
      conditions.push(`(p.title LIKE ? OR p.abstract LIKE ?)`);
      queryParams.push(`%${searchQuery}%`, `%${searchQuery}%`);
    }

    if (sdgNumber !== undefined) {
      conditions.push(
        `EXISTS (
          SELECT 1
          FROM publication_sdgs ps
          INNER JOIN sdgs s ON s.id = ps.sdg_id
          WHERE ps.publication_id = p.id AND s.sdg_number = ?
        )`
      );
      queryParams.push(sdgNumber);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    const [rows] = await pool.query(query, queryParams);
    const data = rows.map((publication) => ({
      ...publication,
      topic: getProjectTopics({
        title: publication.title,
        summary: publication.abstract
      })[0] || null
    }));
    res.json({ data });
  } catch (err) {
    console.error("Database error (publications):", err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/publications/:id/similar', async (req, res) => {
  const publicationId = String(req.params.id || '');
  if (!/^[1-9]\d*$/.test(publicationId)) {
    return res.status(400).json({ error: 'ID publikasi tidak valid.' });
  }

  const withTopics = `
    SELECT p.*,
      (SELECT GROUP_CONCAT(t.name ORDER BY t.name SEPARATOR '|||')
       FROM publication_topics pt
       INNER JOIN topics t ON t.id = pt.topic_id
       WHERE pt.publication_id = p.id) AS linked_topics
    FROM publications p
  `;

  try {
    const [targetRows] = await pool.query(`${withTopics} WHERE p.id = ? LIMIT 1`, [publicationId]);
    if (!targetRows.length) {
      return res.status(404).json({ error: 'Publikasi tidak ditemukan.' });
    }

    const target = targetRows[0];
    const targetTopics = getPublicationTopics(target);
    const modelResult = await fetchSimilarityRecommendations({
      query: {
        title: target.title,
        research_topic: targetTopics[0] || '',
        keywords: targetTopics.join(', '),
      },
      item_type: 'publication',
      top_k: 25,
    });

    const selected = [];
    const selectedIds = new Set([Number(target.id)]);
    let modelUsed = false;

    if (modelResult?.recommendations?.length) {
      const rawTitles = [
        ...new Set(
          modelResult.recommendations
            .map((rec) => String(rec.title || '').trim().toLowerCase())
            .filter(Boolean)
        ),
      ];
      if (rawTitles.length > 0) {
        const [matchedRows] = await pool.query(
          `${withTopics} WHERE p.id <> ? AND LOWER(TRIM(p.title)) IN (${rawTitles.map(() => '?').join(', ')})`,
          [publicationId, ...rawTitles]
        );
        const rowsByNormTitle = new Map();
        for (const row of matchedRows) {
          const key = normalizeSimilarityTitle(row.title);
          if (!key) continue;
          const list = rowsByNormTitle.get(key) || [];
          list.push(row);
          rowsByNormTitle.set(key, list);
        }

        for (const rec of modelResult.recommendations) {
          if (selected.length >= 4) break;
          const scorePercent = Math.round(Number(rec.similarity_percent) || 0);
          if (scorePercent <= 0) continue;
          const candidates = (rowsByNormTitle.get(normalizeSimilarityTitle(rec.title)) || [])
            .filter((row) => !selectedIds.has(Number(row.id)));
          if (!candidates.length) continue;
          const recYear = Number(rec.year) || null;
          const bestRow = (recYear
            ? candidates.find((row) => {
                const rowYear = row.publication_date ? Number(String(row.publication_date).slice(0, 4)) : null;
                return rowYear === recYear;
              })
            : null) || candidates[0];
          selectedIds.add(Number(bestRow.id));
          selected.push({
            ...bestRow,
            topics: getPublicationTopics(bestRow),
            similarity_percent: Math.max(1, scorePercent),
            shared_terms: Array.isArray(rec.shared_terms) ? rec.shared_terms : [],
            similarity_source: 'unib-content-similarity-11',
          });
          modelUsed = true;
        }
      }
    }

    if (selected.length < 4) {
      const [candidateRows] = await pool.query(`${withTopics} WHERE p.id <> ?`, [publicationId]);
      const fallback = candidateRows
        .filter((candidate) => !selectedIds.has(Number(candidate.id)))
        .map((candidate) => ({
          ...candidate,
          topics: getPublicationTopics(candidate),
          similarity_percent: Math.round(publicationSimilarityScore(target, candidate) * 100),
          similarity_source: 'heuristic',
        }))
        .filter((candidate) => candidate.similarity_percent > 0)
        .sort((left, right) =>
          right.similarity_percent - left.similarity_percent ||
          String(left.title || '').localeCompare(String(right.title || ''))
        )
        .slice(0, 4 - selected.length);
      selected.push(...fallback);
    }

    res.json({
      data: selected.slice(0, 4),
      model: modelUsed ? 'unib-content-similarity-11' : 'heuristic',
      score_note: modelResult?.score_note || null,
    });
  } catch (error) {
    console.error('Database error (similar publications):', error);
    res.status(500).json({ error: 'Gagal mengambil publikasi serupa.' });
  }
});

app.get('/api/faculty-network/catalog', async (req, res) => {
  try {
    const allowed = new Set(['researcher_id']);
    if (Object.keys(req.query).some((key) => !allowed.has(key) || Array.isArray(req.query[key]))) {
      return res.status(400).json({ error: 'Parameter katalog jejaring fakultas tidak dikenal atau berulang.' });
    }

    const departments = [...facultyByDepartment.keys()];
    const [countRows] = await pool.query(
      `SELECT department, COUNT(*) AS profile_count
       FROM researchers
       WHERE department IN (${departments.map(() => '?').join(', ')})
       GROUP BY department`,
      departments
    );
    const profileCounts = new Map(countRows.map((row) => [row.department, Number(row.profile_count)]));
    let defaultFocalId = null;
    let selectedResearcher = null;
    const researcherIdValue = String(req.query.researcher_id || '').trim();
    if (researcherIdValue) {
      if (!/^[1-9]\d*$/.test(researcherIdValue) || !Number.isSafeInteger(Number(researcherIdValue))) {
        return res.status(400).json({ error: 'researcher_id harus berupa ID peneliti yang valid.' });
      }
      const [researcherRows] = await pool.query(
        'SELECT id, full_name, department FROM researchers WHERE id = ?',
        [Number(researcherIdValue)]
      );
      if (!researcherRows.length) {
        return res.status(404).json({ error: 'Peneliti tidak ditemukan.' });
      }
      const row = researcherRows[0];
      const department = row.department || null;
      defaultFocalId = department ? facultyByDepartment.get(department) || null : null;
      const faculty = defaultFocalId ? facultyById.get(defaultFocalId) : null;
      selectedResearcher = {
        researcher_id: Number(row.id),
        name: row.full_name,
        department,
        faculty_id: defaultFocalId,
        faculty_name: faculty?.name || null,
      };
    }

    res.json({
      faculties: facultyList.map((faculty) => ({
        faculty_id: faculty.faculty_id,
        name: faculty.name,
        researcher_count: faculty.departments.reduce(
          (sum, department) => sum + (profileCounts.get(department) || 0),
          0
        ),
      })),
      default_focal_id: defaultFocalId,
      researcher: selectedResearcher,
      department_mapping_count: facultyByDepartment.size,
      covered_researchers: countRows.reduce((sum, row) => sum + Number(row.profile_count), 0),
      source_url: facultyDepartmentData.source_url,
    });
  } catch (error) {
    console.error('Gagal mengambil katalog jejaring fakultas:', error);
    res.status(500).json({ error: 'Katalog jejaring fakultas gagal dimuat.' });
  }
});

// Feed proyek publik menggabungkan penelitian dan pengabdian tanpa mengubah sumber datanya.
app.get('/projects', async (req, res) => {
  try {
    const pageValue = String(req.query.page || '1').trim();
    const limitValue = String(req.query.limit || '25').trim();
    if (!/^[1-9]\d*$/.test(pageValue) || !/^[1-9]\d*$/.test(limitValue)) {
      return res.status(400).json({ error: 'Parameter page dan limit harus berupa bilangan bulat positif.' });
    }

    const page = Number(pageValue);
    const limit = Number(limitValue);
    if (!Number.isSafeInteger(page) || !Number.isSafeInteger(limit) || limit > 100) {
      return res.status(400).json({ error: 'Parameter page tidak valid atau limit melebihi 100.' });
    }
    const sortBy = String(req.query.sortBy || 'newest').trim();
    const orderBy = {
      newest: 'activity.year IS NULL ASC, activity.year DESC, activity.source_id DESC, activity.source_type',
      oldest: 'activity.year IS NULL ASC, activity.year ASC, activity.source_id ASC, activity.source_type ASC',
      title: 'activity.title ASC, activity.year DESC, activity.source_id DESC, activity.source_type'
    }[sortBy];
    if (!orderBy) {
      return res.status(400).json({ error: 'Parameter sortBy harus newest, oldest, atau title.' });
    }

    const typeValues = (Array.isArray(req.query.type) ? req.query.type : [req.query.type])
      .filter((value) => value !== undefined && String(value).trim() !== '')
      .map((value) => String(value).trim());
    if (typeValues.some((value) => !['research', 'community_service'].includes(value))) {
      return res.status(400).json({ error: 'Parameter type harus research atau community_service.' });
    }

    const yearValue = String(req.query.year || '').trim();
    const yearStartValue = String(req.query.yearStart || '').trim();
    const yearEndValue = String(req.query.yearEnd || '').trim();
    if ([yearValue, yearStartValue, yearEndValue].some((value) => value && !/^\d{4}$/.test(value))) {
      return res.status(400).json({ error: 'Parameter tahun harus berupa tahun 4 digit.' });
    }
    if (yearStartValue && yearEndValue && Number(yearStartValue) > Number(yearEndValue)) {
      return res.status(400).json({ error: 'yearStart tidak boleh lebih besar daripada yearEnd.' });
    }

    const filterValues = (value) => (Array.isArray(value) ? value : [value])
      .filter((item) => item !== undefined && String(item).trim() !== '')
      .map((item) => String(item).trim());
    const leaders = filterValues(req.query.leader);
    const schemes = filterValues(req.query.scheme);
    const topics = filterValues(req.query.topic);
    const rawSdgs = filterValues(req.query.sdg);
    const sdgs = rawSdgs.map((value) => (/^\d+$/.test(value) ? Number(value) : null));
    if (leaders.length > 50 || schemes.length > 50) {
      return res.status(400).json({ error: 'Maksimal 50 filter dapat dipilih dalam satu kategori.' });
    }
    if (topics.length > 50 || topics.some((topic) => topic.length > 255)) {
      return res.status(400).json({ error: 'Maksimal 50 topik dapat dipilih, masing-masing maksimal 255 karakter.' });
    }
    if (sdgs.length > 17 || sdgs.some((value) => value === null || value < 1 || value > 17)) {
      return res.status(400).json({ error: 'Parameter sdg harus berupa angka 1 sampai 17.' });
    }

    const searchQuery = String(req.query.search || '').trim();
    const conditions = [];
    const queryParams = [];
    if (typeValues.length) {
      conditions.push(`activity.source_type IN (${typeValues.map(() => '?').join(', ')})`);
      queryParams.push(...typeValues);
    }
    if (yearValue) {
      conditions.push('activity.year = ?');
      queryParams.push(Number(yearValue));
    } else {
      if (yearStartValue) {
        conditions.push('activity.year >= ?');
        queryParams.push(Number(yearStartValue));
      }
      if (yearEndValue) {
        conditions.push('activity.year <= ?');
        queryParams.push(Number(yearEndValue));
      }
    }
    const researcherIdValue = String(req.query.researcherId || '').trim();
    if (researcherIdValue) {
      if (!/^[1-9]\d*$/.test(researcherIdValue) || !Number.isSafeInteger(Number(researcherIdValue))) {
        return res.status(400).json({ error: 'Parameter researcherId harus berupa ID peneliti yang valid.' });
      }

      const researcherId = Number(researcherIdValue);
      const [researcherRows] = await pool.query(
        `SELECT profile.full_name,
                (SELECT COUNT(*)
                 FROM researchers same_name
                 WHERE LOWER(TRIM(same_name.full_name)) = LOWER(TRIM(profile.full_name))) AS name_match_count
         FROM researchers profile
         WHERE profile.id = ?`,
        [researcherId]
      );
      if (!researcherRows.length) {
        return res.status(404).json({ error: 'Peneliti tidak ditemukan.' });
      }

      const researcherName = String(researcherRows[0].full_name || '').trim();
      const hasUniqueName = Number(researcherRows[0].name_match_count) === 1 && researcherName;
      conditions.push(`(
        (activity.source_type = 'research' AND EXISTS (
          SELECT 1
          FROM research_record_researchers rrr
          WHERE rrr.research_record_id = activity.source_id
            AND rrr.researcher_id = ?
        ))
        OR (activity.source_type = 'community_service' AND EXISTS (
          SELECT 1
          FROM community_service_researchers csr
          WHERE csr.community_service_id = activity.source_id
            AND csr.researcher_id = ?
        ))
        ${hasUniqueName ? `OR LOWER(TRIM(COALESCE(activity.leader_name, ''))) = LOWER(TRIM(?))
        OR LOWER(COALESCE(activity.members, '')) REGEXP ?` : ''}
      )`);
      queryParams.push(researcherId, researcherId);
      if (hasUniqueName) {
        const memberNamePattern =
          `(^|[;|\\r\\n])\\s*${escapeRegex(researcherName.toLowerCase())}\\s*([;|\\r\\n]|$)`;
        queryParams.push(researcherName, memberNamePattern);
      }
    }
    if (leaders.length) {
      conditions.push(`activity.leader_name IN (${leaders.map(() => '?').join(', ')})`);
      queryParams.push(...leaders);
    }
    if (schemes.length) {
      conditions.push(`activity.scheme IN (${schemes.map(() => '?').join(', ')})`);
      queryParams.push(...schemes);
    }
    if (topics.length) {
      const topicConditions = [];
      const topicParams = [];
      const projectText = `LOWER(CONCAT(COALESCE(activity.title, ''), ' ', COALESCE(activity.summary, '')))`;
      for (const topic of topics) {
        const topicIndex = projectTopicRules.findIndex((candidate) => candidate.name === topic);
        if (topicIndex === -1) {
          topicConditions.push('1 = 0');
          continue;
        }

        const topicRule = projectTopicRules[topicIndex];
        const conditionsForTopic = [`${projectText} REGEXP ?`];
        const paramsForTopic = [topicRule.sqlPattern];
        for (const precedingTopic of projectTopicRules.slice(0, topicIndex)) {
          conditionsForTopic.push(`${projectText} NOT REGEXP ?`);
          paramsForTopic.push(precedingTopic.sqlPattern);
        }
        topicConditions.push(`(${conditionsForTopic.join(' AND ')})`);
        topicParams.push(...paramsForTopic);
      }

      conditions.push(`(${topicConditions.join(' OR ')})`);
      queryParams.push(...topicParams);
    }
    if (sdgs.length) {
      conditions.push(`(${sdgs.map(() => 'FIND_IN_SET(?, activity.sdg_numbers) > 0').join(' OR ')})`);
      queryParams.push(...sdgs);
    }
    if (searchQuery) {
      conditions.push(`(
        activity.title LIKE ? OR activity.leader_name LIKE ?
        OR activity.members LIKE ? OR activity.scheme LIKE ?
        OR activity.summary LIKE ?
      )`);
      queryParams.push(...Array(5).fill(`%${searchQuery}%`));
    }
    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM (${projectFeedQuery}) activity ${whereClause}`,
      queryParams
    );
    const total = Number(countRows[0].total);
    const offset = (page - 1) * limit;
    if (!Number.isSafeInteger(offset)) {
      return res.status(400).json({ error: 'Parameter page terlalu besar.' });
    }

    const [rows] = await pool.query(
      `SELECT activity.*
       FROM (${projectFeedQuery}) activity
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    res.json({
      data: rows.map((project) => ({
        ...project,
        topics: getProjectTopics(project),
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error('Database error (projects feed):', err);
    res.status(500).json({ error: 'Gagal mengambil daftar kegiatan penelitian dan pengabdian.' });
  }
});

app.get('/projects/:id/similar', async (req, res) => {
  const match = String(req.params.id || '').match(/^(research|community_service):([1-9]\d*)$/);
  if (!match || !Number.isSafeInteger(Number(match[2]))) {
    return res.status(400).json({ error: 'ID proyek tidak valid.' });
  }
  const excludedProjectIds = String(req.query.exclude || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  if (excludedProjectIds.some((id) => !/^(research|community_service):[1-9]\d*$/.test(id))) {
    return res.status(400).json({ error: 'Daftar ID proyek pengecualian tidak valid.' });
  }
  const excludedProjectIdSet = new Set(excludedProjectIds);

  try {
    const projectId = `${match[1]}:${match[2]}`;
    const [targetRows] = await pool.query(
      `SELECT activity.*
       FROM (${projectFeedQuery}) activity
       WHERE activity.id = ?
       LIMIT 1`,
      [projectId]
    );
    if (!targetRows.length) {
      return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    }

    const target = targetRows[0];
    const targetTopics = getProjectTopics(target);
    const modelResult = await fetchSimilarityRecommendations({
      query: {
        title: target.title,
        research_topic: targetTopics[0] || '',
        keywords: target.keywords || '',
      },
      item_type: 'project',
      top_k: 25,
    });

    const selected = [];
    const selectedIds = new Set([String(target.id)]);
    let modelUsed = false;

    if (modelResult?.recommendations?.length) {
      const rawTitles = [
        ...new Set(
          modelResult.recommendations
            .map((rec) => String(rec.title || '').trim().toLowerCase())
            .filter(Boolean)
        ),
      ];
      if (rawTitles.length > 0) {
        const [matchedRows] = await pool.query(
          `SELECT activity.*
           FROM (${projectFeedQuery}) activity
           WHERE activity.id <> ? AND LOWER(TRIM(activity.title)) IN (${rawTitles.map(() => '?').join(', ')})`,
          [projectId, ...rawTitles]
        );
        const rowsByNormTitle = new Map();
        for (const row of matchedRows) {
          const key = normalizeSimilarityTitle(row.title);
          if (!key) continue;
          const list = rowsByNormTitle.get(key) || [];
          list.push(row);
          rowsByNormTitle.set(key, list);
        }

        for (const rec of modelResult.recommendations) {
          if (selected.length >= 4) break;
          const scorePercent = Math.round(Number(rec.similarity_percent) || 0);
          if (scorePercent <= 0) continue;
          const candidates = (rowsByNormTitle.get(normalizeSimilarityTitle(rec.title)) || [])
            .filter((row) => !selectedIds.has(String(row.id)) && !excludedProjectIdSet.has(String(row.id)));
          if (!candidates.length) continue;
          const recYear = Number(rec.year) || null;
          const bestRow = (recYear
            ? candidates.find((row) => Number(row.year) === recYear)
            : null) || candidates[0];
          selectedIds.add(String(bestRow.id));
          selected.push({
            ...bestRow,
            similarity_percent: Math.max(1, scorePercent),
            topics: getProjectTopics(bestRow),
            shared_terms: Array.isArray(rec.shared_terms) ? rec.shared_terms : [],
            similarity_source: 'unib-content-similarity-11',
          });
          modelUsed = true;
        }
      }
    }

    if (selected.length < 4) {
      const [candidateRows] = await pool.query(
        `SELECT activity.*
         FROM (${projectFeedQuery}) activity
         WHERE activity.id <> ?`,
        [projectId]
      );
      const [[projectResearcherRows], [researcherRows]] = await Promise.all([
        pool.query(
          `SELECT 'research' AS source_type, research_record_id AS source_id, researcher_id
           FROM research_record_researchers
           UNION ALL
           SELECT 'community_service' AS source_type, community_service_id AS source_id, researcher_id
           FROM community_service_researchers`
        ),
        pool.query(`SELECT id, full_name FROM researchers WHERE full_name IS NOT NULL AND full_name <> ''`)
      ]);
      const collaborationIndex = buildProjectCollaborationIndex(
        [...targetRows, ...candidateRows],
        researcherRows,
        projectResearcherRows
      );
      const fallback = candidateRows
        .filter((candidate) => !selectedIds.has(String(candidate.id)) && !excludedProjectIdSet.has(String(candidate.id)))
        .map((candidate) => ({
          ...candidate,
          similarity_percent: Math.round(
            projectSimilarityScore(target, candidate, collaborationIndex) * 100
          ),
          topics: getProjectTopics(candidate),
          similarity_source: 'heuristic',
        }))
        .filter((candidate) => candidate.similarity_percent > 0)
        .sort((left, right) =>
          right.similarity_percent - left.similarity_percent ||
          String(left.title || '').localeCompare(String(right.title || ''))
        )
        .slice(0, 4 - selected.length);
      selected.push(...fallback);
    }

    res.json({
      data: selected.slice(0, 4),
      model: modelUsed ? 'unib-content-similarity-11' : 'heuristic',
      score_note: modelResult?.score_note || null,
    });
  } catch (error) {
    console.error('Database error (similar projects):', error);
    res.status(500).json({ error: 'Gagal mengambil proyek serupa.' });
  }
});

app.get('/projects/filters', async (req, res) => {
  try {
    const investigatorSearch = String(req.query.investigatorSearch || '').trim();
    const schemeSearch = String(req.query.schemeSearch || '').trim();
    if (investigatorSearch.length > 100 || schemeSearch.length > 100) {
      return res.status(400).json({ error: 'Panjang pencarian filter maksimal 100 karakter.' });
    }

    const investigatorCondition = investigatorSearch
      ? 'AND activity.leader_name LIKE ?'
      : '';
    const schemeCondition = schemeSearch ? 'AND activity.scheme LIKE ?' : '';
    const [sources, investigators, schemes, projectRecords] = await Promise.all([
      pool.query(
        `SELECT activity.source_type AS value, activity.source_label AS name,
                COUNT(*) AS count
         FROM (${projectFeedQuery}) activity
         GROUP BY activity.source_type, activity.source_label
         ORDER BY activity.source_label`
      ),
      pool.query(
        `SELECT activity.leader_name AS name, COUNT(*) AS count
         FROM (${projectFeedQuery}) activity
         WHERE activity.leader_name IS NOT NULL AND activity.leader_name <> ''
         ${investigatorCondition}
         GROUP BY activity.leader_name
         ORDER BY count DESC, activity.leader_name
         LIMIT 100`,
        investigatorSearch ? [`%${investigatorSearch}%`] : []
      ),
      pool.query(
        `SELECT activity.scheme AS name, COUNT(*) AS count
         FROM (${projectFeedQuery}) activity
         WHERE activity.scheme IS NOT NULL AND activity.scheme <> ''
         ${schemeCondition}
         GROUP BY activity.scheme
         ORDER BY count DESC, activity.scheme
         LIMIT 100`,
        schemeSearch ? [`%${schemeSearch}%`] : []
      ),
      pool.query(
        `SELECT activity.title, activity.summary
         FROM (${projectFeedQuery}) activity`
      )
    ]);

    const topicCounts = new Map();
    for (const project of projectRecords[0]) {
      for (const topic of getProjectTopics(project)) {
        topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
      }
    }
    const topics = [...topicCounts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    res.json({
      sources: sources[0],
      investigators: investigators[0],
      schemes: schemes[0],
      topics
    });
  } catch (err) {
    console.error('Database error (project filters):', err);
    res.status(500).json({ error: 'Gagal mengambil filter proyek.' });
  }
});

app.get('/intellectual-properties/filters', async (req, res) => {
  try {
    const [types, years] = await Promise.all([
      pool.query(
        `SELECT ipr_type AS name, COUNT(*) AS count
         FROM intellectual_properties
         WHERE ipr_type IS NOT NULL AND ipr_type <> ''
         GROUP BY ipr_type
         ORDER BY count DESC, ipr_type`
      ),
      pool.query(
        `SELECT registration_year AS year, COUNT(*) AS count
         FROM intellectual_properties
         WHERE registration_year IS NOT NULL
         GROUP BY registration_year
         ORDER BY registration_year DESC`
      )
    ]);

    res.json({ types: types[0], years: years[0] });
  } catch (error) {
    console.error('Database error (intellectual property filters):', error);
    res.status(500).json({ error: 'Gagal mengambil filter kekayaan intelektual.' });
  }
});

app.get('/intellectual-properties', async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const type = String(req.query.type || '').trim();
    const rawYear = String(req.query.year || '').trim();
    const sortBy = String(req.query.sortBy || 'newest').trim();
    const page = Number.parseInt(req.query.page, 10) || 1;
    const limit = Number.parseInt(req.query.limit, 10) || 5;
    const orderBy = {
      newest: 'registration_year IS NULL ASC, registration_year DESC, title ASC, id ASC',
      oldest: 'registration_year IS NULL ASC, registration_year ASC, title ASC, id ASC',
      title: 'title ASC, id ASC',
      type: 'ipr_type ASC, title ASC, id ASC'
    }[sortBy];

    if (search.length > 200 || type.length > 150) {
      return res.status(400).json({ error: 'Panjang pencarian atau jenis IPR tidak valid.' });
    }
    if (!orderBy) {
      return res.status(400).json({ error: 'Parameter sortBy harus newest, oldest, title, atau type.' });
    }
    if (rawYear && !/^\d{4}$/.test(rawYear)) {
      return res.status(400).json({ error: 'Tahun pendaftaran tidak valid.' });
    }
    if (page < 1 || limit < 1 || limit > 50) {
      return res.status(400).json({ error: 'Parameter halaman tidak valid.' });
    }

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push(
        `(title LIKE ? OR inventor_names LIKE ? OR holder_description LIKE ? OR application_number LIKE ?)`
      );
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }
    if (type) {
      conditions.push('ipr_type = ?');
      params.push(type);
    }
    if (rawYear) {
      conditions.push('registration_year = ?');
      params.push(Number(rawYear));
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total FROM intellectual_properties ${where}`,
      params
    );
    const total = Number(countRow.total) || 0;
    const offset = (page - 1) * limit;
    const [rows] = await pool.query(
      `SELECT id, title, inventor_names, holder_description, registration_year,
              application_number, ipr_type, source_url
       FROM intellectual_properties
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      data: rows,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (error) {
    console.error('Database error (intellectual properties):', error);
    res.status(500).json({ error: 'Gagal mengambil data kekayaan intelektual.' });
  }
});

app.get('/intellectual-properties/:id/similar', async (req, res) => {
  const ipId = String(req.params.id || '');
  if (!/^[1-9]\d*$/.test(ipId) || !Number.isSafeInteger(Number(ipId))) {
    return res.status(400).json({ error: 'ID kekayaan intelektual tidak valid.' });
  }

  const selectFields = `id, title, inventor_names, holder_description, registration_year,
                        application_number, ipr_type, source_url`;
  try {
    const [[targetRows], [candidateRows]] = await Promise.all([
      pool.query(
        `SELECT ${selectFields} FROM intellectual_properties WHERE id = ? LIMIT 1`,
        [ipId]
      ),
      pool.query(
        `SELECT ${selectFields} FROM intellectual_properties WHERE id <> ?`,
        [ipId]
      )
    ]);

    if (!targetRows.length) {
      return res.status(404).json({ error: 'Kekayaan intelektual tidak ditemukan.' });
    }

    const target = targetRows[0];
    const data = candidateRows
      .map((candidate) => ({
        ...candidate,
        similarity_percent: Math.round(intellectualPropertySimilarityScore(target, candidate) * 100)
      }))
      .filter((candidate) => candidate.similarity_percent > 0)
      .sort((left, right) =>
        right.similarity_percent - left.similarity_percent ||
        String(left.title || '').localeCompare(String(right.title || ''))
      )
      .slice(0, 4);

    res.json({ data });
  } catch (error) {
    console.error('Database error (similar intellectual properties):', error);
    res.status(500).json({ error: 'Gagal mengambil kekayaan intelektual serupa.' });
  }
});

// Daftar pusat studi aktif beserta jumlah anggota, publikasi, dan proyek.
app.get('/study-centers', async (req, res) => {
  try {
    const searchQuery = String(req.query.search || '').trim();
    const conditions = [`sc.status = 'active'`];
    const queryParams = [];

    if (searchQuery) {
      conditions.push(
        `(sc.name LIKE ? OR sc.institution LIKE ? OR sc.description LIKE ?)`
      );
      queryParams.push(`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`);
    }

    const [rows] = await pool.query(
      `SELECT sc.id, sc.name, sc.description, sc.institution,
              sc.address, sc.website, sc.status,
              (SELECT COUNT(*) FROM study_center_members scm
               WHERE scm.study_center_id = sc.id) AS member_count,
              (SELECT COUNT(*) FROM publications p
               WHERE p.study_center_id = sc.id
                 AND p.status = 'published') AS publication_count,
              (SELECT COUNT(*) FROM projects pr
               WHERE pr.study_center_id = sc.id
                 AND pr.visibility = 'published') AS project_count,
              (SELECT r.full_name
               FROM study_center_members scm
               INNER JOIN researchers r ON r.id = scm.researcher_id
               WHERE scm.study_center_id = sc.id
                 AND (LOWER(COALESCE(scm.role, '')) LIKE '%head%'
                      OR LOWER(COALESCE(scm.role, '')) LIKE '%ketua%'
                      OR LOWER(COALESCE(scm.role, '')) LIKE '%kepala%')
               ORDER BY r.full_name
               LIMIT 1) AS head_name,
              (SELECT r.email
               FROM study_center_members scm
               INNER JOIN researchers r ON r.id = scm.researcher_id
               WHERE scm.study_center_id = sc.id
                 AND (LOWER(COALESCE(scm.role, '')) LIKE '%head%'
                      OR LOWER(COALESCE(scm.role, '')) LIKE '%ketua%'
                      OR LOWER(COALESCE(scm.role, '')) LIKE '%kepala%')
               ORDER BY r.full_name
               LIMIT 1) AS head_email
       FROM study_centers sc
       WHERE ${conditions.join(' AND ')}
       ORDER BY sc.name`,
      queryParams
    );

    const tagsByCenter = await getStudyCenterTags(rows.map((center) => center.id));
    res.json({
      data: rows.map((center) => ({
        ...center,
        ...tagsByCenter.get(String(center.id))
      }))
    });
  } catch (err) {
    console.error('Database error (study centers):', err);
    res.status(500).json({ error: 'Gagal mengambil data pusat studi.' });
  }
});

// Profil pusat studi aktif beserta peneliti yang terdaftar sebagai anggotanya.
app.get('/study-centers/:id', async (req, res) => {
  try {
    const studyCenterId = req.params.id;
    if (!/^[1-9]\d*$/.test(studyCenterId)) {
      return res.status(400).json({ error: 'ID pusat studi tidak valid.' });
    }

    const [centers] = await pool.query(
      `SELECT sc.id, sc.name, sc.description, sc.institution,
              sc.address, sc.website, sc.status,
              (SELECT COUNT(*) FROM study_center_members scm
               WHERE scm.study_center_id = sc.id) AS member_count,
              (SELECT COUNT(*) FROM publications p
               WHERE p.study_center_id = sc.id
                 AND p.status = 'published') AS publication_count,
              (SELECT COUNT(*) FROM projects pr
               WHERE pr.study_center_id = sc.id
                 AND pr.visibility = 'published') AS project_count,
              (SELECT r.full_name
               FROM study_center_members scm
               INNER JOIN researchers r ON r.id = scm.researcher_id
               WHERE scm.study_center_id = sc.id
                 AND (LOWER(COALESCE(scm.role, '')) LIKE '%head%'
                      OR LOWER(COALESCE(scm.role, '')) LIKE '%ketua%'
                      OR LOWER(COALESCE(scm.role, '')) LIKE '%kepala%')
               ORDER BY r.full_name
               LIMIT 1) AS head_name,
              (SELECT r.email
               FROM study_center_members scm
               INNER JOIN researchers r ON r.id = scm.researcher_id
               WHERE scm.study_center_id = sc.id
                 AND (LOWER(COALESCE(scm.role, '')) LIKE '%head%'
                      OR LOWER(COALESCE(scm.role, '')) LIKE '%ketua%'
                      OR LOWER(COALESCE(scm.role, '')) LIKE '%kepala%')
               ORDER BY r.full_name
               LIMIT 1) AS head_email
       FROM study_centers sc
       WHERE sc.id = ? AND sc.status = 'active'
       LIMIT 1`,
      [studyCenterId]
    );

    if (centers.length === 0) {
      return res.status(404).json({ error: 'Pusat studi tidak ditemukan.' });
    }

    const center = centers[0];
    const [members] = await pool.query(
      `SELECT r.id, r.full_name, r.academic_rank, r.department, r.institution,
              r.h_index, scm.role
       FROM study_center_members scm
       INNER JOIN researchers r ON r.id = scm.researcher_id
       WHERE scm.study_center_id = ?
       ORDER BY r.full_name`,
      [studyCenterId]
    );
    const tagsByCenter = await getStudyCenterTags([center.id]);

    res.json({
      data: {
        ...center,
        ...tagsByCenter.get(String(center.id)),
        members
      }
    });
  } catch (err) {
    console.error('Database error (study center detail):', err);
    res.status(500).json({ error: 'Gagal mengambil profil pusat studi.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server backend berjalan di port ${PORT}`);
});