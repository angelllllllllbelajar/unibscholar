const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const db = require('./db');
const { readSheet } = require('read-excel-file/node');
const importResearchers = require('./import-researchers');
const { cleanIprNumber, normalizeIprTypeFromNumber } = require('./ipr-type-utils');

const dataDirectory = path.join(__dirname, 'DATA BARU');
const isDryRun = process.argv.includes('--dry-run');
const isStudyCentersOnly = process.argv.includes('--study-centers-only');
const isProjectMetadataOnly = process.argv.includes('--project-metadata-only');
const isIntellectualPropertiesOnly = process.argv.includes('--intellectual-properties-only');
const intellectualPropertyDuplicateApplications = new Set([
  'EC002025145871',
  'EC002025078670',
  'EC002025132855',
  'EC002025048915',
  'EC002025134827',
  'EC002025056166',
  'EC002025186983',
  'EC00202303579',
]);

function text(value, maxLength = 1000) {
  if (value === null || value === undefined) return null;
  const normalized = value instanceof Date ? value.toISOString() : String(value).trim();
  if (!normalized) return null;
  if (Buffer.byteLength(normalized, 'utf8') <= maxLength) return normalized;

  let result = '';
  for (const character of normalized) {
    if (Buffer.byteLength(result, 'utf8') + Buffer.byteLength(character, 'utf8') > maxLength) break;
    result += character;
  }
  return result || null;
}

function number(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  let normalized = String(value).trim().replace(/[^\d,.-]/g, '');
  if (!normalized) return null;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '');
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function integer(value) {
  const parsed = number(value);
  return parsed !== null && Number.isInteger(parsed) ? parsed : null;
}

function year(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.getUTCFullYear();
  const normalized = text(value, 30);
  if (!normalized) return null;
  const match = normalized.match(/(?:19|20)\d{2}/);
  if (match) return Number(match[0]);
  const parsed = integer(normalized);
  return parsed !== null && parsed >= 1000 && parsed <= 9999 ? parsed : null;
}

function date(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  const normalized = String(value).trim();
  const onlyYear = normalized.match(/^(\d{4})$/);
  if (onlyYear) return `${onlyYear[1]}-01-01`;

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

function dateTime(value) {
  if (typeof value === 'string' && value.trim()) {
    const parsedDateTime = new Date(value);
    if (!Number.isNaN(parsedDateTime.getTime())) {
      return parsedDateTime.toISOString().slice(0, 19).replace('T', ' ');
    }
  }
  const parsed = date(value);
  if (!parsed) return null;
  if (value instanceof Date) {
    return `${parsed} ${value.toISOString().slice(11, 19)}`;
  }
  return `${parsed} 00:00:00`;
}

function jsonText(value) {
  if (value === null || value === undefined || value === '') return null;
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function doi(value) {
  const normalized = text(value, 150);
  if (!normalized) return null;
  return normalized
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim()
    .toLowerCase() || null;
}

function publicationYear(value) {
  return date(value) || (year(value) ? `${year(value)}-01-01` : null);
}

function scholarImportKey(publication) {
  const normalizedTitle = text(publication.title, 300).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
  const identity = `${normalizedTitle}|${publication.publication_date || ''}`;
  const hash = crypto.createHash('sha256').update(identity).digest('hex');
  return `GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx:GOOGLE SCHOLAR:title:${hash}`;
}

function sintaLevel(value) {
  const normalized = text(value, 50);
  const match = normalized && normalized.match(/(?:SINTA\s*)?(?:S)?(\d+)/i);
  if (!match) return null;
  const parsed = Number(match[1]);
  return parsed >= 1 && parsed <= 6 ? parsed : null;
}

function sdgNumbers(...values) {
  const found = new Set();
  for (const value of values) {
    const normalized = text(value);
    if (!normalized) continue;
    for (const match of normalized.matchAll(/SDG\s*[-:]?\s*(\d{1,2})/gi)) {
      const parsed = Number(match[1]);
      if (parsed >= 1 && parsed <= 17) found.add(parsed);
    }
  }
  return [...found];
}

function projectKeywords(...values) {
  const found = new Map();
  for (const value of values) {
    for (const keyword of String(value ?? '').split(/[;,|\r\n]+/)) {
      const normalized = keyword.trim();
      const key = normalized.toLocaleLowerCase('id');
      if (key) found.set(key, normalized);
    }
  }
  return found.size ? [...found.values()].join(', ') : null;
}

async function readRecords(fileName, sheetName, requiredHeaders, mapRow) {
  const filePath = path.join(dataDirectory, fileName);
  if (!fs.existsSync(filePath)) throw new Error(`File Excel tidak ditemukan: ${fileName}`);

  const rows = await readSheet(filePath, sheetName);
  if (!rows.length) throw new Error(`Sheet ${sheetName} kosong pada ${fileName}.`);

  const headers = rows[0].map((header) => String(header ?? '').trim());
  const missing = requiredHeaders.filter((header) => !headers.includes(header));
  if (missing.length) {
    throw new Error(`Kolom ${missing.join(', ')} tidak ditemukan di ${fileName} / ${sheetName}.`);
  }

  return rows.slice(1).map((cells, index) => {
    const row = Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? null]));
    return { rowNumber: index + 2, data: mapRow(row) };
  });
}

