const {
  randomBytes,
  createHash,
} = require('node:crypto');
const {
  hashPassword,
  isValidPasswordHash,
  verifyPassword,
} = require('./password-utils');
const {
  cleanIprNumber,
  normalizeIprTypeFromNumber,
} = require('./ipr-type-utils');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ENTITIES = new Set(['researchers', 'publications', 'projects', 'ipr']);
const ACTIONS = new Set(['add', 'edit', 'delete']);

const toString = (value) => String(value ?? '').trim();
const splitList = (value) => {
  if (Array.isArray(value)) return value.map(toString).filter(Boolean);
  return toString(value).split(/[,;|]/).map((item) => item.trim()).filter(Boolean);
};
const toSdgList = (value) => splitList(value)
  .map(Number)
  .filter((number) => Number.isInteger(number) && number >= 1 && number <= 17);
const toAmount = (value) => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const digits = toString(value).replace(/[^\d.-]/g, '');
  if (!digits) return null;
  const amount = Number(digits);
  return Number.isFinite(amount) ? amount : null;
};
const toYear = (value) => {
  const year = Number(String(value ?? '').match(/\b(19|20)\d{2}\b/)?.[0]);
  return Number.isInteger(year) && year >= 1900 && year <= 2200 ? year : null;
};
const idFromTarget = (targetId) => {
  const match = String(targetId ?? '').match(/^(research|community_service):([1-9]\d*)$/);
  if (!match) throw new Error('Project record identifier is invalid.');
  return { sourceType: match[1], id: Number(match[2]) };
};

function parseProjectRecordId(targetId) {
  return idFromTarget(targetId);
}

