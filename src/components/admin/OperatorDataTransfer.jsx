import React, { useRef, useState } from "react";
import {
  downloadRecords,
  parseRecordsFile,
  prepareImportRequests,
} from "../../utils/operatorDataTransfer";

const UploadIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
  </svg>
);

const DownloadIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
  </svg>
);

export default function OperatorDataTransfer({ entity, records, submitMany, disabled = false }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const importedRecords = parseRecordsFile(await file.text(), entity, records);
      if (!submitMany) throw new Error("Fitur impor belum tersedia untuk data ini.");
      const requests = prepareImportRequests(entity, importedRecords, records);
      const submitted = await submitMany(entity, requests);
      setMessage(`${submitted} usulan data dikirim ke antrean persetujuan Admin.`);
    } catch (error) {
      setFailed(true);
      setMessage(`Impor gagal: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="ad-export"
        disabled={disabled || busy}
        onClick={() => downloadRecords(entity, records)}
      >
        <DownloadIcon />
        Export CSV
      </button>
      <button
        type="button"
        className="ad-export"
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
      >
        <UploadIcon />
        Import CSV
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleImport}
        disabled={disabled || busy}
        hidden
      />
      {busy && <span role="status" className="text-xs text-slate-500">Memproses CSV…</span>}
      {message && (
        <p role={failed ? "alert" : "status"} className="basis-full text-xs text-slate-600">
          {message}
        </p>
      )}
    </div>
  );
}