const trackedDatasets = [
  {
    table: 'research_records',
    file: 'semua_researches_UNIB_SDGs.xlsx',
    legacyFiles: ['semua_researches_UNIB.xlsx'],
    sheet: 'Data (unik)',
    required: ['judul_penelitian', 'tahun'],
    map: (row) => ({
      title: text(row.judul_penelitian, 1000),
      research_year: year(row.tahun),
      lead_researcher_name: text(row.ketua_peneliti, 200),
      member_researchers_text: text(row.anggota_peneliti, 60000),
      scheme_name: text(row.skema_penelitian, 255),
      scheme_code: text(row.kode_skema, 100),
      funding_source: text(row.sumber_dana, 255),
      funding_amount: number(row.jumlah_dana_angka),
      keywords: projectKeywords(row.KATA_KUNCI_TERDETEKSI),
      sdg_numbers: text(sdgNumbers(
        row.SDG_UTAMA,
        row.SDG_TERKAIT_LAINNYA,
        row.SEMUA_SDG
      ).join(','), 100),
      source_page: integer(row.halaman_ke),
      source_row_order: integer(row.urutan_di_halaman),
      quality_note: text(row.catatan_kualitas, 60000),
      duplicate_reference: text(row.duplikat_dari, 255),
    }),
  },
  {
    table: 'community_services',
    file: 'semua_services_UNIB_SDGs.xlsx',
    legacyFiles: ['semua_services_UNIB.xlsx'],
    sheet: 'Tanpa Duplikat',
    required: ['judul_pengabdian', 'tahun'],
    map: (row) => ({
      source_record_id: text(row.id_pengabdian, 100),
      title: text(row.judul_pengabdian, 1000),
      activity_year: year(row.tahun),
      leader_name: text(row.ketua, 200),
      member_names: text(row.anggota, 60000),
      all_personnel_text: text(row.semua_personil, 60000),
      personnel_profiles_json: jsonText(row.profil_personil_json),
      scheme: text(row.skema, 255),
      activity_type: text(row.jenis_kegiatan, 150),
      funding_source: text(row.sumber_dana, 255),
      budget_amount: number(row.jumlah_dana_rupiah),
      budget_text: text(row.jumlah_dana_teks, 255),
      affiliation: text(row.afiliasi, 255),
      activity_status: text(row.status, 100),
      location: text(row.lokasi, 60000),
      partners: text(row.mitra, 60000),
      beneficiaries: text(row.penerima_manfaat, 60000),
      field_name: text(row.bidang, 150),
      method: text(row.metode, 60000),
      outputs: text(row.luaran, 60000),
      start_date: date(row.tanggal_mulai),
      end_date: date(row.tanggal_selesai),
      contract_number: text(row.nomor_kontrak, 150),
      summary: text(row.ringkasan, 16000000),
      keywords: projectKeywords(row.kata_kunci, row.KATA_KUNCI_TERDETEKSI),
      sdg_numbers: text(sdgNumbers(
        row.SDG_UTAMA,
        row.SDG_TERKAIT_LAINNYA,
        row.SEMUA_SDG
      ).join(','), 100),
      detail_url: text(row.url_detail, 1000),
      source_url: text(row.url_sumber, 1000),
      source_page: integer(row.halaman_ke),
      source_row_order: integer(row.urutan_di_halaman),
      metadata_json: jsonText(row.metadata_tambahan_json),
      links_json: jsonText(row.tautan_json),
      raw_text: text(row.teks_asli, 16000000),
      content_hash: text(row.hash_kartu, 64),
      detail_status: text(row.detail_status, 100),
      detail_text: text(row.detail_teks, 16000000),
      detail_metadata_json: jsonText(row.detail_metadata_json),
      detail_links_json: jsonText(row.detail_tautan_json),
      duplicate_reference: text(row.duplikat_dari, 100),
      collected_at: dateTime(row.diambil_pada),
    }),
  },
  {
    table: 'intellectual_properties',
    file: 'sinta_ipr_402_SDGs.xlsx',
    legacyFiles: ['sinta_ipr_402.xlsx'],
    sheet: 'SINTA IPR',
    required: ['Judul', 'Inventor'],
    map: (row) => {
      const applicationNumber = cleanIprNumber(text(row['Nomor Permohonan'], 100));
      const iprType = text(normalizeIprTypeFromNumber(applicationNumber, text(row['Jenis IPR'], 150)), 150);
      return {
        title: text(row.Judul, 1000),
        inventor_names: text(row.Inventor, 60000),
        holder_description: text(row['Pemegang / Keterangan'], 60000),
        registration_year: year(row.Tahun),
        application_number: applicationNumber,
        ipr_type: iprType,
        source_page: null,
        source_url: text(row['Halaman Sumber'], 1000),
      };
    },
  },
];