function formatIdr(value) {
  if (value === null || value === undefined || value === '') return '—';
  return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(value))}`;
}

function formatSqlDate(value) {
  if (!value) return null;
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);
}

function normalizeResearcher(row, fallbackEmail = '') {
  return {
    id: Number(row.id),
    name: row.full_name,
    nidn: row.nidn ?? '',
    rank: row.academic_rank ?? '',
    faculty: row.faculty_code ?? row.institution ?? '',
    department: row.department ?? '',
    email: row.email || fallbackEmail || '',
    orcid: row.orcid ?? '',
    scopus: row.scopus_id ?? '',
    scholar: row.scholar_id ?? '',
    sinta: row.sinta_id ?? '',
    researchTopics: splitList(row.expertise),
    photo: row.photo_path ?? '',
    sdgAssignments: [],
  };
}

function normalizePublication(row) {
  const dateValue = row.publication_date ? String(row.publication_date) : '';
  const year = Number(dateValue.slice(0, 4)) || null;
  const publicationTypes = {
    journal: 'Journal Article',
    conference: 'Conference Paper',
    book: 'Book Chapter',
    thesis: 'Thesis',
    report: 'Report',
  };
  return {
    id: Number(row.id),
    title: row.title,
    doi: row.doi ?? '',
    author: row.author_names || row.authors_text || '',
    nidn: row.author_nids ?? '',
    year,
    journal: row.journal_or_publisher ?? '',
    faculty: row.faculty_code ?? '',
    type: publicationTypes[row.publication_type] ?? row.publication_type,
    topics: splitList(row.topic_names),
    volume: [row.volume, row.issue].filter(Boolean).join(', '),
    pages: row.page_range ?? '',
    sdgs: toSdgList(row.sdg_numbers),
    status: row.review_status === 'verified'
      ? 'Verified'
      : row.review_status === 'rejected'
        ? 'Rejected'
        : 'Pending Review',
  };
}

function normalizeResearchRecord(row) {
  const year = row.research_year === null ? null : Number(row.research_year);
  return {
    id: `research:${row.id}`,
    sourceType: 'research',
    startDate: null,
    endDate: null,
    code: row.scheme_code ?? '',
    title: row.title,
    period: year ? String(year) : '',
    field: row.keywords ?? '',
    activeYears: year ? [year] : [],
    fiscalYear: year,
    scheme: row.scheme_name ?? '',
    funder: row.funding_source ?? '',
    pi: { name: row.lead_researcher_name ?? '' },
    coInvestigators: row.member_researchers_text ?? '',
    faculty: '',
    sdgs: toSdgList(row.sdg_numbers),
    budgetIdr: formatIdr(row.funding_amount),
    budgetUsd: '—',
    status: 'Not tracked',
    fundingAmount: row.funding_amount,
  };
}

function normalizeCommunityService(row) {
  const year = row.activity_year === null ? null : Number(row.activity_year);
  const startDate = formatSqlDate(row.start_date);
  const endDate = formatSqlDate(row.end_date);
  return {
    id: `community_service:${row.id}`,
    sourceType: 'community_service',
    startDate,
    endDate,
    code: row.contract_number ?? row.source_record_id ?? '',
    title: row.title,
    period: [startDate, endDate].filter(Boolean).join(' - ') ||
      (year ? String(year) : ''),
    field: row.field_name ?? row.keywords ?? '',
    activeYears: year ? [year] : [],
    fiscalYear: year,
    scheme: row.scheme ?? '',
    funder: row.funding_source ?? '',
    pi: { name: row.leader_name ?? '' },
    coInvestigators: row.all_personnel_text ?? row.member_names ?? '',
    faculty: row.affiliation ?? '',
    sdgs: toSdgList(row.sdg_numbers),
    budgetIdr: formatIdr(row.budget_amount),
    budgetUsd: '—',
    status: row.activity_status ?? 'Not recorded',
    fundingAmount: row.budget_amount,
  };
}

function normalizeIpr(row) {
  return {
    id: Number(row.id),
    code: row.application_number ?? '',
    title: row.title,
    type: row.ipr_type ?? '',
    regNo: row.application_number ?? '',
    year: row.registration_year === null ? null : Number(row.registration_year),
    creator: { name: row.inventor_names ?? '' },
    faculty: '',
    sdgs: [],
    status: 'Not recorded',
  };
}

async function buildUniqueEmailMap(getLecturerRoster, normalizeLecturerName) {
  if (typeof getLecturerRoster !== 'function' || typeof normalizeLecturerName !== 'function') {
    return new Map();
  }
  try {
    const roster = await getLecturerRoster();
    const grouped = new Map();
    for (const lecturer of roster) {
      const key = normalizeLecturerName(lecturer.name);
      if (!key) continue;
      const list = grouped.get(key) ?? [];
      list.push(String(lecturer.email ?? '').trim());
      grouped.set(key, list);
    }
    const unique = new Map();
    for (const [key, emails] of grouped.entries()) {
      if (emails.length === 1 && emails[0]) unique.set(key, emails[0]);
    }
    return unique;
  } catch {
    return new Map();
  }
}

async function loadRecords(pool, entity, options = {}) {
  if (entity === 'researchers') {
    const [rows] = await pool.query(`
      SELECT r.*, f.code AS faculty_code
      FROM researchers r
      LEFT JOIN faculties f ON f.id = r.faculty_id
      ORDER BY r.full_name, r.id
    `);
    const emailByName = await buildUniqueEmailMap(
      options.getLecturerRoster,
      options.normalizeLecturerName
    );
    return rows.map((row) => {
      const fallbackEmail = typeof options.normalizeLecturerName === 'function'
        ? (emailByName.get(options.normalizeLecturerName(row.full_name)) ?? '')
        : '';
      return normalizeResearcher(row, fallbackEmail);
    });
  }
  if (entity === 'publications') {
    const [rows] = await pool.query(`
      SELECT p.*, f.code AS faculty_code,
        (SELECT GROUP_CONCAT(DISTINCT r.full_name ORDER BY pr.author_order SEPARATOR ', ')
         FROM publication_researchers pr
         INNER JOIN researchers r ON r.id = pr.researcher_id
         WHERE pr.publication_id = p.id) AS author_names,
        (SELECT GROUP_CONCAT(DISTINCT r.nidn ORDER BY pr.author_order SEPARATOR ', ')
         FROM publication_researchers pr
         INNER JOIN researchers r ON r.id = pr.researcher_id
         WHERE pr.publication_id = p.id) AS author_nids,
        (SELECT GROUP_CONCAT(DISTINCT t.name ORDER BY t.name SEPARATOR ', ')
         FROM publication_topics pt
         INNER JOIN topics t ON t.id = pt.topic_id
         WHERE pt.publication_id = p.id) AS topic_names,
        (SELECT GROUP_CONCAT(DISTINCT s.sdg_number ORDER BY s.sdg_number SEPARATOR ',')
         FROM publication_sdgs ps
         INNER JOIN sdgs s ON s.id = ps.sdg_id
         WHERE ps.publication_id = p.id) AS sdg_numbers
      FROM publications p
      LEFT JOIN faculties f ON f.id = p.faculty_id
      ORDER BY p.publication_date DESC, p.id DESC
    `);
    return rows.map(normalizePublication);
  }
  if (entity === 'projects') {
    const [researchRows] = await pool.query(`
      SELECT id, title, research_year, lead_researcher_name, member_researchers_text,
             scheme_name, scheme_code, funding_source, funding_amount, keywords, sdg_numbers
      FROM research_records
      ORDER BY research_year DESC, id DESC
    `);
    const [serviceRows] = await pool.query(`
      SELECT id, source_record_id, title, activity_year, leader_name, member_names,
             all_personnel_text, scheme, funding_source, budget_amount, field_name,
             keywords, sdg_numbers, affiliation, activity_status, contract_number,
             start_date, end_date
      FROM community_services
      ORDER BY activity_year DESC, id DESC
    `);
    return [
      ...researchRows.map(normalizeResearchRecord),
      ...serviceRows.map(normalizeCommunityService),
    ];
  }
  if (entity === 'ipr') {
    const [rows] = await pool.query(`
      SELECT id, title, inventor_names, registration_year, application_number, ipr_type
      FROM intellectual_properties
      ORDER BY registration_year DESC, id DESC
    `);
    return rows.map(normalizeIpr);
  }
  throw new Error('Unsupported entity.');
}

async function facultyId(pool, value) {
  const faculty = toString(value);
  if (!faculty) return null;
  const [rows] = await pool.query(
    `SELECT id FROM faculties WHERE LOWER(code) = LOWER(?) OR LOWER(full_name) = LOWER(?) LIMIT 1`,
    [faculty, faculty]
  );
  return rows[0]?.id ?? null;
}

function rankValue(value) {
  const normalized = toString(value).toLocaleLowerCase('id');
  if (normalized.includes('lektor kepala') || normalized.includes('associate professor')) return 'lektor_kepala';
  if (normalized.includes('guru besar') || normalized.includes('full professor') || normalized === 'professor') {
    return 'guru_besar';
  }
  if (normalized.includes('lektor') || normalized.includes('lecturer')) return 'lektor';
  if (normalized.includes('asisten ahli') || normalized.includes('assistant professor')) return 'asisten_ahli';
  return ['asisten_ahli', 'lektor', 'lektor_kepala', 'guru_besar'].includes(normalized)
    ? normalized
    : 'asisten_ahli';
}

async function applyResearcher(pool, connection, request) {
  const payload = request.payload ?? {};
  const targetId = Number(request.target_id);
  if (request.action === 'delete') {
    await connection.query('DELETE FROM researchers WHERE id = ?', [targetId]);
    return;
  }

  let existingInstitution = null;
  if (request.action === 'edit') {
    const [existingRows] = await connection.query(
      'SELECT institution FROM researchers WHERE id = ? LIMIT 1',
      [targetId]
    );
    existingInstitution = existingRows[0]?.institution ?? null;
  }

  const facultyName = toString(payload.faculty);
  const faculty = await facultyId(pool, facultyName);
  const institution = toString(payload.institution)
    || (!faculty && facultyName ? facultyName : '')
    || existingInstitution
    || null;
  const values = {
    full_name: toString(payload.name ?? payload.full_name),
    nidn: toString(payload.nidn) || null,
    academic_rank: rankValue(payload.rank ?? payload.academic_rank),
    faculty_id: faculty,
    department: toString(payload.department) || null,
    institution,
    email: toString(payload.email) || null,
    orcid: toString(payload.orcid) || null,
    scopus_id: toString(payload.scopus ?? payload.scopus_id) || null,
    scholar_id: toString(payload.scholar ?? payload.scholar_id) || null,
    sinta_id: toString(payload.sinta ?? payload.sinta_id) || null,
    expertise: splitList(payload.researchTopics ?? payload.expertise ?? payload.topics).join(', ') || null,
  };
  if (!values.full_name) throw new Error('Researcher name is required.');

  if (request.action === 'add') {
    await connection.query(
      `INSERT INTO researchers
       (full_name, nidn, academic_rank, faculty_id, department, institution, email,
        orcid, scopus_id, scholar_id, sinta_id, expertise)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      Object.values(values)
    );
    return;
  }
  await connection.query(
    `UPDATE researchers SET full_name = ?, nidn = ?, academic_rank = ?, faculty_id = ?,
       department = ?, institution = ?, email = ?, orcid = ?, scopus_id = ?,
       scholar_id = ?, sinta_id = ?, expertise = ?
     WHERE id = ?`,
    [...Object.values(values), targetId]
  );
}

