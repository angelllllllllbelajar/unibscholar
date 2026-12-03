import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import ScrollableTableWrap from "../shared/ScrollableTableWrap";
import { lockScroll, unlockScroll } from "../../utils/scrollLock";
import "../../styles/shared/import-confirm-modal.css";

const ENTITY_LABELS = {
  researchers: "Researchers",
  publications: "Publications",
  projects: "Projects",
  ipr: "Intellectual Property (IPR)",
};

const UploadFileIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
    />
  </svg>
);

const CloseIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const SearchIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
    />
  </svg>
);

const TrashIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
    />
  </svg>
);

function extractText(value) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return value.map(extractText).filter(Boolean).join(", ");
  }
  if (typeof value === "object") {
    if ("name" in value) return extractText(value.name);
    return Object.values(value).map(extractText).filter(Boolean).join(", ");
  }
  return String(value).trim();
}

function textOf(value) {
  const text = extractText(value);
  return text || "—";
}

function getEntityColumns(entity) {
  if (entity === "researchers") {
    return [
      {
        key: "name",
        header: "Nama & Email",
        render: (p) => ({
          main: textOf(p.name ?? p.full_name),
          sub: textOf(p.email),
        }),
      },
      {
        key: "ids",
        header: "NIDN / SINTA",
        render: (p) => ({
          main: `NIDN: ${textOf(p.nidn)}`,
          sub: `SINTA: ${textOf(p.sinta ?? p.sinta_id)}`,
        }),
      },
      {
        key: "faculty",
        header: "Fakultas & Prodi",
        render: (p) => ({
          main: textOf(p.faculty),
          sub: textOf(p.department),
        }),
      },
      {
        key: "rank",
        header: "Jabatan",
        render: (p) => ({
          main: textOf(p.rank ?? p.academic_rank),
          sub: null,
        }),
      },
    ];
  }

  if (entity === "publications") {
    return [
      {
        key: "title",
        header: "Judul & Jurnal",
        render: (p) => ({
          main: textOf(p.title),
          sub: textOf(p.journal),
        }),
      },
      {
        key: "author",
        header: "Penulis",
        render: (p) => ({
          main: textOf(p.author ?? p.authors),
          sub: null,
        }),
      },
      {
        key: "yearType",
        header: "Tahun & Tipe",
        render: (p) => ({
          main: textOf(p.year),
          sub: textOf(p.type),
        }),
      },
      {
        key: "doiFaculty",
        header: "DOI & Fakultas",
        render: (p) => ({
          main: textOf(p.doi),
          sub: textOf(p.faculty),
        }),
      },
    ];
  }

  if (entity === "projects") {
    return [
      {
        key: "codeTitle",
        header: "Kode & Judul",
        render: (p) => ({
          main: textOf(p.title),
          sub: textOf(p.code ?? p.scheme_code),
        }),
      },
      {
        key: "pi",
        header: "Ketua / PI",
        render: (p) => ({
          main: textOf(p.pi),
          sub: null,
        }),
      },
      {
        key: "yearScheme",
        header: "Tahun & Skema",
        render: (p) => ({
          main: textOf(p.fiscalYear ?? p.year),
          sub: textOf(p.scheme),
        }),
      },
      {
        key: "facultySource",
        header: "Fakultas & Sumber",
        render: (p) => ({
          main: textOf(p.faculty),
          sub: textOf(p.sourceType),
        }),
      },
    ];
  }

  return [
    {
      key: "regTitle",
      header: "No. Registrasi & Judul",
      render: (p) => ({
        main: textOf(p.title),
        sub: textOf(p.regNo ?? p.application_number ?? p.code),
      }),
    },
    {
      key: "creator",
      header: "Pencipta",
      render: (p) => ({
        main: textOf(p.creator ?? p.inventor_names),
        sub: null,
      }),
    },
    {
      key: "typeYear",
      header: "Jenis & Tahun",
      render: (p) => ({
        main: textOf(p.type),
        sub: textOf(p.year),
      }),
    },
    {
      key: "faculty",
      header: "Fakultas",
      render: (p) => ({
        main: textOf(p.faculty),
        sub: null,
      }),
    },
  ];
}

function itemSearchBlob(item) {
  const parts = [extractText(item.label)];
  if (item.payload && typeof item.payload === "object") {
    for (const value of Object.values(item.payload)) {
      const text = extractText(value);
      if (text) parts.push(text);
    }
  }
  return parts.join(" ").toLocaleLowerCase("id");
}