const publicationDatasets = [
  {
    file: 'export_book_lengkap_SDGs.xlsx', legacyFiles: ['export_book_lengkap.xlsx'],
    sheet: 'Data', source: 'sinta', type: 'book',
    required: ['TITLE', 'TAHUN TERBIT'],
    map: (row) => ({
      title: text(row.TITLE, 300),
      publication_type: 'book',
      publication_date: publicationYear(row['TAHUN TERBIT']),
      journal_or_publisher: text(row.PENERBIT || row.TEMPAT_TERBIT, 255),
      page_range: text(row.PAGE, 30),
      isbn: text(row.ISBN, 30),
      source_identifier: text(row.ISBN, 150),
      authors_text: text(row.AUTHOR, 60000),
      external_url: null,
      doi: null,
      citation_count: 0,
      quartile: null,
      sinta_level: null,
      sdg_numbers: sdgNumbers(row.SDG_UTAMA, row.SDG_TERKAIT_LAINNYA, row.SEMUA_SDG),
    }),
  },
  {
    file: 'export_scopus_publication_lengkap_SDGs.xlsx', legacyFiles: ['export_scopus_publication_lengkap.xlsx'],
    sheet: 'Data', source: 'scopus', type: 'journal',
    required: ['IDENTIFIER', 'TITLE', 'YEAR'],
    map: (row) => ({
      title: text(row.TITLE, 300),
      publication_type: 'journal',
      publication_date: publicationYear(row.YEAR),
      journal_or_publisher: text(row.PUBLICATION_NAME, 255),
      source_identifier: text(row.IDENTIFIER, 150),
      authors_text: text(row.CREATOR, 60000),
      external_url: null,
      doi: null,
      isbn: null,
      citation_count: integer(row.CITATION) ?? 0,
      quartile: /^Q[1-4]$/i.test(text(row.QUARTILE, 10) || '') ? text(row.QUARTILE, 2).toUpperCase() : null,
      sinta_level: null,
      sdg_numbers: sdgNumbers(row.SDG_UTAMA, row.SDG_TERKAIT_LAINNYA, row.SEMUA_SDG),
    }),
  },
  {
    file: 'export_wos_publication_lengkap_SDGs.xlsx', legacyFiles: ['export_wos_publication_lengkap.xlsx'],
    sheet: 'Data', source: 'wos', type: 'journal',
    required: ['IDENTIFIER', 'TITLE', 'DATE PUBLISH'],
    map: (row) => ({
      title: text(row.TITLE, 300),
      publication_type: 'journal',
      publication_date: publicationYear(row['DATE PUBLISH']),
      journal_or_publisher: text(row.JOURNAL, 255),
      source_identifier: text(row.IDENTIFIER, 150),
      authors_text: text(row.AUTHOR, 60000),
      external_url: null,
      doi: null,
      isbn: null,
      citation_count: integer(row.CITATION) ?? 0,
      quartile: null,
      sinta_level: null,
      sdg_numbers: sdgNumbers(row.SDG_UTAMA, row.SDG_TERKAIT_LAINNYA, row.SEMUA_SDG),
    }),
  },
  {
    file: 'GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx', legacyFiles: ['GOOGLE SCHOLAR UNIB SDGs.xlsx'],
    sheet: 'GOOGLE SCHOLAR', source: 'scholar', type: 'journal',
    required: ['Judul Artikel', 'Tahun'],
    map: (row) => {
      const articleDoi = doi(row.DOI);
      return {
        title: text(row['Judul Artikel'], 300),
        publication_type: 'journal',
        publication_date: publicationYear(row.Tahun),
        journal_or_publisher: text(row['Jurnal / Sumber'], 255),
        source_identifier: text(row.DOI, 150),
        authors_text: text(row.Penulis, 60000),
        external_url: articleDoi ? `https://doi.org/${articleDoi}` : null,
        doi: articleDoi,
        isbn: null,
        citation_count: integer(row.Sitasi) ?? 0,
        quartile: null,
        sinta_level: null,
        researcher_sinta_id: text(row['ID SINTA'], 50),
        sdg_numbers: sdgNumbers(
          row.SDG_UTAMA,
          row.SDG_TERKAIT_LAINNYA,
          row.SEMUA_SDG,
          row['SDG Utama (Sementara)'],
          row['SDG Tambahan (Sementara)']
        ),
      };
    },
  },
  {
    file: 'hasil_garuda_SDGs.xlsx', legacyFiles: ['hasil_garuda.xlsx'],
    sheet: 'Garuda', source: 'national_node', type: 'journal',
    required: ['TITLE', 'DOI'],
    map: (row) => {
      const articleDoi = doi(row.DOI);
      return {
        title: text(row.TITLE, 300),
        publication_type: 'journal',
        publication_date: publicationYear(row['DATE PUBLISH']),
        journal_or_publisher: text(row.JOURNAL || row.PUBLISHER, 255),
        source_identifier: text(row.URL, 150),
        authors_text: text(row.AUTHORS, 60000),
        external_url: text(row.URL, 500) || (articleDoi ? `https://doi.org/${articleDoi}` : null),
        doi: articleDoi,
        isbn: null,
        citation_count: 0,
        quartile: null,
        sinta_level: sintaLevel(row.ACCREDITATION),
        sdg_numbers: sdgNumbers(row.SDG_UTAMA, row.SDG_TERKAIT_LAINNYA, row.SEMUA_SDG),
      };
    },
  },
];