function publicationType(value) {
  const type = toString(value).toLocaleLowerCase('en');
  if (type.includes('journal')) return 'journal';
  if (type.includes('conference')) return 'conference';
  if (type.includes('book')) return 'book';
  if (type.includes('thesis')) return 'thesis';
  if (type.includes('report')) return 'report';
  return ['journal', 'conference', 'book', 'report', 'thesis', 'other'].includes(type)
    ? type
    : 'other';
}

async function replacePublicationRelations(connection, publicationId, payload) {
  await connection.query('DELETE FROM publication_researchers WHERE publication_id = ?', [publicationId]);
  await connection.query('DELETE FROM publication_topics WHERE publication_id = ?', [publicationId]);
  await connection.query('DELETE FROM publication_sdgs WHERE publication_id = ?', [publicationId]);

  const authors = splitList(payload.author ?? payload.authors);
  for (let index = 0; index < authors.length; index += 1) {
    const [researchers] = await connection.query(
      'SELECT id FROM researchers WHERE full_name = ? LIMIT 1',
      [authors[index]]
    );
    if (researchers[0]) {
      await connection.query(
        `INSERT IGNORE INTO publication_researchers (publication_id, researcher_id, author_order)
         VALUES (?, ?, ?)`,
        [publicationId, researchers[0].id, index + 1]
      );
    }
  }

  for (const topic of splitList(payload.topics)) {
    await connection.query('INSERT IGNORE INTO topics (name) VALUES (?)', [topic]);
    const [topics] = await connection.query('SELECT id FROM topics WHERE name = ?', [topic]);
    if (topics[0]) {
      await connection.query(
        'INSERT IGNORE INTO publication_topics (publication_id, topic_id) VALUES (?, ?)',
        [publicationId, topics[0].id]
      );
    }
  }

  for (const number of toSdgList(payload.sdgs)) {
    const [sdgs] = await connection.query('SELECT id FROM sdgs WHERE sdg_number = ?', [number]);
    if (sdgs[0]) {
      await connection.query(
        'INSERT IGNORE INTO publication_sdgs (publication_id, sdg_id) VALUES (?, ?)',
        [publicationId, sdgs[0].id]
      );
    }
  }
}

