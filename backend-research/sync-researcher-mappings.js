const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { readSheet } = require('read-excel-file/node');

const ROOT = __dirname;
const WORKBOOK = path.join(ROOT, 'DATA BARU', 'Nama dan ID Dosen UNIB_SDGs.xlsx');
const MODEL_PATH = path.join(ROOT, 'model relasi siap', 'model.json');
const MAPPING_PATH = path.join(ROOT, 'model relasi siap', 'researcher_mappings.json');

function getJson(url, attempt = 1) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`${url} returned HTTP ${response.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(new Error(`Invalid JSON from ${url}: ${error.message}`));
        }
      });
    });
    request.setTimeout(15000, () => request.destroy(new Error(`Request timed out: ${url}`)));
    request.on('error', (error) => {
      if (error.code === 'ECONNRESET' && attempt < 3) {
        setTimeout(() => getJson(url, attempt + 1).then(resolve, reject), attempt * 250);
        return;
      }
      reject(new Error(`Request failed for ${url}: ${error.message}`));
    });
  });
}

function normalizeName(value) {
  return String(value || '').normalize('NFKC').toLocaleLowerCase('id').trim().replace(/\s+/g, ' ');
}

function nameTokens(value) {
  return normalizeName(value).split(' ').filter(Boolean).map((token) => token.replace(/\.$/, ''));
}

function matchesInitialsAndSurname(sourceLabel, sintaName) {
  const label = nameTokens(sourceLabel);
  const profile = nameTokens(sintaName);
  if (label.length < 2 || profile.length < 2 || label.at(-1) !== profile.at(-1)) return false;
  const initials = label.slice(0, -1).flatMap((token) => [...token]);
  return initials.length <= profile.length - 1 &&
    initials.every((initial, index) => profile[index].startsWith(initial));
}

function normalizePublicationTitle(value) {
  return normalizeName(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function getPublicationYears(publication) {
  const sourceValues = [
    publication.year,
    publication.publication_year,
    publication.publication_date,
    publication.journal_or_publisher,
  ];
  return new Set(sourceValues.flatMap((value) =>
    String(value || '').match(/\b(?:19|20)\d{2}\b/g) || []
  ));
}

function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

async function main() {
  const rows = await readSheet(WORKBOOK, 'DATA_KESELURUHAN');
  if (rows.length < 2) throw new Error('Sheet DATA_KESELURUHAN has no researcher rows.');
  const headers = rows[0].map((value) => String(value || '').trim());
  const nameIndex = headers.indexOf('NAMA_LENGKAP');
  const sintaIdIndex = headers.indexOf('SINTA_ID');
  if (nameIndex < 0 || sintaIdIndex < 0) throw new Error('SINTA workbook is missing NAMA_LENGKAP or SINTA_ID.');

  const sintaProfiles = rows.slice(1).map((row, index) => ({
    name: String(row[nameIndex] || '').trim(),
    sintaId: String(row[sintaIdIndex] || '').trim(),
    excelRow: index + 2,
  })).filter((profile) => profile.name && profile.sintaId);
  const researcherResponse = await getJson('http://127.0.0.1:3000/researchers');
  const researchers = researcherResponse.data || researcherResponse;
  const webBySintaId = groupBy(
    researchers.filter((researcher) => researcher.sinta_id),
    (researcher) => String(researcher.sinta_id).trim()
  );
  const sintaById = groupBy(sintaProfiles, (profile) => profile.sintaId);
  const profiles = [];
  for (const profile of sintaProfiles) {
    const sintaRows = sintaById.get(profile.sintaId);
    const webRows = webBySintaId.get(profile.sintaId) || [];
    if (sintaRows.length !== 1 || webRows.length !== 1) continue;
    profiles.push({
      ...profile,
      researcherId: String(webRows[0].id),
      displayName: String(webRows[0].full_name || webRows[0].name || profile.name),
      department: String(webRows[0].department || ''),
    });
  }

  const catalog = await getJson('http://127.0.0.1:8768/api/catalog');
  const model = JSON.parse(await fs.readFile(MODEL_PATH, 'utf8'));
  const authorsByName = groupBy(catalog.authors, (author) => normalizeName(author.name));
  const profilesByName = groupBy(profiles, (profile) => normalizeName(profile.name));
  const exactPairs = [];
  let ambiguousExactMatchesSkipped = 0;
  for (const [name, authors] of authorsByName) {
    const matches = profilesByName.get(name) || [];
    if (authors.length === 1 && matches.length === 1) {
      exactPairs.push({ author: authors[0], profile: matches[0] });
    } else if (authors.length === 1 && matches.length > 1) {
      ambiguousExactMatchesSkipped += 1;
    }
  }

  const exactSintaIds = new Set(exactPairs.map((pair) => pair.profile.sintaId));
  const initialsPairs = [];
  const ambiguousInitialsPairs = [];
  for (const authors of authorsByName.values()) {
    if (authors.length !== 1) continue;
    const author = authors[0];
    if (profilesByName.has(normalizeName(author.name))) continue;
    const matches = profiles.filter((profile) => matchesInitialsAndSurname(author.name, profile.name));
    if (matches.length === 1 && !exactSintaIds.has(matches[0].sintaId)) {
      initialsPairs.push({ author, profile: matches[0] });
    } else if (matches.length > 1) {
      ambiguousInitialsPairs.push({ author, profiles: matches });
    }
  }

  const groupedInitialsPairs = groupBy(initialsPairs, (pair) => pair.profile.sintaId);
  const uniqueInitialsPairs = [...groupedInitialsPairs.values()]
    .filter((pairs) => pairs.length === 1)
    .map((pairs) => pairs[0]);
  const worksById = new Map(model.tables.works.map((work) => [work.work_id, work]));
  const workIdsByAuthor = groupBy(model.tables.authorships, (row) => row.author_id);
  const ambiguousProfiles = new Map(
    ambiguousInitialsPairs.flatMap(({ profiles: matchedProfiles }) =>
      matchedProfiles.map((profile) => [profile.researcherId, profile])
    )
  );
  const profilePublications = new Map();
  for (const profile of ambiguousProfiles.values()) {
    const response = await getJson(`http://127.0.0.1:3000/researchers/${profile.researcherId}`);
    const researcher = response.data || response;
    profilePublications.set(profile.researcherId, Array.isArray(researcher.publications)
      ? researcher.publications
      : []);
  }

  const evidencePairs = [];
  let ambiguousInitialsMatchesSkipped = 0;
  for (const { author, profiles: matchedProfiles } of ambiguousInitialsPairs) {
    const authorWorks = (workIdsByAuthor.get(author.author_id) || [])
      .map((row) => worksById.get(row.work_id))
      .filter(Boolean);
    const profileEvidence = matchedProfiles.map((profile) => {
      const publications = profilePublications.get(profile.researcherId) || [];
      const publicationByTitle = groupBy(
        publications.filter((publication) => publication.title),
        (publication) => normalizePublicationTitle(publication.title)
      );
      const evidence = authorWorks.flatMap((work) => {
        const workYear = String(work.year || '').trim();
        if (!/^\d{4}$/.test(workYear)) return [];
        const matches = publicationByTitle.get(normalizePublicationTitle(work.title)) || [];
        const publication = matches.find((candidate) => getPublicationYears(candidate).has(workYear));
        return publication ? [{ workId: work.work_id, publicationId: String(publication.id) }] : [];
      });
      return { author, profile, evidence };
    }).filter((candidate) => candidate.evidence.length > 0);

    if (profileEvidence.length === 1) {
      evidencePairs.push(profileEvidence[0]);
    } else {
      ambiguousInitialsMatchesSkipped += 1;
    }
  }
  const groupedEvidencePairs = groupBy(evidencePairs, (pair) => pair.profile.sintaId);
  const uniqueEvidencePairs = [...groupedEvidencePairs.values()]
    .filter((pairs) => pairs.length === 1)
    .map((pairs) => pairs[0]);
  ambiguousInitialsMatchesSkipped += evidencePairs.length - uniqueEvidencePairs.length;

  const current = JSON.parse(await fs.readFile(MAPPING_PATH, 'utf8'));
  const mappings = Object.fromEntries(
    Object.entries(current.researchers || {})
      .filter(([, mapping]) => [
        'user_confirmed',
        'database_researcher_id',
      ].includes(mapping.confirmation))
  );

  const addCandidate = (pair, confirmation, matchMethod, evidence = []) => {
    const { author, profile } = pair;
    if (mappings[profile.researcherId]) return false;
    if (Object.values(mappings).some((mapping) => mapping.sinta_id === profile.sintaId)) return false;
    mappings[profile.researcherId] = {
      author_id: author.author_id,
      source_label: author.name,
      display_name: profile.displayName,
      sinta_name: profile.name,
      sinta_id: profile.sintaId,
      department: profile.department,
      confirmation,
      match_method: matchMethod,
      ...(evidence.length > 0 ? {
        matching_model_work_ids: [...new Set(evidence.map((item) => item.workId))],
        matching_portal_publication_ids: [...new Set(evidence.map((item) => item.publicationId))],
      } : {}),
    };
    return true;
  };
  for (const pair of exactPairs) addCandidate(pair, 'exact_name_match_candidate', 'exact_unique_name');
  for (const pair of uniqueInitialsPairs) addCandidate(pair, 'initials_surname_match_candidate', 'unique_initial_surname');
  const publicationEvidenceMappings = uniqueEvidencePairs.filter((pair) =>
    addCandidate(
      pair,
      'initials_surname_match_candidate',
      'unique_publication_title_and_year',
      pair.evidence
    )
  );

  const sortedMappings = Object.fromEntries(
    Object.entries(mappings).sort(([left], [right]) => Number(left) - Number(right))
  );
  await fs.writeFile(MAPPING_PATH, `${JSON.stringify({
    schema_version: 1,
    researchers: sortedMappings,
  }, null, 2)}\n`, 'utf8');

  const values = Object.values(sortedMappings);
  console.log(JSON.stringify({
    exactNameCandidates: values.filter((mapping) => mapping.confirmation === 'exact_name_match_candidate').length,
    initialsSurnameCandidates: values.filter((mapping) => mapping.confirmation === 'initials_surname_match_candidate').length,
    publicationEvidenceCandidates: publicationEvidenceMappings.length,
    confirmedMappings: values.filter((mapping) => mapping.confirmation === 'user_confirmed').length,
    sintaProfilesJoinedToWeb: profiles.length,
    ambiguousExactMatchesSkipped,
    ambiguousInitialsMatchesSkipped,
    conflictingLabelsForOneSintaProfileSkipped: initialsPairs.length - uniqueInitialsPairs.length,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