const studyCenterWorkbook = {
  file: '17_SDGs_dan_Dosen_UNIB.xlsx',
  summarySheet: 'Ringkasan 17 SDGs',
  membersSheet: 'Semua SDG-Dosen',
};

async function importTrackedDataset(connection, dataset, preparedRows) {
  const sourceFile = dataset.file;
  const sourceFiles = [sourceFile, ...(dataset.legacyFiles || [])];
  const columns = [...Object.keys(preparedRows[0].data), 'source_file', 'source_row_number'];
  const [existingRows] = await connection.execute(
    `SELECT id, source_row_number, source_file
     FROM ${dataset.table}
     WHERE source_file IN (${sourceFiles.map(() => '?').join(', ')})
     ORDER BY source_file = ? ASC`,
    [...sourceFiles, sourceFile]
  );
  const existingByRow = new Map();
  for (const row of existingRows) {
    existingByRow.set(Number(row.source_row_number), Number(row.id));
  }
  let inserted = 0;
  let updated = 0;

  for (const item of preparedRows) {
    const values = columns.map((column) =>
      column === 'source_file' ? sourceFile : column === 'source_row_number' ? item.rowNumber : item.data[column]
    );
    const existingId = existingByRow.get(item.rowNumber);

    if (existingId) {
      const assignments = columns.map((column) => `${column} = ?`).join(', ');
      await connection.execute(
        `UPDATE ${dataset.table} SET ${assignments} WHERE id = ?`,
        [...values, existingId]
      );
      updated += 1;
    } else {
      const placeholders = columns.map(() => '?').join(', ');
      const [result] = await connection.execute(
        `INSERT INTO ${dataset.table} (${columns.join(', ')}) VALUES (${placeholders})`,
        values
      );
      existingByRow.set(item.rowNumber, Number(result.insertId));
      inserted += 1;
    }
  }

  const rowNumbers = preparedRows.map((item) => item.rowNumber);
  if (rowNumbers.length) {
    await connection.execute(
      `DELETE FROM ${dataset.table}
       WHERE source_file IN (${sourceFiles.map(() => '?').join(', ')})
         AND source_row_number NOT IN (${rowNumbers.map(() => '?').join(', ')})`,
      [...sourceFiles, ...rowNumbers]
    );
  } else {
    await connection.execute(
      `DELETE FROM ${dataset.table}
       WHERE source_file IN (${sourceFiles.map(() => '?').join(', ')})`,
      sourceFiles
    );
  }

  return { inserted, updated };
}

async function deleteImportedPublications(connection, dataset) {
  const sourceFiles = [dataset.file, ...(dataset.legacyFiles || [])];
  await connection.execute(
    `DELETE FROM publications
     WHERE source = ?
       AND (${sourceFiles.map(() => 'import_key LIKE ?').join(' OR ')})`,
    [dataset.source, ...sourceFiles.map((file) => `${file}:%`)]
  );
}

async function importPublicationDataset(connection, dataset, preparedRows, sdgIdByNumber, researcherIdBySinta) {
  const insertColumns = [
    'title', 'publication_type', 'publication_date', 'journal_or_publisher', 'source_identifier',
    'authors_text', 'external_url', 'doi', 'isbn', 'citation_count', 'quartile', 'sinta_level',
    'source', 'import_key',
  ];
  const updateColumns = insertColumns.filter((column) => !['source', 'import_key'].includes(column));
  const updateSql = updateColumns.map((column) => `${column} = ?`).join(', ');
  let inserted = 0;
  let updated = 0;
  let duplicateDoiSkipped = 0;
  let researcherLinksAdded = 0;
  let processed = 0;

  for (let offset = 0; offset < preparedRows.length; offset += 300) {
    const batch = preparedRows.slice(offset, offset + 300);
    const importKeys = batch.map((item) => item.importKey);
    const dois = batch.map((item) => item.data.doi).filter(Boolean);
    const clauses = [];
    const lookupValues = [];

    if (importKeys.length) {
      clauses.push(`import_key IN (${importKeys.map(() => '?').join(', ')})`);
      lookupValues.push(...importKeys);
    }
    if (dois.length) {
      clauses.push(`doi IN (${dois.map(() => '?').join(', ')})`);
      lookupValues.push(...dois);
    }

    const [existingRows] = await connection.execute(
      `SELECT id, doi, source, import_key FROM publications WHERE ${clauses.join(' OR ')}`,
      lookupValues
    );
    const byImportKey = new Map(existingRows.filter((row) => row.import_key).map((row) => [row.import_key, row]));
    const byDoi = new Map(
      existingRows
        .filter((row) => row.doi)
        .map((row) => [doi(row.doi), row])
    );

    for (const item of batch) {
      const values = insertColumns.map((column) =>
        column === 'source' ? dataset.source : column === 'import_key' ? item.importKey : item.data[column]
      );
      let existing = item.data.doi ? byDoi.get(doi(item.data.doi)) : null;
      if (existing && existing.source !== dataset.source) {
        duplicateDoiSkipped += 1;
      } else {
        existing ||= byImportKey.get(item.importKey);
        if (existing) {
          await connection.execute(
            `UPDATE publications SET ${updateSql} WHERE id = ?`,
            [...updateColumns.map((column) => item.data[column]), existing.id]
          );
          updated += 1;
        } else {
          const placeholders = insertColumns.map(() => '?').join(', ');
          const [result] = await connection.execute(
            `INSERT INTO publications (${insertColumns.join(', ')}) VALUES (${placeholders})`,
            values
          );
          existing = {
            id: Number(result.insertId),
            doi: item.data.doi,
            source: dataset.source,
            import_key: item.importKey,
          };
          if (item.data.doi) byDoi.set(doi(item.data.doi), existing);
          byImportKey.set(item.importKey, existing);
          inserted += 1;
        }
      }

      const publication = existing || (item.data.doi ? byDoi.get(doi(item.data.doi)) : null);
      if (publication?.id && item.data.sdg_numbers.length) {
        for (const sdgNumber of item.data.sdg_numbers) {
          const sdgId = sdgIdByNumber.get(sdgNumber);
          if (sdgId) {
            await connection.execute(
              'INSERT IGNORE INTO publication_sdgs (publication_id, sdg_id) VALUES (?, ?)',
              [publication.id, sdgId]
            );
          }
        }
      }

      const sintaId = item.data.researcher_sinta_id;
      const researcherId = sintaId ? researcherIdBySinta.get(sintaId) : null;
      if (publication?.id && researcherId) {
        const [linkResult] = await connection.execute(
          'INSERT IGNORE INTO publication_researchers (publication_id, researcher_id) VALUES (?, ?)',
          [publication.id, researcherId]
        );
        researcherLinksAdded += linkResult.affectedRows;
      }

      processed += 1;
      if (processed % 5000 === 0) {
        console.log(`  ${dataset.source}: ${processed}/${preparedRows.length} baris diproses...`);
      }
    }
  }

  return { inserted, updated, duplicateDoiSkipped, researcherLinksAdded };
}

