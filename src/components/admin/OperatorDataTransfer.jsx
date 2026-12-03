import React, { useRef, useState } from "react";
import ImportConfirmModal from "./ImportConfirmModal";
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
  const [pendingImport, setPendingImport] = useState(null);
  const [submitError, setSubmitError] = useState("");

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setBusy(true);
    setMessage("");
    setFailed(false);
    setSubmitError("");
    try {
      const importedRecords = parseRecordsFile(await file.text(), entity, records);
      if (!submitMany) throw new Error("Fitur impor belum tersedia untuk data ini.");
      const requests = prepareImportRequests(entity, importedRecords, records);
      const stamp = Date.now();
      const wrapped = requests.map((req, index) => ({
        ...req,
        uid: `${stamp}-${index}`,
        rowNumber: index + 2,
      }));
      setPendingImport({
        fileName: file.name,
        initialItems: wrapped,
        items: wrapped,
      });
    } catch (error) {
      setFailed(true);
      setMessage(`Impor gagal: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveItem = (uid) => {
    setSubmitError("");
    setPendingImport((prev) =>
      prev ? { ...prev, items: prev.items.filter((item) => item.uid !== uid) } : prev
    );
  };

  const handleRestoreAll = () => {
    setSubmitError("");
    setPendingImport((prev) => (prev ? { ...prev, items: prev.initialItems } : prev));
  };

  const handleCancelImport = () => {
    if (busy) return;
    setPendingImport(null);
    setSubmitError("");
  };

  const handleConfirmImport = async () => {
    if (!pendingImport || pendingImport.items.length === 0 || busy) return;
    setBusy(true);
    setSubmitError("");
    try {
      const requests = pendingImport.items.map(({ action, targetId, payload, label }) => ({
        action,
        targetId,
        payload,
        label,
      }));
      const submitted = await submitMany(entity, requests);
      const addCount = requests.filter((req) => req.action !== "edit").length;
      const editCount = requests.filter((req) => req.action === "edit").length;
      setPendingImport(null);
      setFailed(false);
      setMessage(
        `${submitted} usulan data dikirim ke antrean persetujuan Admin (${addCount} baru, ${editCount} update).`
      );
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : String(error));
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
      {busy && !pendingImport && (
        <span role="status" className="text-xs text-slate-500">Memproses CSV…</span>
      )}
      {message && (
        <p role={failed ? "alert" : "status"} className="basis-full text-xs text-slate-600">
          {message}
        </p>
      )}
      {pendingImport && (
        <ImportConfirmModal
          entity={entity}
          fileName={pendingImport.fileName}
          items={pendingImport.items}
          initialCount={pendingImport.initialItems.length}
          busy={busy}
          error={submitError}
          onRemoveItem={handleRemoveItem}
          onRestoreAll={handleRestoreAll}
          onConfirm={handleConfirmImport}
          onCancel={handleCancelImport}
        />
      )}
    </div>
  );
}
