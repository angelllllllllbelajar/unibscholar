const path = require('node:path');
const db = require('./db');
const { readSheet } = require('read-excel-file/node');

const workbookPath = path.join(
  __dirname,
  'DATA BARU',
  'Nama dan ID Dosen UNIB_SDGs.xlsx'
);

function toNullableNonNegativeInteger(value, columnName, rowNumber) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }

  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new Error(`${columnName} tidak valid pada baris Excel ${rowNumber}.`);
  }
  return number;
}

async function importResearchers() {
  const sheetRows = await readSheet(workbookPath, 'DATA_KESELURUHAN');
  if (sheetRows.length < 2) {
    throw new Error('Sheet DATA_KESELURUHAN tidak berisi data.');
  }

  const headers = sheetRows[0].map((header) => String(header ?? '').trim());
  const requiredHeaders = [
    'SINTA_ID', 'NAMA_LENGKAP', 'DEPARTEMEN_PRODI', 'SCOPUS_H_INDEX',
    'GS_H_INDEX', 'SINTA_SCORE_3YR', 'SINTA_SCORE', 'AFFIL_SCORE_3YR', 'AFFIL_SCORE',
  ];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    throw new Error(`Kolom Excel tidak ditemukan: ${missingHeaders.join(', ')}.`);
  }

  const rows = sheetRows.slice(1).map((cells) =>
    Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? null]))
  );
  const importedSintaIds = new Set();
  const connection = await db.getConnection();
  let imported = 0;
  let removed = 0;

  try {
    await connection.beginTransaction();

    for (const [index, row] of rows.entries()) {
      const excelRowNumber = index + 2;
      const fullName = String(row.NAMA_LENGKAP ?? '').trim();
      const sintaId = String(row.SINTA_ID ?? '').trim();
      const department = String(row.DEPARTEMEN_PRODI ?? '').trim() || null;
      if (!fullName && !sintaId) {
        continue;
      }
      const scopusHIndex = toNullableNonNegativeInteger(row.SCOPUS_H_INDEX, 'SCOPUS_H_INDEX', excelRowNumber);
      const googleScholarHIndex = toNullableNonNegativeInteger(row.GS_H_INDEX, 'GS_H_INDEX', excelRowNumber);
      const hIndex = googleScholarHIndex ?? scopusHIndex ?? 0;
      const sintaScore3yr = toNullableNonNegativeInteger(row.SINTA_SCORE_3YR, 'SINTA_SCORE_3YR', excelRowNumber);
      const sintaScore = toNullableNonNegativeInteger(row.SINTA_SCORE, 'SINTA_SCORE', excelRowNumber);
      const affiliationScore3yr = toNullableNonNegativeInteger(row.AFFIL_SCORE_3YR, 'AFFIL_SCORE_3YR', excelRowNumber);
      const affiliationScore = toNullableNonNegativeInteger(row.AFFIL_SCORE, 'AFFIL_SCORE', excelRowNumber);

      if (!fullName || !sintaId) {
        throw new Error(`Nama atau SINTA_ID kosong pada baris Excel ${excelRowNumber}.`);
      }
      importedSintaIds.add(sintaId);

      await connection.execute(
        `INSERT INTO researchers
          (full_name, sinta_id, h_index, scopus_h_index, google_scholar_h_index,
           sinta_score_3yr, sinta_score, affiliation_score_3yr, affiliation_score,
           institution, department)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
          full_name = VALUES(full_name),
          h_index = VALUES(h_index),
          scopus_h_index = VALUES(scopus_h_index),
          google_scholar_h_index = VALUES(google_scholar_h_index),
          sinta_score_3yr = VALUES(sinta_score_3yr),
          sinta_score = VALUES(sinta_score),
          affiliation_score_3yr = VALUES(affiliation_score_3yr),
          affiliation_score = VALUES(affiliation_score),
          institution = VALUES(institution),
          department = VALUES(department)`,
        [
          fullName,
          sintaId,
          hIndex,
          scopusHIndex,
          googleScholarHIndex,
          sintaScore3yr,
          sintaScore,
          affiliationScore3yr,
          affiliationScore,
          'Universitas Bengkulu',
          department,
        ]
      );
      imported += 1;
    }

    const sintaIds = [...importedSintaIds];
    if (sintaIds.length === 0) {
      throw new Error('Tidak ada SINTA_ID dosen valid; data lama tidak dihapus.');
    }

    const placeholders = sintaIds.map(() => '?').join(', ');
    const [deleteResult] = await connection.execute(
      `DELETE FROM researchers
       WHERE institution = 'Universitas Bengkulu'
         AND user_id IS NULL
         AND sinta_id IS NOT NULL
         AND sinta_id NOT IN (${placeholders})`,
      sintaIds
    );
    removed = deleteResult.affectedRows;

    await connection.commit();
    console.log(`Berhasil memproses ${imported} data dosen; ${removed} data lama dihapus.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

if (require.main === module) {
  importResearchers()
    .catch((error) => {
      console.error('Gagal mengimpor data dosen:', error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await db.end();
    });
}

module.exports = importResearchers;
