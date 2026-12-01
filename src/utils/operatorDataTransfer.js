const ENTITY_COLUMN = "__entity";
const NULL_MARKER = "\\N";
const NULL_MARKER_ESCAPE = "\\\\N";

function escapeCsvCell(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function serializeValue(value) {
  if (value === null || value === undefined) return NULL_MARKER;
  if (typeof value === "object") return JSON.stringify(value);
  if (value === NULL_MARKER) return NULL_MARKER_ESCAPE;
  return String(value);
}

export function serializeRecords(entity, records) {
  const headers = [
    ENTITY_COLUMN,
    ...new Set(records.flatMap((record) => Object.keys(record).filter((key) => key !== "id"))),
  ];
  const rows = [
    headers,
    ...records.map((record) => [
      entity,
      ...headers.slice(1).map((header) => serializeValue(record[header])),
    ]),
  ];
  return `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n")}`;
}

export function downloadRecords(entity, records) {
  const content = serializeRecords(entity, records);
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${entity}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function parseCsv(text, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field === "") {
      quoted = true;
    } else if (character === delimiter) {
      row.push(field);
      field = "";
    } else if (character === "\r" || character === "\n") {
      row.push(field);
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && text[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("CSV memiliki tanda kutip yang tidak berpasangan.");
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell !== "")) rows.push(row);
  }
  return rows;
}

function parseCsvValue(value, sample, field) {
  if (value === NULL_MARKER) return null;
  if (value === NULL_MARKER_ESCAPE) return NULL_MARKER;
  const expectsArray = Array.isArray(sample);
  const expectsObject = sample !== null && typeof sample === "object" && !expectsArray;
  if ((expectsArray && value.startsWith("[")) || (expectsObject && value.startsWith("{"))) {
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`Kolom "${field}" berisi object atau array yang tidak valid.`);
    }
  }
  if (value === "" || sample === undefined || sample === null) return value;
  if (typeof sample === "number") {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`Nilai pada kolom "${field}" harus berupa angka.`);
    return number;
  }
  if (typeof sample === "boolean") {
    if (value.toLowerCase() !== "true" && value.toLowerCase() !== "false") {
      throw new Error(`Nilai pada kolom "${field}" harus true atau false.`);
    }
    return value.toLowerCase() === "true";
  }
  return value;
}

export function parseRecordsFile(text, entity, existingRecords) {
  const cleanText = text.replace(/^\uFEFF/, "");
  const firstLine = cleanText.split(/\r?\n/, 1)[0];
  const delimiter = firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const rows = parseCsv(cleanText, delimiter);
  if (rows.length < 2) throw new Error("File CSV harus memiliki header dan minimal satu data.");

  const headers = rows[0].map((header) => header.trim());
  if (headers[0] !== ENTITY_COLUMN || headers.some((header) => !header)) {
    throw new Error(`Header CSV tidak valid. File harus diawali kolom "${ENTITY_COLUMN}".`);
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error("File CSV memiliki nama kolom yang duplikat.");
  }

  const dataRows = rows.slice(1);
  const sampleByField = new Map(
    headers.slice(1).map((field) => [
      field,
      existingRecords.find((existingRecord) => existingRecord[field] !== undefined && existingRecord[field] !== null)?.[field],
    ])
  );
  const records = dataRows.map((row, rowIndex) => {
    if (row.length !== headers.length) {
      throw new Error(`Jumlah kolom pada baris ${rowIndex + 2} tidak sesuai dengan header CSV.`);
    }
    if (row[0] !== entity) {
      throw new Error(`Baris ${rowIndex + 2} bukan data ${entity}.`);
    }
    const record = {};
    for (let index = 1; index < headers.length; index += 1) {
      const field = headers[index];
      const sample = sampleByField.get(field);
      record[field] = parseCsvValue(row[index] ?? "", sample, field);
    }
    return record;
  });

  return records.map((record) => {
    delete record.id;
    return record;
  });
}

const normalizeKey = (value) => String(value ?? "")
  .normalize("NFKC")
  .trim()
  .replace(/\s+/g, " ")
  .toLocaleLowerCase("id");

function importKey(entity, record) {
  if (entity === "researchers") {
    const sinta = normalizeKey(record.sinta ?? record.sinta_id);
    if (sinta) return `sinta:${sinta}`;
    const nidn = normalizeKey(record.nidn);
    return nidn ? `nidn:${nidn}` : "";
  }
  if (entity === "publications") {
    const doi = normalizeKey(record.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
    if (doi) return `doi:${doi}`;
    const title = normalizeKey(record.title);
    const year = normalizeKey(record.year);
    return title && year ? `title-year:${title}:${year}` : "";
  }
  if (entity === "projects") {
    const code = normalizeKey(record.code ?? record.scheme_code);
    if (code) return `code:${code}`;
    const title = normalizeKey(record.title);
    const year = normalizeKey(record.fiscalYear ?? record.year);
    return title && year
      ? `project:${normalizeKey(record.sourceType)}:${title}:${year}`
      : "";
  }
  const registration = normalizeKey(record.regNo ?? record.application_number ?? record.code);
  if (registration) return `registration:${registration}`;
  const title = normalizeKey(record.title);
  const creator = normalizeKey(record.creator?.name ?? record.creator ?? record.inventor_names);
  const year = normalizeKey(record.year);
  return title && creator ? `ipr:${title}:${creator}:${year}` : "";
}

export function prepareImportRequests(entity, importedRecords, existingRecords) {
  const existingByKey = new Map();
  for (const record of existingRecords) {
    const key = importKey(entity, record);
    if (key && !existingByKey.has(key)) existingByKey.set(key, record);
  }

  const seen = new Set();
  return importedRecords.map((record, index) => {
    const key = importKey(entity, record);
    if (key && seen.has(key)) {
      throw new Error(`Baris ${index + 2} memiliki kunci data duplikat di dalam file CSV.`);
    }
    if (key) seen.add(key);

    const existing = key ? existingByKey.get(key) : null;
    const payload = { ...(existing ?? {}), ...record };
    delete payload.id;
    const action = existing ? "edit" : "add";
    const label = payload.title ?? payload.name ?? payload.code ?? entity;
    return {
      action,
      targetId: existing?.id ?? null,
      payload,
      label,
    };
  });
}