async function applyPublication(pool, connection, request) {
  const payload = request.payload ?? {};
  const targetId = Number(request.target_id);
  if (request.action === 'delete') {
    await connection.query('DELETE FROM publications WHERE id = ?', [targetId]);
    return;
  }

  const title = toString(payload.title);
  if (!title) throw new Error('Publication title is required.');
  const year = toYear(payload.year);
  const faculty = await facultyId(pool, payload.faculty);
  const reviewStatus = toString(payload.status).toLowerCase().includes('verified')
    ? 'verified'
    : toString(payload.status).toLowerCase().includes('rejected')
      ? 'rejected'
      : 'pending';
  const volume = toString(payload.volume);
  const issueMatch = volume.match(/(?:issue|no\.?)\s*([^\s,]+)/i);
  const volumeValue = volume.replace(/,?\s*(?:issue|no\.?)\s*[^\s,]+/i, '').trim() || null;
  const values = [
    title,
    publicationType(payload.type),
    year ? `${year}-01-01` : null,
    toString(payload.journal ?? payload.journal_or_publisher) || null,
    volumeValue,
    issueMatch?.[1] ?? null,
    toString(payload.pages ?? payload.page_range) || null,
    toString(payload.doi) || null,
    toString(payload.author ?? payload.authors) || null,
    faculty,
    reviewStatus,
  ];

  let publicationId;
  if (request.action === 'add') {
    const [result] = await connection.query(
      `INSERT INTO publications
       (title, publication_type, publication_date, journal_or_publisher, volume, issue,
        page_range, doi, authors_text, faculty_id, review_status, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')`,
      values
    );
    publicationId = result.insertId;
  } else {
    await connection.query(
      `UPDATE publications
       SET title = ?, publication_type = ?, publication_date = ?, journal_or_publisher = ?,
           volume = ?, issue = ?, page_range = ?, doi = ?, authors_text = ?, faculty_id = ?,
           review_status = ?
       WHERE id = ?`,
      [...values, targetId]
    );
    publicationId = targetId;
  }
  await replacePublicationRelations(connection, publicationId, payload);
}

function projectPayload(payload) {
  return {
    title: toString(payload.title),
    year: toYear(payload.year ?? payload.fiscalYear),
    leader: toString(payload.pi?.name ?? payload.pi ?? payload.lead_researcher_name),
    members: toString(payload.coInvestigators ?? payload.member_researchers_text),
    scheme: toString(payload.scheme ?? payload.scheme_name),
    code: toString(payload.code ?? payload.scheme_code),
    funder: toString(payload.funder ?? payload.funding_source),
    amount: toAmount(payload.fundingAmount ?? payload.budgetIdr ?? payload.funding),
    keywords: toString(payload.field ?? payload.topics ?? payload.keywords),
    sdgs: toSdgList(payload.sdgs).join(',') || null,
    sourceType: payload.sourceType === 'community_service' ? 'community_service' : 'research',
    affiliation: toString(payload.faculty ?? payload.affiliation) || null,
    status: toString(payload.status) || null,
    startDate: toString(payload.startDate) || null,
    endDate: toString(payload.endDate) || null,
  };
}