export default function ImportConfirmModal({
  entity,
  fileName,
  items,
  initialCount,
  busy = false,
  error = "",
  onRemoveItem,
  onRestoreAll,
  onConfirm,
  onCancel,
}) {
  const [actionFilter, setActionFilter] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    lockScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [busy, onCancel]);

  const counts = useMemo(() => {
    let add = 0;
    let edit = 0;
    for (const item of items) {
      if (item.action === "edit") edit += 1;
      else add += 1;
    }
    return {
      total: items.length,
      add,
      edit,
      removed: Math.max(0, initialCount - items.length),
    };
  }, [items, initialCount]);

  const columns = useMemo(() => getEntityColumns(entity), [entity]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    return items.filter((item) => {
      if (actionFilter !== "all" && item.action !== actionFilter) return false;
      if (!query) return true;
      return itemSearchBlob(item).includes(query);
    });
  }, [items, actionFilter, search]);

  const entityLabel = ENTITY_LABELS[entity] ?? entity;

  return createPortal(
    <div
      className="icm-backdrop"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="icm-modal-title"
        className="icm-dialog"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="icm-accent" />

        <div className="icm-head">
          <span className="icm-head__icon" aria-hidden="true">
            <UploadFileIcon />
          </span>
          <div className="icm-head__text">
            <h2 id="icm-modal-title" className="icm-head__title">
              Konfirmasi Import {entityLabel}
            </h2>
            <p className="icm-head__sub">
              File: <strong>{fileName || "data.csv"}</strong> — Periksa daftar data di bawah ini. Anda dapat menghapus baris yang tidak ingin diimpor sebelum dikirim.
            </p>
          </div>
          <button
            type="button"
            className="icm-close"
            aria-label="Tutup popup konfirmasi"
            disabled={busy}
            onClick={onCancel}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="icm-summary">
          <span className="icm-chip">
            Total Siap Kirim: {counts.total} / {initialCount}
          </span>
          <span className="icm-chip icm-chip--add">
            Data Baru: {counts.add}
          </span>
          <span className="icm-chip icm-chip--edit">
            Update Data Lama: {counts.edit}
          </span>
          {counts.removed > 0 && (
            <>
              <span className="icm-chip icm-chip--removed">
                Dihapus: {counts.removed}
              </span>
              <button
                type="button"
                className="icm-restore-btn"
                disabled={busy}
                onClick={onRestoreAll}
              >
                Pulihkan Semua
              </button>
            </>
          )}
        </div>

        <div className="icm-controls">
          <div className="icm-pills" role="group" aria-label="Filter status data import">
            <button
              type="button"
              className={`icm-pill ${actionFilter === "all" ? "icm-pill--active" : ""}`}
              onClick={() => setActionFilter("all")}
            >
              Semua ({counts.total})
            </button>
            <button
              type="button"
              className={`icm-pill ${actionFilter === "add" ? "icm-pill--active" : ""}`}
              onClick={() => setActionFilter("add")}
            >
              Baru ({counts.add})
            </button>
            <button
              type="button"
              className={`icm-pill ${actionFilter === "edit" ? "icm-pill--active" : ""}`}
              onClick={() => setActionFilter("edit")}
            >
              Update ({counts.edit})
            </button>
          </div>

          <div className="icm-search">
            <SearchIcon />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari data di daftar import…"
              aria-label="Cari data di daftar import"
            />
          </div>
        </div>

        {error && (
          <div role="alert" className="icm-error">
            Impor gagal: {error}
          </div>
        )}

        <div className="icm-body">
          {items.length === 0 ? (
            <div className="icm-empty">
              <p>Semua data telah dihapus dari daftar import.</p>
              <button
                type="button"
                className="icm-restore-btn"
                disabled={busy}
                onClick={onRestoreAll}
              >
                Pulihkan Semua Data
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="icm-empty">
              <p>Tidak ada data yang cocok dengan filter.</p>
            </div>
          ) : (
            <ScrollableTableWrap>
              <table className="icm-table">
                <thead>
                  <tr>
                    <th>Baris CSV</th>
                    <th>Status</th>
                    {columns.map((column) => (
                      <th key={column.key}>{column.header}</th>
                    ))}
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const isEdit = item.action === "edit";
                    return (
                      <tr key={item.uid}>
                        <td className="icm-row-num">#{item.rowNumber}</td>
                        <td>
                          <span className={`icm-badge ${isEdit ? "icm-badge--edit" : "icm-badge--add"}`}>
                            {isEdit ? "Update" : "Baru"}
                          </span>
                        </td>
                        {columns.map((column) => {
                          const cell = column.render(item.payload ?? {});
                          return (
                            <td key={column.key}>
                              <div className="icm-cell-main">{cell.main}</div>
                              {cell.sub !== null && (
                                <div className="icm-cell-sub">{cell.sub}</div>
                              )}
                            </td>
                          );
                        })}
                        <td>
                          <button
                            type="button"
                            className="icm-del-btn"
                            disabled={busy}
                            onClick={() => onRemoveItem(item.uid)}
                            aria-label={`Hapus baris ${item.rowNumber} dari daftar import`}
                          >
                            <TrashIcon />
                            Hapus
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </ScrollableTableWrap>
          )}
        </div>

        <div className="icm-footer">
          <p className="icm-footer__note">
            Data yang dikonfirmasi akan dikirim ke antrean persetujuan Admin.
          </p>
          <div className="icm-footer__actions">
            <button
              type="button"
              className="icm-cancel"
              disabled={busy}
              onClick={onCancel}
            >
              Batal
            </button>
            <button
              type="button"
              className="icm-confirm"
              disabled={busy || items.length === 0}
              onClick={onConfirm}
            >
              {busy ? "Mengirim..." : `Konfirmasi & Kirim (${items.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
