const path = require('node:path');
const crypto = require('node:crypto');
const db = require('./db');
const { readSheet } = require('read-excel-file/node');

const DATA_DIR = path.join(__dirname, 'DATA BARU');
const DOSEN_XLSX = path.join(DATA_DIR, 'Nama dan ID Dosen UNIB_SDGs.xlsx');
const GS_XLSX = path.join(DATA_DIR, 'GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx');

const GARBAGE_AUTHORS = new Set([
  'iv bab',
  'bab iv',
  'bab i',
  'bab ii',
  'bab iii',
  'bab v',
  'daftar pustaka',
  'lampiran',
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

function year(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.getUTCFullYear();
  const normalized = text(value, 30);
  if (!normalized) return null;
  const match = normalized.match(/(?:19|20)\d{2}/);
  if (match) return Number(match[0]);
  const parsed = Number(normalized);
  return Number.isInteger(parsed) && parsed >= 1000 && parsed <= 9999 ? parsed : null;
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

function publicationYear(value) {
  return date(value) || (year(value) ? `${year(value)}-01-01` : null);
}

function normalizeTitleKey(title) {
  return String(text(title, 300) || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function scholarImportKey(title, pubDate) {
  const normalizedTitle = normalizeTitleKey(title);
  const identity = `${normalizedTitle}|${pubDate || ''}`;
  const hash = crypto.createHash('sha256').update(identity).digest('hex');
  return `GOOGLE SCHOLAR UNIB SDGs_SDGs.xlsx:GOOGLE SCHOLAR:title:${hash}`;
}

function norm(value) {
  return String(value || '')
    .normalize('NFKC')
    .replace(/['’`´ʻʼ]/g, '')
    .replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰*†‡§]+/g, ' ')
    .replace(/(?<=[A-Za-z])\d+/g, ' ')
    .toLowerCase()
    .replace(/[^a-z\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function squeeze(value) {
  return value.replace(/(.)\1+/g, '$1');
}

function buildMatcher(lecturerNames) {
  const strong = new Set();
  const reversed = new Set();
  const squeezedStrong = new Set();
  const singleWord = new Set();
  const squeezedSingle = new Set();

  for (const fullName of lecturerNames) {
    const n = norm(fullName);
    const rawParts = n.split(' ').filter(Boolean);
    if (!rawParts.length) continue;

    const variants = [rawParts];
    const trimmed = [...rawParts];
    while (trimmed.length >= 2 && trimmed[trimmed.length - 1].length === 1) {
      trimmed.pop();
      variants.push([...trimmed]);
    }
    if (rawParts.length >= 2 && rawParts[0].length === 1) {
      variants.push(rawParts.slice(1));
    }

    for (const parts of variants) {
      const joined = parts.join(' ');
      strong.add(joined);
      squeezedStrong.add(squeeze(joined));
      if (parts.length === 1) {
        if (parts[0].length >= 4) {
          singleWord.add(parts[0]);
          squeezedSingle.add(squeeze(parts[0]));
          strong.add(parts[0]);
          strong.add(`${parts[0][0]} ${parts[0]}`);
          strong.add(`${parts[0]} ${parts[0]}`);
          squeezedStrong.add(`${parts[0][0]} ${squeeze(parts[0])}`);
        }
        continue;
      }

      const first = parts[0];
      const surname = parts[parts.length - 1];
      const initsBeforeLast = parts.slice(0, -1).map((p) => p[0]).join('');
      const initsAfterFirst = parts.slice(1).map((p) => p[0]).join('');

      for (const fStr of [
        `${initsBeforeLast} ${surname}`,
        `${parts.slice(0, -1).map((p) => p[0]).join(' ')} ${surname}`,
        `${first[0]} ${surname}`,
        `${first} ${surname}`,
        `${surname} ${initsBeforeLast}`,
        `${surname} ${first[0]}`,
        `${surname} ${first}`,
      ]) {
        strong.add(fStr);
        squeezedStrong.add(squeeze(fStr));
      }

      for (const rStr of [
        `${surname[0]} ${first}`,
        `${initsAfterFirst} ${first}`,
        `${[...initsAfterFirst].reverse().join('')} ${first}`,
        `${first[0]}${surname[0]} ${first}`,
      ]) {
        reversed.add(rStr);
      }

      if (parts.length >= 3) {
        for (const fStr of [
          `${first} ${parts[1]}`,
          `${parts[1]} ${surname}`,
          `${first} ${parts[1][0]} ${surname}`,
          `${first[0]} ${parts[1]} ${surname}`,
          `${parts[0][0]}${parts[1][0]} ${surname}`,
          `${parts[1][0]} ${surname}`,
        ]) {
          strong.add(fStr);
          squeezedStrong.add(squeeze(fStr));
        }
        reversed.add(`${parts[1][0]} ${first}`);
        reversed.add(`${surname[0]}${parts[1][0]} ${first}`);
      }
    }
  }

  const allAliases = new Set([...strong, ...reversed]);
  return { strong, allAliases, squeezedStrong, singleWord, squeezedSingle };
}

function authorMatchesUnib(authorsText, matcher) {
  const rawText = String(authorsText || '');
  if (!rawText.trim() || GARBAGE_AUTHORS.has(norm(rawText))) return false;

  for (const raw of rawText.split(/[;,|\r\n]+/)) {
    const cleaned = raw.trim();
    if (!cleaned || cleaned.includes('...') || cleaned.includes('…')) continue;
    const n = norm(cleaned);
    if (!n) continue;
    if (matcher.allAliases.has(n) || matcher.squeezedStrong.has(squeeze(n))) return true;

    const parts = n.split(' ');
    for (let start = 1; start < parts.length; start += 1) {
      const suf = parts.slice(start).join(' ');
      if (parts.length - start >= 2 && (matcher.strong.has(suf) || matcher.squeezedStrong.has(squeeze(suf)))) {
        return true;
      }
    }
    for (let end = parts.length - 1; end >= 2; end -= 1) {
      const pref = parts.slice(0, end).join(' ');
      if (matcher.strong.has(pref) || matcher.squeezedStrong.has(squeeze(pref))) {
        return true;
      }
    }
    if (parts.length >= 2) {
      const canon = `${parts.slice(0, -1).map((p) => p[0]).join('')} ${parts[parts.length - 1]}`;
      if (matcher.allAliases.has(canon) || matcher.squeezedStrong.has(squeeze(canon))) return true;
      const fiSur = `${parts[0][0]} ${parts[parts.length - 1]}`;
      if (matcher.strong.has(fiSur) || matcher.squeezedStrong.has(squeeze(fiSur))) return true;

      const last = parts[parts.length - 1];
      if (
        last.length >= 5
        && parts[0].length <= 3
        && (matcher.singleWord.has(last) || matcher.squeezedSingle.has(squeeze(last)))
      ) {
        return true;
      }
      if (
        parts[0].length >= 5
        && last.length <= 3
        && (matcher.singleWord.has(parts[0]) || matcher.squeezedSingle.has(squeeze(parts[0])))
      ) {
        return true;
      }
    }
  }
  return false;
}

async function main() {
  const dosenSheet = await readSheet(DOSEN_XLSX, 'DATA_KESELURUHAN');
  const dHeaders = dosenSheet[0].map((h) => String(h ?? '').trim());
  const dNameIdx = dHeaders.indexOf('NAMA_LENGKAP');
  const excelNames = dosenSheet.slice(1).map((r) => String(r[dNameIdx] || '').trim()).filter(Boolean);

  const gsSheet = await readSheet(GS_XLSX, 'GOOGLE SCHOLAR');
  const gHeaders = gsSheet[0].map((h) => String(h ?? '').trim());
  const gTitleIdx = gHeaders.indexOf('Judul Artikel');
  const gYearIdx = gHeaders.indexOf('Tahun');
  const keptImportKeys = new Set();
  const keptTitleYearKeys = new Set();
  for (const row of gsSheet.slice(1)) {
    const t = text(row[gTitleIdx], 300);
    if (!t) continue;
    const pubDate = publicationYear(row[gYearIdx]);
    keptImportKeys.add(scholarImportKey(t, pubDate));
    keptTitleYearKeys.add(`${normalizeTitleKey(t)}|${pubDate || ''}`);
  }

  const connection = await db.getConnection();
  try {
    const [dbResearchers] = await connection.query(
      `SELECT full_name FROM researchers WHERE (institution = 'Universitas Bengkulu' OR institution IS NULL OR institution = '') AND full_name IS NOT NULL AND full_name <> ''`
    );
    const allLecturerNames = [...new Set([
      ...excelNames,
      ...dbResearchers.map((r) => String(r.full_name || '').trim()).filter(Boolean),
    ])];
    const matcher = buildMatcher(allLecturerNames);
    console.log(`Loaded ${allLecturerNames.length} lecturer names, ${keptImportKeys.size} kept cleaned Scholar keys.`);

    const [beforeSourceCounts] = await connection.query(
      'SELECT source, COUNT(*) AS cnt FROM publications GROUP BY source ORDER BY cnt DESC'
    );
    const [[beforePrCount]] = await connection.query('SELECT COUNT(*) AS cnt FROM publication_researchers');
    const [[beforeSdgCount]] = await connection.query('SELECT COUNT(*) AS cnt FROM publication_sdgs');

    const [scholarRows] = await connection.query(
      `SELECT id, title, publication_date, authors_text, import_key
       FROM publications
       WHERE source = 'scholar'`
    );

    const toDelete = [];
    for (const row of scholarRows) {
      if (authorMatchesUnib(row.authors_text, matcher)) continue;
      if (row.import_key && keptImportKeys.has(row.import_key)) continue;
      const pubDate = date(row.publication_date);
      const tKey = `${normalizeTitleKey(row.title)}|${pubDate || ''}`;
      if (keptTitleYearKeys.has(tKey)) continue;
      toDelete.push(row);
    }

    console.log(`Scanned ${scholarRows.length} DB scholar rows -> marking ${toDelete.length} non-UNIB rows for deletion (${scholarRows.length - toDelete.length} kept).`);

    if (toDelete.length > scholarRows.length * 0.5) {
      throw new Error(`Aborting: marked ${toDelete.length}/${scholarRows.length} (>50%) for deletion!`);
    }

    await connection.beginTransaction();
    const deleteIds = toDelete.map((r) => r.id);
    for (let i = 0; i < deleteIds.length; i += 500) {
      const chunk = deleteIds.slice(i, i + 500);
      const placeholders = chunk.map(() => '?').join(',');
      await connection.query(`DELETE FROM publication_researchers WHERE publication_id IN (${placeholders})`, chunk);
      await connection.query(`DELETE FROM publication_sdgs WHERE publication_id IN (${placeholders})`, chunk);
      await connection.query(`DELETE FROM publication_topics WHERE publication_id IN (${placeholders})`, chunk);
      await connection.query(`DELETE FROM publications WHERE id IN (${placeholders})`, chunk);
    }
    await connection.commit();

    const [afterSourceCounts] = await connection.query(
      'SELECT source, COUNT(*) AS cnt FROM publications GROUP BY source ORDER BY cnt DESC'
    );
    const [[afterPrCount]] = await connection.query('SELECT COUNT(*) AS cnt FROM publication_researchers');
    const [[afterSdgCount]] = await connection.query('SELECT COUNT(*) AS cnt FROM publication_sdgs');

    console.log('BEFORE sources:', JSON.stringify(beforeSourceCounts));
    console.log('AFTER sources:', JSON.stringify(afterSourceCounts));
    console.log(`publication_researchers: ${beforePrCount.cnt} -> ${afterPrCount.cnt}`);
    console.log(`publication_sdgs: ${beforeSdgCount.cnt} -> ${afterSdgCount.cnt}`);
    console.log('Sample 10 deleted DB scholar rows:');
    for (const r of toDelete.slice(0, 10)) {
      console.log(`  id=${r.id} | authors=${String(r.authors_text || '').slice(0, 50)} | title=${String(r.title || '').slice(0, 60)}`);
    }
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await db.end();
  }
}

main().catch((error) => {
  console.error('Cleanup failed:', error);
  process.exit(1);
});
