import { useCallback, useEffect, useState } from "react";
import { suggestSdgsFromTitle } from "../utils/sdgSuggestions";

const DATABASE_NAME = "unib-scholar-operator";
const STORE_NAME = "records";
const DATABASE_VERSION = 1;
const SDG_DATA_VERSION = "2026-11-30-v3";

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }

    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local database."));
  });
}

function readRecords(entity) {
  return openDatabase().then((database) => new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(entity);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not read local records."));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not read local records."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error("Local database read was aborted."));
    };
  }));
}

function writeRecords(entity, records) {
  return openDatabase().then((database) => new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(records, entity);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not save local records."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error("Local database write was aborted."));
    };
  }));
}

async function fetchInitialRecords(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load initial records (HTTP ${response.status}).`);

  const records = await response.json();
  if (!Array.isArray(records)) throw new Error("Initial data is not a record list.");
  return records;
}

async function initializeRecords(entity, initialDataUrl) {
  const versionKey = `${entity}:sdg-data-version`;
  const [storedRecords, storedVersion] = await Promise.all([
    readRecords(entity),
    readRecords(versionKey),
  ]);

  if (storedRecords !== undefined) {
    if (!Array.isArray(storedRecords)) throw new Error("Saved local data is not a record list.");
    if (storedVersion === SDG_DATA_VERSION) return storedRecords;
  }

  const initialRecords = await fetchInitialRecords(initialDataUrl);
  if (storedRecords === undefined) {
    await writeRecords(versionKey, SDG_DATA_VERSION);
    return initialRecords;
  }

  const sourceById = new Map(initialRecords.map((record) => [record.id, record]));
  const migratedRecords = storedRecords.map((record) => {
    if (Array.isArray(record.sdgs) && record.sdgs.length) return record;

    const sourceRecord = sourceById.get(record.id);
    const sdgs = sourceRecord?.title === record.title && sourceRecord.sdgs?.length
      ? sourceRecord.sdgs
      : suggestSdgsFromTitle(record.title);
    return sdgs.length ? { ...record, sdgs } : record;
  });

  await writeRecords(entity, migratedRecords);
  await writeRecords(versionKey, SDG_DATA_VERSION);
  return migratedRecords;
}

export function nextLocalRecordId(records) {
  return records.reduce((highest, record) => Math.max(highest, Number(record.id) || 0), 0) + 1;
}

export default function useLocalAdminRecords(entity, initialDataUrl, enabled = true) {
  const [state, setState] = useState({ records: [], error: "", loading: true });

  useEffect(() => {
    if (!enabled) return undefined;

    let active = true;

    initializeRecords(entity, initialDataUrl)
      .then((records) => {
        if (active) setState({ records, error: "", loading: false });
      })
      .catch((error) => {
        if (active) {
          setState({
            records: [],
            error: `Could not load local ${entity} data: ${error.message}`,
            loading: false,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [entity, initialDataUrl, enabled]);

  const saveRecords = useCallback(async (records) => {
    try {
      await writeRecords(entity, records);
      setState({ records, error: "", loading: false });
      return true;
    } catch (error) {
      setState((previous) => ({
        ...previous,
        error: `Could not save local ${entity} data: ${error.message}`,
      }));
      return false;
    }
  }, [entity]);

  return {
    records: enabled ? state.records : [],
    error: enabled ? state.error : "",
    loading: enabled ? state.loading : false,
    saveRecords,
  };
}