async function prepareDataset(dataset) {
  const records = await readRecords(dataset.file, dataset.sheet, dataset.required, dataset.map);
  const valid = [];
  let missingTitles = 0;

  for (const item of records) {
    if (!item.data.title) {
      missingTitles += 1;
      continue;
    }
    valid.push(item);
  }

  return { records, valid, missingTitles };
}

async function preparePublicationDataset(dataset) {
  const prepared = await prepareDataset(dataset);
  const rows = prepared.valid.map((item) => ({
    ...item,
    importKey: `${dataset.file}:${dataset.sheet}:${item.rowNumber}`,
  }));

  if (dataset.source !== 'scholar') return { ...prepared, rows, ambiguousDois: new Set() };

  const titlesByDoi = new Map();
  for (const item of rows) {
    if (!item.data.doi) continue;
    if (!titlesByDoi.has(item.data.doi)) titlesByDoi.set(item.data.doi, new Set());
    titlesByDoi.get(item.data.doi).add(
      text(item.data.title, 300).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')
    );
  }

  const ambiguousDois = new Set(
    [...titlesByDoi.entries()]
      .filter(([, titles]) => titles.size > 1)
      .map(([articleDoi]) => articleDoi)
  );

  for (const item of rows) {
    if (item.data.doi && ambiguousDois.has(item.data.doi)) {
      item.data.source_identifier = item.data.doi;
      item.data.doi = null;
      item.data.external_url = null;
    }
    item.importKey = scholarImportKey(item.data);
  }

  return { ...prepared, rows, ambiguousDois };
}

async function prepareStudyCenterData() {
  const centers = await readRecords(
    studyCenterWorkbook.file,
    studyCenterWorkbook.summarySheet,
    ['SDG', 'NAMA SDG (INDONESIA)', 'NAMA SDG (ENGLISH)'],
    (row) => ({
      sdg_number: sdgNumbers(row.SDG)[0],
      name_indonesia: text(row['NAMA SDG (INDONESIA)'], 150),
      name_english: text(row['NAMA SDG (ENGLISH)'], 150),
    })
  );
  const members = await readRecords(
    studyCenterWorkbook.file,
    studyCenterWorkbook.membersSheet,
    ['SDG', 'SINTA_ID'],
    (row) => ({
      sdg_number: sdgNumbers(row.SDG)[0],
      sinta_id: text(row.SINTA_ID, 50),
    })
  );
  const centerNumbers = centers.map((item) => item.data.sdg_number);
  if (
    centers.length !== 17
    || centerNumbers.some((number) => !number || number < 1 || number > 17)
    || new Set(centerNumbers).size !== 17
    || centers.some((item) => !item.data.name_indonesia || !item.data.name_english)
  ) {
    throw new Error('Data pusat studi harus berisi tepat 17 SDG dengan nama Indonesia dan Inggris.');
  }
  if (members.some((item) => !item.data.sdg_number || !item.data.sinta_id)) {
    throw new Error('Baris anggota pusat studi memiliki SDG atau SINTA_ID yang kosong/tidak valid.');
  }
  if (members.some((item) => !centerNumbers.includes(item.data.sdg_number))) {
    throw new Error('Ada anggota pusat studi yang merujuk ke SDG tanpa data ringkasan.');
  }

  return { centers, members };
}

