import React, { useEffect } from "react";
import { lockScroll, unlockScroll } from "../../utils/scrollLock";

function getExternalUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

const CloseIcon = () => (
  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

export default function IntellectualPropertyModal({
  record,
  onClose,
  similarRecords = [],
  similarRecordsLoading = false,
  similarRecordsError = "",
  onSelectSimilarRecord,
}) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    lockScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [onClose]);

  if (!record) return null;

  const sourceUrl = getExternalUrl(record.source_url);
  const details = [
    ["Application number", record.application_number],
    ["Inventor(s)", record.inventor_names],
    ["Holder / Description", record.holder_description],
  ].filter(([, value]) => value != null && String(value).trim() !== "");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={record.title}
        className="relative max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-lg bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex h-1.5">
          <div className="flex-1" style={{ background: "var(--color-navy)" }} />
          <div className="w-10 bg-yellow-400" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-5 top-5 z-10 text-gray-400 transition-colors hover:text-gray-700"
        >
          <CloseIcon />
        </button>

        <div className="p-4 sm:p-6 md:p-8">
          <div className="grid gap-6 md:gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <main className="min-w-0">
              <div className="mb-3 flex items-start justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800">
                  {record.ipr_type || "Intellectual Property"}
                </span>
                {record.registration_year != null && (
                  <span className="flex-shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 text-sm font-bold text-teal-700">
                    {record.registration_year}
                  </span>
                )}
              </div>

              <h2 className="mb-3 pr-8 text-xl sm:text-2xl font-bold leading-snug text-navy break-words">{record.title}</h2>
              <p className="mb-5 text-xs text-gray-500">
                <span className="rounded bg-gray-100 px-2 py-0.5 font-mono text-gray-600">
                  Record #{record.id}
                </span>
              </p>

              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                {details.map(([label, value]) => (
                  <div key={label} className={label === "Holder / Description" ? "sm:col-span-2" : ""}>
                    <dt className="font-semibold text-navy">{label}</dt>
                    <dd className="mt-1 whitespace-pre-line break-words leading-relaxed text-gray-600">
                      {value}
                    </dd>
                  </div>
                ))}
                {details.length === 0 && (
                  <p className="text-sm text-gray-500">Detail belum tersedia pada data sumber.</p>
                )}
              </dl>

              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-block text-sm font-semibold text-blue-700 hover:underline"
                >
                  View source record →
                </a>
              )}
            </main>

            <aside className="border-t border-gray-100 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <h3 className="mb-1 text-lg font-bold text-navy">Similar IP</h3>
              <p className="mb-4 text-xs leading-relaxed text-gray-500">
                Diutamakan berdasarkan kesamaan nama inventor; judul dan jenis IP menjadi faktor pendukung.
              </p>
              {similarRecordsLoading && (
                <p className="text-sm text-gray-500">Memuat IP serupa...</p>
              )}
              {similarRecordsError && (
                <p role="alert" className="text-sm text-red-600">{similarRecordsError}</p>
              )}
              {!similarRecordsLoading && !similarRecordsError && similarRecords.length === 0 && (
                <p className="text-sm text-gray-500">
                  Belum ada IP serupa dengan metadata yang cukup.
                </p>
              )}
              <div className="flex flex-col gap-3">
                {similarRecords.map((similarRecord) => (
                  <button
                    key={similarRecord.id}
                    type="button"
                    onClick={() => onSelectSimilarRecord?.(similarRecord)}
                    aria-label={`Buka IP serupa: ${similarRecord.title}`}
                    className="w-full rounded-xl border border-gray-200 p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50"
                  >
                    <span className="mb-1 flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold leading-snug text-navy">
                        {similarRecord.title}
                      </span>
                      <span className="flex-shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                        {similarRecord.similarityPercent}%
                      </span>
                    </span>
                    <span className="text-xs text-gray-500">
                      {similarRecord.ipr_type || "IP"} · {similarRecord.registration_year || "Tahun tidak tercatat"}
                    </span>
                  </button>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
