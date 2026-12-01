import React, { useEffect, useState } from "react";
import { lockScroll, unlockScroll } from "../../utils/scrollLock";

export default function ContactResearcherModal({ researcherId, fallbackName, onClose }) {
  const [contact, setContact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    lockScroll();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      unlockScroll();
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    const loadContact = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(
          `http://localhost:3000/researchers/${encodeURIComponent(researcherId)}/contact`,
          { signal: controller.signal }
        );
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || `Gagal memuat kontak dosen (HTTP ${response.status}).`);
        }
        if (!result.data || typeof result.data !== "object") {
          throw new Error("Format data kontak dosen tidak valid.");
        }
        setContact(result.data);
      } catch (loadError) {
        if (loadError.name === "AbortError") return;
        console.error("Gagal memuat kontak dosen:", loadError);
        setError(loadError.message || "Kontak dosen gagal dimuat.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadContact();
    return () => controller.abort();
  }, [researcherId]);

  const email = String(contact?.email || "").trim();
  const recipientName = contact?.name || fallbackName;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-researcher-title"
        className="w-full max-w-xl rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-5 sm:px-7">
          <h2 id="contact-researcher-title" className="text-xl font-bold text-slate-900">
            Informasi Kontak Dosen
          </h2>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="space-y-5 px-5 py-6 sm:px-7">
          {loading && <p className="text-sm text-slate-600" role="status">Memuat informasi kontak dosen...</p>}
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}

          {!loading && !error && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nama Dosen</p>
              <p className="mt-1 text-base font-semibold text-slate-900">{recipientName}</p>
            </div>
          )}

          {!loading && !error && contact?.nip && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">NIP</p>
              <p className="mt-1 font-mono text-sm text-slate-800">{contact.nip}</p>
            </div>
          )}

          {!loading && !error && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Email UNIB</p>
              {email ? (
                <a
                  href={`mailto:${encodeURI(email)}`}
                  className="mt-1 inline-block break-all text-sm font-medium text-blue-700 underline decoration-blue-200 underline-offset-2 hover:text-blue-900"
                >
                  {email}
                </a>
              ) : (
                <p className="mt-1 text-sm text-amber-700" role="status">
                  Email dosen belum tersedia pada data kontak UNIB.
                </p>
              )}
            </div>
          )}
        </div>

        <footer className="flex justify-end gap-3 border-t border-slate-100 px-5 py-4 sm:px-7">
          {email && !loading && !error && (
            <a
              href={`mailto:${encodeURI(email)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 font-semibold text-white transition hover:bg-blue-800"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l9 6 9-6M5 5h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z" />
              </svg>
              Hubungi via Email
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Tutup
          </button>
        </footer>
      </section>
    </div>
  );
}