async function repairAmbiguousScholarRecords(connection, dataset, ambiguousDois) {
  let repaired = 0;
  const importPrefix = `${dataset.file}:${dataset.sheet}:`;

  for (const articleDoi of ambiguousDois) {
    const [existingRows] = await connection.execute(
      `SELECT id, title, publication_date
       FROM publications
       WHERE source = ? AND doi = ? AND import_key LIKE ?`,
      [dataset.source, articleDoi, `${importPrefix}%`]
    );

    for (const row of existingRows) {
      const importKey = scholarImportKey({
        title: row.title,
        publication_date: date(row.publication_date),
      });
      const [conflicts] = await connection.execute(
        'SELECT id FROM publications WHERE import_key = ? AND id <> ? LIMIT 1',
        [importKey, row.id]
      );
      if (conflicts.length) {
        throw new Error(`Kunci impor Scholar bentrok untuk publikasi ID ${row.id}.`);
      }

      await connection.execute('DELETE FROM publication_sdgs WHERE publication_id = ?', [row.id]);
      await connection.execute(
        'UPDATE publications SET doi = NULL, source_identifier = ?, import_key = ? WHERE id = ?',
        [articleDoi, importKey, row.id]
      );
      repaired += 1;
    }
  }

  return repaired;
}

async function importStudyCenters() {
  console.log('Menyinkronkan pusat studi berdasarkan SDG dan anggota...');
  const { centers, members: centerMembers } = await prepareStudyCenterData();

  const centerConnection = await db.getConnection();
  try {
    await centerConnection.beginTransaction();
    const [sdgRows] = await centerConnection.execute('SELECT id, sdg_number FROM sdgs');
    const sdgIdByNumber = new Map(sdgRows.map((row) => [Number(row.sdg_number), Number(row.id)]));
    const [researchers] = await centerConnection.execute(
      'SELECT id, sinta_id FROM researchers WHERE sinta_id IS NOT NULL'
    );
    const researcherIdBySinta = new Map(
      researchers.map((researcher) => [String(researcher.sinta_id).trim(), Number(researcher.id)])
    );
    const centerIdByNumber = new Map();

    for (const item of centers) {
      const { sdg_number: sdgNumber, name_indonesia: nameIndonesia, name_english: nameEnglish } = item.data;
      const sdgId = sdgIdByNumber.get(sdgNumber);
      if (!sdgId) throw new Error(`SDG ${sdgNumber} tidak ditemukan di tabel sdgs.`);
      await centerConnection.execute(
        `INSERT INTO study_centers
          (sdg_id, name, description, institution, status)
         VALUES (?, ?, ?, ?, 'active')
         ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          description = VALUES(description),
          institution = VALUES(institution),
          status = 'active'`,
        [
          sdgId,
          `SDG ${sdgNumber} - ${nameIndonesia}`,
          `${nameEnglish} (Sustainable Development Goal ${sdgNumber}).`,
          'Universitas Bengkulu',
        ]
      );
      const [[center]] = await centerConnection.execute(
        'SELECT id FROM study_centers WHERE sdg_id = ?',
        [sdgId]
      );
      centerIdByNumber.set(sdgNumber, Number(center.id));
    }

    const centerIds = [...centerIdByNumber.values()];
    await centerConnection.execute(
      `DELETE FROM study_center_members
       WHERE study_center_id IN (${centerIds.map(() => '?').join(', ')})`,
      centerIds
    );

    const memberKeys = new Set();
    const memberRows = [];
    let unmatchedMembers = 0;
    for (const item of centerMembers) {
      const centerId = centerIdByNumber.get(item.data.sdg_number);
      const researcherId = researcherIdBySinta.get(item.data.sinta_id);
      if (!centerId || !researcherId) {
        unmatchedMembers += 1;
        continue;
      }
      const key = `${centerId}:${researcherId}`;
      if (memberKeys.has(key)) continue;
      memberKeys.add(key);
      memberRows.push([centerId, researcherId, 'SDG member']);
    }

    for (let offset = 0; offset < memberRows.length; offset += 300) {
      const batch = memberRows.slice(offset, offset + 300);
      const placeholders = batch.map(() => '(?, ?, ?)').join(', ');
      await centerConnection.execute(
        `INSERT INTO study_center_members (study_center_id, researcher_id, role)
         VALUES ${placeholders}`,
        batch.flat()
      );
    }

    const [inactiveResult] = await centerConnection.execute(
      `UPDATE study_centers
       SET status = 'inactive'
       WHERE sdg_id IS NULL AND status = 'active'`
    );
    await centerConnection.commit();
    console.log(
      `Pusat studi tersinkron: ${centers.length} SDG, ${memberKeys.size} anggota tertaut, ` +
      `${unmatchedMembers} anggota tidak cocok dengan SINTA ID dosen, ` +
      `${inactiveResult.affectedRows} pusat studi lama dinonaktifkan.`
    );
  } catch (error) {
    await centerConnection.rollback();
    throw new Error(`Impor pusat studi gagal: ${error.message}`);
  } finally {
    centerConnection.release();
  }
}

