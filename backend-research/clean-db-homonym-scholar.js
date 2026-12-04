const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');

const SCRATCH_DIR =
  'C:\\Users\\rofid\\.gemini\\antigravity\\brain\\49b4c7be-052d-4daf-8972-ad847b710b74\\scratch';
const AUDIT_CSV = path.join(SCRATCH_DIR, 'removed_homonym_single_word_google_scholar.csv');
const KEYS_JSON = path.join(SCRATCH_DIR, 'removed_homonym_keys.json');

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

function normalizeTitleKey(title) {
  return String(text(title, 300) || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function localSqlDate(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(value).trim();
  return /^\d{4}-\d{2}-\d{2}/.test(str) ? str.slice(0, 10) : null;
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

const squeeze = (value) => value.replace(/(.)\1+/g, '$1');

function csvEscape(val) {
  const s = String(val ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const DOMAIN_PATTERNS = [
  {
    dept: /pendidikan\s+ipa|ipa\b/i,
    kw: /\b(ipa|sains|science|fisika|physics|kimia|chemistry|biologi|biology|pembelajaran|learning|siswa|student|guru|teacher|sekolah|school|kurikulum|curriculum|praktikum|modul|lkpd|stem|pendipa|literasi\s+sains|berpikir\s+kritis|keterampilan\s+proses|konsep|eksperimen|laboratorium)\b/i,
  },
  {
    dept: /pendidikan\s+biologi|biologi/i,
    kw: /\b(biologi|biology|bio|tumbuhan|plant|hewan|animal|ekosistem|ecosystem|spesies|species|flora|fauna|hutan|forest|bakteri|bacteria|jamur|fungi|enzim|enzyme|sel\b|cell|genetik|genetic|ekologi|ecology|keanekaragaman|biodiversity|konservasi|conservation|mikroba|plankton|ikan|fish|serangga|insect|daun|leaf|ekstrak|extract|diklabio|pembelajaran|siswa|guru|sekolah|modul|lkpd)\b/i,
  },
  {
    dept: /pendidikan\s+matematika|matematika/i,
    kw: /\b(matematika|mathematics|math|aljabar|algebra|geometri|geometry|kalkulus|calculus|statistika|statistics|probabilitas|graf|graph|persamaan|equation|integral|diferensial|optimasi|optimization|model\s+matematika|fuzzy|numerik|numerical|pembelajaran|siswa|guru|sekolah|berpikir|pemecahan\s+masalah)\b/i,
  },
  {
    dept: /pendidikan\s+kimia|kimia/i,
    kw: /\b(kimia|chemistry|chemical|senyawa|compound|ekstrak|extract|katalis|catalyst|polimer|polymer|adsorpsi|adsorption|larutan|solution|reaksi|reaction|sintesis|synthesis|antioksidan|antioxidant|elektrolisis|nanopartikel|alotrop|pembelajaran|siswa|guru|sekolah)\b/i,
  },
  {
    dept: /pendidikan\s+fisika|fisika|geofisika/i,
    kw: /\b(fisika|physics|gelombang|wave|gempa|seismic|earthquake|geofisika|geophysics|magnet|listrik|electric|suhu|temperature|panas|heat|kalor|optik|optic|energi|energy|fluida|fluid|tsunami|laut|ocean|geothermal|panas\s+bumi|pembelajaran|siswa|guru|sekolah)\b/i,
  },
  {
    dept: /administrasi\s+pendidikan|manajemen\s+pendidikan|teknologi\s+pendidikan|pgsd|pgpaud|pendidikan\s+guru|pendidikan\s+nonformal|bimbingan|konseling/i,
    kw: /\b(pendidikan|education|pembelajaran|learning|sekolah|school|guru|teacher|kepala\s+sekolah|principal|siswa|student|anak\s+usia\s+dini|paud|sd\b|smp\b|sma\b|kurikulum|curriculum|supervisi|supervision|kinerja\s+guru|manajemen\s+pendidikan|administrasi\s+pendidikan|media\s+pembelajaran|pelatihan|bimbingan|konseling|kelas|classroom)\b/i,
  },
  {
    dept: /bahasa\s+inggris|bahasa\s+indonesia|linguistik|sastra/i,
    kw: /\b(bahasa|language|english|inggris|indonesia|linguistik|linguistics|sastra|literature|wacana|discourse|writing|reading|speaking|listening|vocabulary|grammar|translation|terjemahan|puisi|novel|cerpen|teks|text|retorika|rhetoric|pragmatik|semantik|sintaksis|fonologi|pembelajaran|siswa|guru|student|teacher)\b/i,
  },
  {
    dept: /jasmani|olahraga/i,
    kw: /\b(jasmani|olahraga|sport|atlet|athlete|latihan|training|kebugaran|fitness|sepak\s*bola|football|futsal|basket|voli|bulutangkis|renang|senam|gymnastics|motorik|fisik|kinestetik|pembelajaran|siswa|guru)\b/i,
  },
  {
    dept: /akuntansi|manajemen|ekonomi/i,
    kw: /\b(akuntansi|accounting|audit|auditor|keuangan|financial|finance|pajak|tax|saham|stock|investasi|investment|bank|perbankan|banking|manajemen|management|pemasaran|marketing|kinerja|performance|perusahaan|company|firm|corporate|umkm|sme|ekonomi|economy|economic|inflasi|inflation|kemiskinan|poverty|pendapatan|income|anggaran|budget|laba|profit|karyawan|employee|bisnis|business|koperasi|desa|bumdes)\b/i,
  },
  {
    dept: /hukum/i,
    kw: /\b(hukum|law|legal|pidana|criminal|perdata|civil|putusan|verdict|pengadilan|court|peraturan|regulation|undang|statute|konstitusi|constitution|adat|customary|hak\s+asasi|human\s+rights|kontrak|contract|perjanjian|notaris|polisi|kejaksaan|korupsi|corruption|keadilan|justice|sengketa|dispute|agraria|pertanahan|tindak\s+pidana)\b/i,
  },
  {
    dept: /kesejahteraan\s+sosial|sosiologi|administrasi\s+publik|ilmu\s+komunikasi|ilmu\s+pemerintahan|jurnalistik/i,
    kw: /\b(sosial|social|masyarakat|community|kesejahteraan|welfare|kemiskinan|poverty|pemberdayaan|empowerment|kebijakan|policy|publik|public|pemerintah|government|desa|village|pelayanan|service|komunikasi|communication|media|jurnalistik|journalism|politik|political|gender|perempuan|women|anak|child|keluarga|family|konflik|conflict|budaya|culture|adat|kearifan\s+lokal)\b/i,
  },
  {
    dept: /pertanian|agroekoteknologi|agribisnis|peternakan|kehutanan|kelautan|perikanan|ilmu\s+tanah|proteksi\s+tanaman|teknologi\s+industri\s+pertanian|ilmu\s+lingkungan/i,
    kw: /\b(tanah|soil|tanaman|plant|crop|pertanian|agriculture|agricultural|pupuk|fertilizer|padi|rice|jagung|maize|kelapa\s+sawit|oil\s+palm|karet|rubber|kopi|coffee|cabai|chili|sayur|buah|hama|pest|gulma|weed|ternak|livestock|sapi|cattle|ayam|poultry|pakan|feed|hutan|forest|kayu|wood|ikan|fish|perikanan|fishery|laut|marine|pesisir|coastal|mangrove|lingkungan|environment|agribisnis|petani|farmer|panen|yield|benih|seed|lahan|land)\b/i,
  },
  {
    dept: /teknik|informatika|sistem\s+informasi|arsitektur/i,
    kw: /\b(sistem|system|algoritma|algorithm|aplikasi|application|web|android|mobile|jaringan|network|sensor|iot|machine\s+learning|deep\s+learning|data|komputer|computer|beton|concrete|struktur|structure|jalan|road|jembatan|bridge|air|water|banjir|flood|mesin|engine|material|baja|steel|energi|energy|listrik|electric|panel\s+surya|solar|bangunan|building|arsitektur|architecture|hunian|permukiman)\b/i,
  },
  {
    dept: /kedokteran|farmasi|keperawatan|kebidanan|kesehatan/i,
    kw: /\b(kesehatan|health|pasien|patient|penyakit|disease|klinis|clinical|obat|drug|farmasi|pharmacy|ekstrak|extract|antibakteri|antibacterial|medis|medical|dokter|perawat|nurse|bidan|ibu|hamil|pregnant|balita|stunting|gizi|nutrition|infeksi|infection|terapi|therapy|kanker|cancer|diabetes|hipertensi|rumah\s+sakit|hospital|puskesmas)\b/i,
  },
];

function matchesDomain(dept, textAll) {
  const d = String(dept || '');
  if (!d) return true;
  const matchedRules = DOMAIN_PATTERNS.filter((r) => r.dept.test(d));
  if (!matchedRules.length) return true;
  return matchedRules.some((r) => r.kw.test(textAll));
}

const unibGeoRegex =
  /\b(bengkulu|unib|rejang|lebong|kepahiang|seluma|muko[\s-]?muko|kaur|enggano|curup|arga\s*makmur|manna|bintuhan|tais|raf+lesia|diklabio|pendipa|alotrop|diadik|kinestetik|agrisep|korpus|fairness|consilia|rekursif|pseudocode|naturalis|kumparan\s+fisika|ekombis)\b/i;

const externalGeoRegex =
  /\b(makassar|sulawesi|sulsel|sulut|sulteng|sultra|sulbar|unhas|unismuh|unimed|medan|sumatera\s+utara|sumut|surabaya|malang|jawa\s+timur|jatim|yogyakarta|jogja|bandung|jawa\s+barat|jabar|semarang|jawa\s+tengah|jateng|surakarta|solo|aceh|riau|pekanbaru|padang|sumatera\s+barat|sumbar|lampung|unila|jambi|palembang|unsri|jakarta|depok|bogor|bali|denpasar|mataram|lombok|kupang|ntb|ntt|kalimantan|banjarmasin|samarinda|pontianak|palangka\s*raya|manado|gorontalo|palu|kendari|ambon|maluku|papua|jayapura|malaysia|sidenreng|parepare|bone|gowa|bulukumba|maros|pinrang|pasaman|deli\s+serdang|asahan|simalungun|siantar|binjai|langkat|karo|toba|nias|banyuwangi|jember|sidoarjo|gresik|kediri|blitar|tulungagung|madiun|ponorogo|banten|tangerang|serang|bekasi|cirebon|tasikmalaya|garut|sukabumi|karawang|purwokerto|tegal|pekalongan|kudus|pati|magelang|klaten|sragen|boyolali|sukoharjo|wonogiri|bantul|sleman|batam|bangka|belitung|universitas\s+(?!bengkulu)[a-z]+|uin\s+[a-z]+|iain\s+(?!bengkulu)[a-z]+|stikes\s+(?!bengkulu)[a-z]+)\b/i;

async function main() {
  const connection = await db.getConnection();
  try {
    const [researchers] = await connection.query(
      `SELECT id, full_name, sinta_id, department, google_scholar_h_index
       FROM researchers
       WHERE institution = 'Universitas Bengkulu' OR institution IS NULL OR institution = ''`
    );
    const [allPubs] = await connection.query(
      `SELECT id, source, title, publication_date, journal_or_publisher, authors_text, import_key
       FROM publications`
    );
    const [projects] = await connection.query(
      `SELECT title, lead_researcher_name AS leader, member_researchers_text AS members FROM research_records
       UNION ALL
       SELECT title, leader_name AS leader, member_names AS members FROM community_services`
    );

    const verifiedTitles = new Set();
    const unibJournalFreq = new Map();
    for (const p of allPubs) {
      if (p.source !== 'scholar') {
        const nt = norm(p.title);
        if (nt.length >= 15) verifiedTitles.add(nt);
        const j = String(p.journal_or_publisher || '').toLowerCase().split(',')[0].trim();
        if (j.length >= 4) unibJournalFreq.set(j, (unibJournalFreq.get(j) || 0) + 1);
      }
    }
    for (const pr of projects) {
      const nt = norm(pr.title);
      if (nt.length >= 15) verifiedTitles.add(nt);
    }
    const verifiedUnibJournals = new Set(
      [...unibJournalFreq.entries()].filter(([, cnt]) => cnt >= 3).map(([j]) => j)
    );

    const singleWord = [];
    const multiStrong = new Set();
    const multiAll = new Set();
    const multiSqueezed = new Set();

    for (const r of researchers) {
      const rawParts = norm(r.full_name).split(' ').filter(Boolean);
      if (!rawParts.length) continue;
      if (rawParts.length === 1) {
        singleWord.push(r);
        continue;
      }
      const variants = [rawParts];
      const t = [...rawParts];
      while (t.length >= 2 && t[t.length - 1].length === 1) {
        t.pop();
        variants.push([...t]);
      }
      if (rawParts.length >= 2 && rawParts[0].length === 1) variants.push(rawParts.slice(1));
      for (const vp of variants) {
        if (vp.length < 2) continue;
        const first = vp[0];
        const last = vp[vp.length - 1];
        const inits = vp.slice(0, -1).map((p) => p[0]).join('');
        const initsAfter = vp.slice(1).map((p) => p[0]).join('');
        for (const a of [
          vp.join(' '),
          `${inits} ${last}`,
          `${vp.slice(0, -1).map((p) => p[0]).join(' ')} ${last}`,
          `${first[0]} ${last}`,
          `${first} ${last}`,
          `${last} ${inits}`,
          `${last} ${first[0]}`,
          `${last} ${first}`,
        ]) {
          multiStrong.add(a);
          multiAll.add(a);
          multiSqueezed.add(squeeze(a));
        }
        for (const ra of [
          `${last[0]} ${first}`,
          `${initsAfter} ${first}`,
          `${[...initsAfter].reverse().join('')} ${first}`,
        ]) {
          multiAll.add(ra);
        }
        if (vp.length >= 3) {
          for (const a of [
            `${first} ${vp[1]}`,
            `${vp[1]} ${last}`,
            `${first} ${vp[1][0]} ${last}`,
            `${first[0]} ${vp[1]} ${last}`,
          ]) {
            multiStrong.add(a);
            multiAll.add(a);
            multiSqueezed.add(squeeze(a));
          }
        }
      }
    }

    function matchesMultiWord(n) {
      if (multiAll.has(n) || multiSqueezed.has(squeeze(n))) return true;
      const parts = n.split(' ');
      for (let s = 1; s < parts.length; s += 1) {
        const suf = parts.slice(s).join(' ');
        if (parts.length - s >= 2 && (multiStrong.has(suf) || multiSqueezed.has(squeeze(suf)))) return true;
      }
      for (let e = parts.length - 1; e >= 2; e -= 1) {
        const pref = parts.slice(0, e).join(' ');
        if (multiStrong.has(pref) || multiSqueezed.has(squeeze(pref))) return true;
      }
      if (parts.length >= 2) {
        const canon = `${parts.slice(0, -1).map((x) => x[0]).join('')} ${parts[parts.length - 1]}`;
        const fi = `${parts[0][0]} ${parts[parts.length - 1]}`;
        if (
          multiAll.has(canon) ||
          multiSqueezed.has(squeeze(canon)) ||
          multiStrong.has(fi) ||
          multiSqueezed.has(squeeze(fi))
        ) {
          return true;
        }
      }
      return false;
    }

    // Store arrays of matching UNIB lecturers so duplicate single-word names (e.g. SUHENDRA) keep all departments
    const singleWordMap = new Map();
    for (const r of singleWord) {
      const n = norm(r.full_name);
      if (n.length < 4) continue;
      for (const key of [n, `${n[0]} ${n}`, `${n} ${n}`]) {
        if (!singleWordMap.has(key)) singleWordMap.set(key, []);
        const list = singleWordMap.get(key);
        if (!list.some((item) => item.id === r.id)) list.push(r);
      }
    }

    // Build known UNIB co-authors from verified multi-word UNIB publications
    const coauthorUnibCount = new Map();
    for (const p of allPubs) {
      const authors = String(p.authors_text || '').split(/[;,|\r\n]+/).map((s) => s.trim()).filter(Boolean);
      let hasMulti = false;
      const normed = [];
      for (const a of authors) {
        if (a.includes('...') || a.includes('…')) continue;
        const n = norm(a);
        if (!n) continue;
        normed.push(n);
        if (matchesMultiWord(n)) hasMulti = true;
      }
      if (hasMulti) {
        for (const n of normed) {
          if (n.includes(' ')) coauthorUnibCount.set(n, (coauthorUnibCount.get(n) || 0) + 1);
        }
      }
    }
    const knownUnibCoauthors = new Set(
      [...coauthorUnibCount.entries()].filter(([, c]) => c >= 2).map(([n]) => n)
    );

    const [beforeSources] = await connection.query(
      'SELECT source, COUNT(*) AS cnt FROM publications GROUP BY source ORDER BY cnt DESC'
    );
    const [[beforePr]] = await connection.query('SELECT COUNT(*) AS cnt FROM publication_researchers');
    const [[beforeSdg]] = await connection.query('SELECT COUNT(*) AS cnt FROM publication_sdgs');

    const scholarPubs = allPubs.filter((p) => p.source === 'scholar');
    const extGeoCountByName = new Map();
    const totalCountByName = new Map();
    const evaluated = [];

    for (const p of scholarPubs) {
      const authors = String(p.authors_text || '').split(/[;,|\r\n]+/).map((s) => s.trim()).filter(Boolean);
      let hasMulti = false;
      const swMatchedKeys = new Set();
      const swCandidates = new Map();
      const otherNormed = [];

      for (const a of authors) {
        if (a.includes('...') || a.includes('…')) continue;
        const n = norm(a);
        if (!n) continue;
        if (matchesMultiWord(n)) {
          hasMulti = true;
          continue;
        }
        const parts = n.split(' ');
        let matchedSwList = singleWordMap.get(n) || null;
        if (!matchedSwList && parts.length >= 2 && parts[parts.length - 1].length >= 5 && parts[0].length <= 3) {
          matchedSwList = singleWordMap.get(parts[parts.length - 1]) || null;
        }
        if (matchedSwList && matchedSwList.length > 0) {
          const swKey = norm(matchedSwList[0].full_name);
          swMatchedKeys.add(swKey);
          for (const lec of matchedSwList) swCandidates.set(lec.id, lec);
        } else {
          otherNormed.push(n);
        }
      }

      if (hasMulti || swMatchedKeys.size !== 1) continue;

      const swKey = [...swMatchedKeys][0];
      const candidates = [...swCandidates.values()];
      totalCountByName.set(swKey, (totalCountByName.get(swKey) || 0) + 1);

      const textAll = `${p.title || ''} ${p.journal_or_publisher || ''}`;
      const jPrefix = String(p.journal_or_publisher || '').toLowerCase().split(',')[0].trim();
      const hasUnibSignal =
        verifiedTitles.has(norm(p.title)) ||
        unibGeoRegex.test(textAll) ||
        [...verifiedUnibJournals].some((uj) => uj.length >= 8 && jPrefix.includes(uj));
      if (hasUnibSignal) continue;

      const hasKnownUnibCo = otherNormed.some((n) => knownUnibCoauthors.has(n));
      if (hasKnownUnibCo) continue;

      const hasExtGeo = externalGeoRegex.test(textAll);
      const inDomain = candidates.some((lec) => matchesDomain(lec.department, textAll));
      if (hasExtGeo) extGeoCountByName.set(swKey, (extGeoCountByName.get(swKey) || 0) + 1);

      evaluated.push({
        p,
        swKey,
        candidates,
        otherCount: otherNormed.length,
        hasExtGeo,
        inDomain,
      });
    }

    const toDelete = [];
    const removedCountByName = new Map();
    const reasonCounts = new Map();

    for (const item of evaluated) {
      const extGeoForName = extGeoCountByName.get(item.swKey) || 0;
      let reason = null;
      if (item.hasExtGeo) {
        reason = 'drop_external_region_no_unib_signal';
      } else if (!item.inDomain && item.otherCount >= 1) {
        reason = 'drop_out_of_domain_external_coauthors';
      } else if (!item.inDomain && item.otherCount === 0 && extGeoForName >= 3) {
        reason = 'drop_out_of_domain_solo_polluted_name';
      }
      if (!reason) continue;

      reasonCounts.set(reason, (reasonCounts.get(reason) || 0) + 1);
      removedCountByName.set(item.swKey, (removedCountByName.get(item.swKey) || 0) + 1);
      toDelete.push({
        ...item.p,
        reason,
        swName: item.candidates.map((c) => c.full_name).join(' / '),
        swDepts: item.candidates.map((c) => c.department || '').join(' | '),
      });
    }

    console.log(
      `Evaluated ${evaluated.length} single-word-only UNIB scholar rows without UNIB proof; marking ${toDelete.length} homonym rows for deletion out of ${scholarPubs.length} DB scholar rows.`
    );
    console.log('Deletion reason breakdown:', Object.fromEntries(reasonCounts));

    if (toDelete.length > scholarPubs.length * 0.25) {
      throw new Error(
        `Safety abort: marked ${toDelete.length}/${scholarPubs.length} (>25%) DB scholar rows for deletion!`
      );
    }

    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    const csvLines = [
      ['reason', 'pub_id', 'matched_lecturer', 'departments', 'authors_text', 'title', 'journal_or_publisher', 'publication_date', 'import_key']
        .map(csvEscape)
        .join(','),
      ...toDelete.map((r) =>
        [
          r.reason,
          r.id,
          r.swName,
          r.swDepts,
          r.authors_text,
          r.title,
          r.journal_or_publisher,
          localSqlDate(r.publication_date) || '',
          r.import_key || '',
        ]
          .map(csvEscape)
          .join(',')
      ),
    ];
    fs.writeFileSync(AUDIT_CSV, `\uFEFF${csvLines.join('\r\n')}`, 'utf8');

    const keysPayload = {
      importKeys: toDelete.map((r) => r.import_key).filter(Boolean),
      titleDateKeys: toDelete.map((r) => `${normalizeTitleKey(r.title)}|${localSqlDate(r.publication_date) || ''}`),
      normalizedTitles: toDelete.map((r) => normalizeTitleKey(r.title)).filter(Boolean),
    };
    fs.writeFileSync(KEYS_JSON, JSON.stringify(keysPayload), 'utf8');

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

    const [afterSources] = await connection.query(
      'SELECT source, COUNT(*) AS cnt FROM publications GROUP BY source ORDER BY cnt DESC'
    );
    const [[afterPr]] = await connection.query('SELECT COUNT(*) AS cnt FROM publication_researchers');
    const [[afterSdg]] = await connection.query('SELECT COUNT(*) AS cnt FROM publication_sdgs');

    console.log('BEFORE sources:', JSON.stringify(beforeSources));
    console.log('AFTER sources:', JSON.stringify(afterSources));
    console.log(`publication_researchers: ${beforePr.cnt} -> ${afterPr.cnt}`);
    console.log(`publication_sdgs: ${beforeSdg.cnt} -> ${afterSdg.cnt}`);

    const topCleaned = [...removedCountByName.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15);
    console.log('\nTop 15 cleaned single-word lecturers (only-their-name scholar pubs before -> removed -> after):');
    for (const [nameKey, rem] of topCleaned) {
      const beforeCnt = totalCountByName.get(nameKey) || 0;
      console.log(
        `  ${nameKey.toUpperCase().padEnd(18)} | singleWordOnly: ${String(beforeCnt).padStart(4)} -> removed ${String(rem).padStart(4)} -> kept ${String(beforeCnt - rem).padStart(4)}`
      );
    }

    console.log('\nSample 10 deleted homonym rows:');
    for (const r of toDelete.slice(0, 10)) {
      console.log(`  [${r.reason}] id=${r.id} | ${r.swName} (${r.swDepts}) | ${String(r.authors_text).slice(0, 35)} | ${String(r.title).slice(0, 55)}`);
    }
    console.log(`\nAudit CSV: ${AUDIT_CSV}`);
    console.log(`Keys JSON: ${KEYS_JSON}`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await db.end();
  }
}

main().catch((error) => {
  console.error('Homonym cleanup failed:', error);
  process.exit(1);
});