async function applyProject(connection, request) {
  let sourceType;
  let id;
  if (request.action !== 'add') {
    ({ sourceType, id } = parseProjectRecordId(request.target_id));
  } else {
    sourceType = request.payload?.sourceType === 'community_service'
      ? 'community_service'
      : 'research';
  }
  if (request.action === 'delete') {
    await connection.query(
      `DELETE FROM ${sourceType === 'research' ? 'research_records' : 'community_services'} WHERE id = ?`,
      [id]
    );
    return;
  }

  const value = projectPayload(request.payload ?? {});
  if (!value.title) throw new Error('Project title is required.');

  if (sourceType === 'research') {
    const fields = [
      value.title,
      value.year,
      value.leader || null,
      value.members || null,
      value.scheme || null,
      value.code || null,
      value.funder || null,
      value.amount,
      value.keywords || null,
      value.sdgs,
    ];
    if (request.action === 'add') {
      await connection.query(
        `INSERT INTO research_records
         (title, research_year, lead_researcher_name, member_researchers_text, scheme_name,
          scheme_code, funding_source, funding_amount, keywords, sdg_numbers)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        fields
      );
    } else {
      await connection.query(
        `UPDATE research_records
         SET title = ?, research_year = ?, lead_researcher_name = ?, member_researchers_text = ?,
             scheme_name = ?, scheme_code = ?, funding_source = ?, funding_amount = ?,
             keywords = ?, sdg_numbers = ?
         WHERE id = ?`,
        [...fields, id]
      );
    }
    return;
  }

  const fields = [
    value.title,
    value.year,
    value.leader || null,
    value.members || null,
    value.scheme || null,
    value.code || null,
    value.funder || null,
    value.amount,
    value.keywords || null,
    value.sdgs,
    value.affiliation,
    value.status,
    value.startDate || null,
    value.endDate || null,
  ];
  if (request.action === 'add') {
    await connection.query(
      `INSERT INTO community_services
       (title, activity_year, leader_name, all_personnel_text, scheme, contract_number,
        funding_source, budget_amount, field_name, sdg_numbers, affiliation, activity_status,
        start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      fields
    );
  } else {
    await connection.query(
      `UPDATE community_services
       SET title = ?, activity_year = ?, leader_name = ?, all_personnel_text = ?, scheme = ?,
           contract_number = ?, funding_source = ?, budget_amount = ?, field_name = ?,
           sdg_numbers = ?, affiliation = ?, activity_status = ?, start_date = ?, end_date = ?
       WHERE id = ?`,
      [...fields, id]
    );
  }
}

async function applyIpr(connection, request) {
  const payload = request.payload ?? {};
  const targetId = Number(request.target_id);
  if (request.action === 'delete') {
    await connection.query('DELETE FROM intellectual_properties WHERE id = ?', [targetId]);
    return;
  }
  const title = toString(payload.title);
  if (!title) throw new Error('IP title is required.');
  const applicationNumber = cleanIprNumber(payload.regNo ?? payload.application_number);
  const iprType = normalizeIprTypeFromNumber(
    applicationNumber,
    toString(payload.type ?? payload.ipr_type) || null
  );
  const values = [
    title,
    toString(payload.creator?.name ?? payload.creator ?? payload.inventor_names) || null,
    toYear(payload.year ?? payload.registration_year),
    applicationNumber,
    iprType,
  ];
  if (request.action === 'add') {
    await connection.query(
      `INSERT INTO intellectual_properties
       (title, inventor_names, registration_year, application_number, ipr_type)
       VALUES (?, ?, ?, ?, ?)`,
      values
    );
  } else {
    await connection.query(
      `UPDATE intellectual_properties
       SET title = ?, inventor_names = ?, registration_year = ?, application_number = ?, ipr_type = ?
       WHERE id = ?`,
      [...values, targetId]
    );
  }
}

function registerAdminWorkflow(app, pool, options = {}) {
  const normalizeSubmission = (input) => {
    const { entity, action, targetId, payload, label } = input ?? {};
    if (!ENTITIES.has(entity) || !ACTIONS.has(action)) {
      throw new Error('Entity or action is invalid.');
    }
    if (action !== 'add' && !targetId) {
      throw new Error('A target record is required for edit and delete requests.');
    }
    if (action !== 'delete' && (!payload || typeof payload !== 'object' || Array.isArray(payload))) {
      throw new Error('A valid record payload is required.');
    }
    if (entity === 'projects' && action !== 'add') parseProjectRecordId(targetId);
    const requestLabel = toString(label ?? payload?.title ?? payload?.name);
    if (!requestLabel) throw new Error('A request label is required.');
    return {
      entity,
      action,
      targetId: targetId ? String(targetId) : null,
      payload: payload ? JSON.stringify(payload) : null,
      label: requestLabel.slice(0, 1000),
    };
  };

  const authenticate = async (req, res, next) => {
    try {
      const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
      if (!token || token.length > 200) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      const tokenHash = createHash('sha256').update(token).digest('hex');
      const [rows] = await pool.query(
        `SELECT u.id, u.name, u.email, u.role
         FROM auth_sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > NOW() AND u.status = 'active'
         LIMIT 1`,
        [tokenHash]
      );
      if (!rows[0]) return res.status(401).json({ error: 'Session expired or invalid.' });
      req.authUser = rows[0];
      req.authTokenHash = tokenHash;
      next();
    } catch (error) {
      next(error);
    }
  };

  const requireRole = (...roles) => (req, res, next) => {
    if (!req.authUser) return res.status(401).json({ error: 'Authentication required.' });
    if (!roles.includes(req.authUser.role)) {
      return res.status(403).json({ error: 'You do not have permission for this action.' });
    }
    next();
  };

  app.post('/auth/login', async (req, res) => {
    try {
      const username = toString(req.body?.username).toLowerCase();
      const password = String(req.body?.password ?? '');
      const requestedRole = toString(req.body?.role).toLowerCase();
      if (!username || !password) return res.status(400).json({ error: 'Username and password are required.' });
      if (requestedRole && !['admin', 'operator'].includes(requestedRole)) {
        return res.status(400).json({ error: 'Role must be admin or operator.' });
      }
      const [rows] = await pool.query(
        `SELECT id, name, email, password_hash, role
         FROM users
         WHERE (email = ? OR SUBSTRING_INDEX(LOWER(email), '@', 1) = ?)
           AND status = 'active' AND role IN ('admin', 'operator')
           AND (? = '' OR role = ?)
         ORDER BY (LOWER(email) = ?) DESC
         LIMIT 2`,
        [username, username, requestedRole, requestedRole, username]
      );
      const user = rows.find((row) => String(row.email).toLowerCase() === username) ??
        (rows.length === 1 ? rows[0] : null);
      if (!user || !isValidPasswordHash(user.password_hash) ||
          !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'Username or password is incorrect.' });
      }
      const token = randomBytes(32).toString('base64url');
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      const tokenHash = createHash('sha256').update(token).digest('hex');
      await pool.query(
        'INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
        [tokenHash, user.id, expiresAt]
      );
      res.json({
        token,
        expiresAt: expiresAt.toISOString(),
        user: { id: Number(user.id), name: user.name, email: user.email, role: user.role },
      });
    } catch (error) {
      console.error('Authentication login failed:', error);
      res.status(500).json({ error: 'Unable to sign in.' });
    }
  });

  app.get('/auth/me', authenticate, (req, res) => {
    res.json({
      user: {
        id: Number(req.authUser.id),
        name: req.authUser.name,
        email: req.authUser.email,
        role: req.authUser.role,
      },
    });
  });

  app.post('/auth/change-password', authenticate, async (req, res) => {
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required.' });
    }
    if (currentPassword.length > 1024) {
      return res.status(400).json({ error: 'Current password is too long.' });
    }
    if (
      newPassword.length < 8 ||
      newPassword.length > 128 ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      return res.status(400).json({
        error: 'New password must be 8 to 128 characters and include a number and a symbol.',
      });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        `SELECT password_hash FROM users
         WHERE id = ? AND status = 'active'
         LIMIT 1 FOR UPDATE`,
        [req.authUser.id]
      );
      const user = rows[0];
      if (!user || !isValidPasswordHash(user.password_hash) ||
          !verifyPassword(currentPassword, user.password_hash)) {
        await connection.rollback();
        return res.status(400).json({ error: 'Current password is incorrect.' });
      }
      if (currentPassword === newPassword) {
        await connection.rollback();
        return res.status(400).json({ error: 'New password must be different from the current password.' });
      }

      await connection.query(
        'UPDATE users SET password_hash = ? WHERE id = ?',
        [hashPassword(newPassword), req.authUser.id]
      );
      await connection.query(
        'DELETE FROM auth_sessions WHERE user_id = ? AND token_hash <> ?',
        [req.authUser.id, req.authTokenHash]
      );
      await connection.commit();
      res.json({ ok: true });
    } catch (error) {
      await connection.rollback();
      console.error('Password change failed:', error);
      res.status(500).json({ error: 'Unable to change password.' });
    } finally {
      connection.release();
    }
  });

  app.post('/auth/logout', authenticate, async (req, res) => {
    try {
      await pool.query('DELETE FROM auth_sessions WHERE token_hash = ?', [req.authTokenHash]);
      res.json({ ok: true });
    } catch (error) {
      console.error('Authentication logout failed:', error);
      res.status(500).json({ error: 'Unable to sign out.' });
    }
  });

  app.get('/admin/researchers/:id/publications', authenticate, requireRole('admin', 'operator'), async (req, res) => {
    try {
      const researcherId = Number(req.params.id);
      const page = Number(req.query.page ?? '1');
      if (!Number.isSafeInteger(researcherId) || researcherId < 1 ||
          !Number.isSafeInteger(page) || page < 1 ||
          !Number.isSafeInteger((page - 1) * 10)) {
        return res.status(400).json({ error: 'Researcher ID or page is invalid.' });
      }

      const pageSize = 10;
      const [[count]] = await pool.query(
        'SELECT COUNT(*) AS total FROM publication_researchers WHERE researcher_id = ?',
        [researcherId]
      );
      const [publications] = await pool.query(
        `SELECT p.id, p.title, p.publication_date, p.journal_or_publisher,
                p.citation_count, p.doi, p.review_status
         FROM publication_researchers pr
         INNER JOIN publications p ON p.id = pr.publication_id
         WHERE pr.researcher_id = ?
         ORDER BY p.publication_date DESC, p.id DESC
         LIMIT ? OFFSET ?`,
        [researcherId, pageSize, (page - 1) * pageSize]
      );
      res.json({ data: publications, total: Number(count.total), page, pageSize });
    } catch (error) {
      console.error('Assigned researcher publications load failed:', error);
      res.status(500).json({ error: 'Unable to load assigned publications.' });
    }
  });

  app.get('/admin/researchers/:id/sdgs', authenticate, requireRole('admin', 'operator'), async (req, res) => {
    try {
      const researcherId = Number(req.params.id);
      if (!Number.isSafeInteger(researcherId) || researcherId < 1) {
        return res.status(400).json({ error: 'Researcher ID is invalid.' });
      }

      const [sdgs] = await pool.query(
        `SELECT s.sdg_number AS number, s.title AS label,
                COUNT(DISTINCT p.id) AS publications
         FROM publication_researchers pr
         INNER JOIN publications p ON p.id = pr.publication_id
         INNER JOIN publication_sdgs ps ON ps.publication_id = p.id
         INNER JOIN sdgs s ON s.id = ps.sdg_id
         WHERE pr.researcher_id = ?
         GROUP BY s.id, s.sdg_number, s.title
         ORDER BY s.sdg_number`,
        [researcherId]
      );
      res.json({
        data: sdgs.map((sdg) => ({
          num: String(sdg.number).padStart(2, '0'),
          label: sdg.label,
          pubs: Number(sdg.publications),
        })),
      });
    } catch (error) {
      console.error('Assigned researcher SDGs load failed:', error);
      res.status(500).json({ error: 'Unable to load researcher SDG alignments.' });
    }
  });

  app.get('/admin/records/:entity', authenticate, requireRole('admin', 'operator'), async (req, res) => {
    try {
      if (!ENTITIES.has(req.params.entity)) return res.status(404).json({ error: 'Unknown entity.' });
      res.json({
        data: await loadRecords(pool, req.params.entity, {
          getLecturerRoster: options.getLecturerRoster,
          normalizeLecturerName: options.normalizeLecturerName,
        }),
      });
    } catch (error) {
      console.error('Admin record load failed:', error);
      res.status(500).json({ error: 'Unable to load records.' });
    }
  });

  app.get('/admin/requests', authenticate, requireRole('admin'), async (_req, res) => {
    try {
      const [rows] = await pool.query(`
        SELECT q.id, q.entity, q.action, q.target_id AS targetId, q.payload, q.label,
               u.name AS \`by\`, UNIX_TIMESTAMP(q.created_at) * 1000 AS createdAt,
               q.status, q.decision_note AS decisionNote,
               reviewer.name AS decidedBy,
               UNIX_TIMESTAMP(q.decided_at) * 1000 AS decidedAt
        FROM admin_change_requests q
        INNER JOIN users u ON u.id = q.submitted_by
        LEFT JOIN users reviewer ON reviewer.id = q.decided_by
        ORDER BY q.created_at DESC, q.id DESC
      `);
      const requests = [];
      const resolved = [];
      for (const row of rows) {
        const request = {
          ...row,
          id: String(row.id),
          createdAt: Number(row.createdAt),
          decidedAt: row.decidedAt === null ? null : Number(row.decidedAt),
        };
        delete request.status;
        if (row.status === 'pending') requests.push(request);
        else resolved.push({
          ...request,
          decision: row.status,
          decidedBy: row.decidedBy,
          decisionNote: row.decisionNote,
        });
      }
      res.json({ requests, resolved });
    } catch (error) {
      console.error('Admin approval queue load failed:', error);
      res.status(500).json({ error: 'Unable to load approval requests.' });
    }
  });

  app.post('/operator/requests', authenticate, requireRole('operator'), async (req, res) => {
    try {
      const request = normalizeSubmission(req.body);
      const [result] = await pool.query(
        `INSERT INTO admin_change_requests
         (entity, action, target_id, payload, label, submitted_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          request.entity,
          request.action,
          request.targetId,
          request.payload,
          request.label,
          req.authUser.id,
        ]
      );
      res.status(201).json({ id: String(result.insertId) });
    } catch (error) {
      if (error instanceof Error && /invalid|required|valid record/i.test(error.message)) {
        return res.status(400).json({ error: error.message });
      }
      console.error('Operator request submission failed:', error);
      res.status(500).json({ error: 'Unable to submit the change request.' });
    }
  });

  app.post('/operator/requests/bulk', authenticate, requireRole('operator'), async (req, res) => {
    const submissions = req.body?.requests;
    if (!Array.isArray(submissions) || submissions.length === 0 || submissions.length > 500) {
      return res.status(400).json({ error: 'Submit between 1 and 500 records per import batch.' });
    }
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const ids = [];
      for (const submission of submissions) {
        const request = normalizeSubmission({ ...submission, entity: req.body.entity });
        const [result] = await connection.query(
          `INSERT INTO admin_change_requests
           (entity, action, target_id, payload, label, submitted_by)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            request.entity,
            request.action,
            request.targetId,
            request.payload,
            request.label,
            req.authUser.id,
          ]
        );
        ids.push(String(result.insertId));
      }
      await connection.commit();
      res.status(201).json({ ids });
    } catch (error) {
      await connection.rollback();
      if (error instanceof Error && /invalid|required|valid record/i.test(error.message)) {
        return res.status(400).json({ error: error.message });
      }
      console.error('Operator bulk request submission failed:', error);
      res.status(500).json({ error: 'Unable to submit the import batch.' });
    } finally {
      connection.release();
    }
  });

  app.delete('/admin/requests/:id', authenticate, requireRole('admin'), async (req, res) => {
    const requestId = Number(req.params.id);
    if (!Number.isSafeInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ error: 'Request ID is invalid.' });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        `SELECT status FROM admin_change_requests
         WHERE id = ?
         FOR UPDATE`,
        [requestId]
      );
      if (!rows[0]) {
        await connection.rollback();
        return res.status(404).json({ error: 'Approval history was not found.' });
      }
      if (!['approved', 'rejected'].includes(rows[0].status)) {
        await connection.rollback();
        return res.status(409).json({ error: 'Pending requests cannot be deleted from history.' });
      }

      await connection.query('DELETE FROM admin_change_requests WHERE id = ?', [requestId]);
      await connection.commit();
      res.json({ ok: true, id: String(requestId) });
    } catch (error) {
      await connection.rollback();
      console.error('Admin approval history deletion failed:', error);
      res.status(500).json({ error: 'Unable to delete approval history.' });
    } finally {
      connection.release();
    }
  });

  app.post('/admin/requests/:id/decision', authenticate, requireRole('admin'), async (req, res) => {
    const decision = req.body?.decision;
    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be approved or rejected.' });
    }
    const requestId = Number(req.params.id);
    if (!Number.isSafeInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ error: 'Request ID is invalid.' });
    }
    const rawNote = toString(req.body?.note ?? req.body?.decisionNote ?? '');
    const decisionNote = rawNote ? rawNote.slice(0, 1000) : null;

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        `SELECT id, entity, action, target_id, payload
         FROM admin_change_requests
         WHERE id = ? AND status = 'pending'
         FOR UPDATE`,
        [requestId]
      );
      const request = rows[0];
      if (!request) {
        await connection.rollback();
        return res.status(404).json({ error: 'Pending request was not found.' });
      }
      if (decision === 'approved') {
        if (request.entity === 'researchers') await applyResearcher(pool, connection, request);
        else if (request.entity === 'publications') await applyPublication(pool, connection, request);
        else if (request.entity === 'projects') await applyProject(connection, request);
        else if (request.entity === 'ipr') await applyIpr(connection, request);
        else throw new Error('Unsupported entity in approval request.');
      }
      await connection.query(
        `UPDATE admin_change_requests
         SET status = ?, decision_note = ?, decided_by = ?, decided_at = NOW()
         WHERE id = ?`,
        [decision, decisionNote, req.authUser.id, requestId]
      );
      await connection.commit();
      res.json({ ok: true, decision, decisionNote });
    } catch (error) {
      await connection.rollback();
      console.error('Admin request decision failed:', error);
      res.status(400).json({ error: error.message || 'Unable to process the request.' });
    } finally {
      connection.release();
    }
  });
}

module.exports = {
  registerAdminWorkflow,
  verifyPassword,
};