async function dryRun() {
  const researcherRows = await readSheet(
    path.join(dataDirectory, 'Nama dan ID Dosen UNIB_SDGs.xlsx'),
    'DATA_KESELURUHAN'
  );
  console.log(`Dosen: ${Math.max(0, researcherRows.length - 1)} baris akan divalidasi.`);

  const { centers, members } = await prepareStudyCenterData();
  console.log(
    `study_centers: ${centers.length} SDG, ${members.length} relasi anggota akan diproses.`
  );

  for (const dataset of trackedDatasets) {
    const prepared = await prepareDataset(dataset);
    console.log(
      `${dataset.table}: ${prepared.valid.length} siap, ${prepared.missingTitles} dilewati karena judul kosong.`
    );
  }
  for (const dataset of publicationDatasets) {
    const prepared = await preparePublicationDataset(dataset);
    console.log(
      `publications (${dataset.source}): ${prepared.valid.length} siap, ${prepared.missingTitles} dilewati karena judul kosong.`
      + (prepared.ambiguousDois.size ? ` ${prepared.ambiguousDois.size} DOI ambigu akan diperlakukan sebagai metadata, bukan kunci publikasi.` : '')
    );
  }
  console.log('Dry-run selesai; tidak ada perubahan ke database.');
}

async function prepareIntellectualPropertiesDataset() {
  const dataset = trackedDatasets.find((item) => item.table === 'intellectual_properties');
  if (!dataset) throw new Error('Dataset intellectual_properties tidak ditemukan.');
  const prepared = await prepareDataset(dataset);
  if (!prepared.valid.length) {
    throw new Error(`Dataset ${dataset.table} tidak memiliki record valid; data lama tidak diubah.`);
  }
  const grouped = new Map();
  const valid = [];
  for (const item of prepared.valid) {
    const applicationNumber = String(item.data.application_number || '')
      .normalize('NFKC')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (!intellectualPropertyDuplicateApplications.has(applicationNumber)) {
      valid.push(item);
      continue;
    }
    if (!grouped.has(applicationNumber)) grouped.set(applicationNumber, []);
    grouped.get(applicationNumber).push(item);
  }

  let mergedGroups = 0;
  for (const [applicationNumber, items] of grouped) {
    items.sort((a, b) => a.rowNumber - b.rowNumber);
    if (items.length === 1) {
      valid.push(items[0]);
      continue;
    }

    const data = { ...items[0].data };
    for (const field of ['title', 'inventor_names']) {
      data[field] = items
        .map((item) => item.data[field])
        .filter(Boolean)
        .reduce((longest, value) => (value.length > longest.length ? value : longest), '');
    }

    const holderDescriptions = new Map();
    for (const item of items) {
      const description = item.data.holder_description;
      if (!description) continue;
      const key = description
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[.,;]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      const existing = holderDescriptions.get(key);
      if (!existing || description.length > existing.length) {
        holderDescriptions.set(key, description);
      }
    }
    data.holder_description = text([...holderDescriptions.values()].join('; '), 60000);
    data.application_number = String(items[0].data.application_number || '')
      .trim()
      .replace(/[,\s]+$/g, '') || applicationNumber;
    valid.push({ rowNumber: items[0].rowNumber, data });
    mergedGroups += 1;
  }

  valid.sort((a, b) => a.rowNumber - b.rowNumber);
  return {
    dataset,
    prepared: { ...prepared, valid, mergedGroups },
  };
}

async function dryRunIntellectualProperties() {
  const { dataset, prepared } = await prepareIntellectualPropertiesDataset();
  console.log(
    `${dataset.table}: ${prepared.valid.length} siap, ${prepared.mergedGroups} kelompok duplikat digabung, ` +
    `${prepared.missingTitles} dilewati karena judul kosong.`
  );
  console.log('Dry-run IPR selesai; tidak ada perubahan ke database.');
}

async function importIntellectualProperties() {
  const { dataset, prepared } = await prepareIntellectualPropertiesDataset();
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const result = await importTrackedDataset(connection, dataset, prepared.valid);
    await connection.commit();
    console.log(
      `${dataset.table}: ${result.inserted} baru, ${result.updated} diperbarui, ` +
      `${prepared.mergedGroups} kelompok duplikat digabung, ${prepared.missingTitles} dilewati.`
    );
  } catch (error) {
    await connection.rollback();
    throw new Error(`Impor ${dataset.table} gagal: ${error.message}`);
  } finally {
    connection.release();
  }
}

async function syncProjectMetadata() {
  const datasets = trackedDatasets.filter((dataset) =>
    ['research_records', 'community_services'].includes(dataset.table)
  );
  if (datasets.length !== 2) {
    throw new Error('Dataset penelitian dan pengabdian untuk metadata proyek tidak lengkap.');
  }

  for (const dataset of datasets) {
    const prepared = await prepareDataset(dataset);
    if (!prepared.valid.length) {
      throw new Error(`Dataset ${dataset.table} tidak memiliki record valid; metadata lama tidak diubah.`);
    }

    const sourceFiles = [dataset.file, ...(dataset.legacyFiles || [])];
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [storedRows] = await connection.execute(
        `SELECT source_row_number
         FROM ${dataset.table}
         WHERE source_file IN (${sourceFiles.map(() => '?').join(', ')})
         ORDER BY source_row_number`,
        sourceFiles
      );
      const storedRowNumbers = new Set(storedRows.map((row) => Number(row.source_row_number)));
      if (storedRows.length !== prepared.valid.length ||
          storedRowNumbers.size !== prepared.valid.length ||
          prepared.valid.some((item) => !storedRowNumbers.has(item.rowNumber))) {
        throw new Error(
          `Baris sumber ${dataset.file} tidak cocok dengan database; tidak ada metadata yang disinkronkan.`
        );
      }

      for (let offset = 0; offset < prepared.valid.length; offset += 250) {
        const batch = prepared.valid.slice(offset, offset + 250);
        const incomingRows = batch
          .map(() => 'SELECT ? AS source_row_number, ? AS keywords, ? AS sdg_numbers')
          .join(' UNION ALL ');
        const parameters = batch.flatMap((item) => [
          item.rowNumber,
          item.data.keywords,
          item.data.sdg_numbers,
        ]);
        await connection.execute(
          `UPDATE ${dataset.table} AS current
           INNER JOIN (${incomingRows}) AS incoming
             ON incoming.source_row_number = current.source_row_number
           SET current.keywords = incoming.keywords,
               current.sdg_numbers = incoming.sdg_numbers
           WHERE current.source_file IN (${sourceFiles.map(() => '?').join(', ')})`,
          [...parameters, ...sourceFiles]
        );
      }

      await connection.commit();
      console.log(`${dataset.table}: metadata SDG dan keywords disinkronkan untuk ${prepared.valid.length} baris.`);
    } catch (error) {
      await connection.rollback();
      throw new Error(`Sinkronisasi metadata ${dataset.table} gagal: ${error.message}`);
    } finally {
      connection.release();
    }
  }
}

async function run() {
  if (isDryRun) {
    if (isIntellectualPropertiesOnly) await dryRunIntellectualProperties();
    else await dryRun();
    return;
  }

  if (isIntellectualPropertiesOnly) {
    await importIntellectualProperties();
    return;
  }

  if (isProjectMetadataOnly) {
    await syncProjectMetadata();
    return;
  }

  if (isStudyCentersOnly) {
    await importStudyCenters();
    return;
  }

  console.log('Mengimpor profil dosen...');
  await importResearchers();
  console.log('Profil dosen selesai.');

  for (const dataset of trackedDatasets) {
    const prepared = await prepareDataset(dataset);
    if (!prepared.valid.length) {
      throw new Error(`Dataset ${dataset.table} tidak memiliki record valid; data lama tidak diganti.`);
    }

    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const result = await importTrackedDataset(connection, dataset, prepared.valid);
      await connection.commit();
      console.log(
        `${dataset.table}: ${result.inserted} baru, ${result.updated} diperbarui, ${prepared.missingTitles} dilewati.`
      );
    } catch (error) {
      await connection.rollback();
      throw new Error(`Impor ${dataset.table} gagal: ${error.message}`);
    } finally {
      connection.release();
    }
  }

  const connection = await db.getConnection();
  try {
    const [sdgRows] = await connection.execute('SELECT id, sdg_number FROM sdgs');
    const sdgIdByNumber = new Map(sdgRows.map((row) => [Number(row.sdg_number), Number(row.id)]));
    const [researchers] = await connection.execute(
      'SELECT id, sinta_id FROM researchers WHERE sinta_id IS NOT NULL'
    );
    const researcherIdBySinta = new Map(
      researchers.map((researcher) => [String(researcher.sinta_id).trim(), Number(researcher.id)])
    );

    for (const dataset of publicationDatasets) {
      const prepared = await preparePublicationDataset(dataset);
      if (!prepared.valid.length) {
        throw new Error(`Workbook publikasi ${dataset.source} tidak memiliki record valid; data lama tidak diganti.`);
      }

      try {
        await connection.beginTransaction();
        await deleteImportedPublications(connection, dataset);
        const repaired = dataset.source === 'scholar'
          ? await repairAmbiguousScholarRecords(connection, dataset, prepared.ambiguousDois)
          : 0;
        const result = await importPublicationDataset(
          connection,
          dataset,
          prepared.rows,
          sdgIdByNumber,
          researcherIdBySinta
        );
        await connection.commit();
        console.log(
          `Publikasi ${dataset.source}: ${result.inserted} baru, ${result.updated} diperbarui, ` +
          `${result.duplicateDoiSkipped} DOI sudah ada dari sumber lain, ${prepared.missingTitles} dilewati.` +
          (repaired ? ` ${repaired} DOI ambigu diperbaiki.` : '') +
          (result.researcherLinksAdded ? ` ${result.researcherLinksAdded} relasi dosen ditambahkan.` : '')
        );
      } catch (error) {
        await connection.rollback();
        throw new Error(`Impor publikasi ${dataset.source} gagal: ${error.message}`);
      }
    }
  } finally {
    connection.release();
  }

  console.log('Semua dataset selesai diproses.');
}

run()
  .catch((error) => {
    console.error('Impor data gagal:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.end();
  });
