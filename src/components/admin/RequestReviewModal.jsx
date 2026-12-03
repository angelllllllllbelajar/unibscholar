import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { lockScroll, unlockScroll } from "../../utils/scrollLock";
import "../../styles/shared/request-review-modal.css";

const ENTITY_LABELS = {
  researchers: "Researcher",
  publications: "Publication",
  projects: "Project",
  ipr: "Intellectual Property (IPR)",
};

const ACTION_META = {
  add: { label: "Create New", className: "rrm-badge--add" },
  edit: { label: "Update Metadata", className: "rrm-badge--edit" },
  delete: { label: "Deletion Request", className: "rrm-badge--delete" },
};

const STATUS_META = {
  pending: { label: "Pending Review", className: "rrm-badge--pending" },
  approved: { label: "Approved", className: "rrm-badge--approved" },
  rejected: { label: "Rejected", className: "rrm-badge--rejected" },
};

const ENTITY_FIELDS = {
  researchers: [
    { key: "name", altKeys: ["full_name"], label: "Full Name", full: true },
    { key: "nidn", label: "NIDN" },
    { key: "rank", altKeys: ["academic_rank"], label: "Academic Rank" },
    { key: "faculty", label: "Faculty" },
    { key: "department", label: "Department" },
    { key: "institution", label: "Institution" },
    { key: "email", label: "Email" },
    { key: "orcid", label: "ORCID" },
    { key: "scopus", altKeys: ["scopus_id"], label: "Scopus ID" },
    { key: "scholar", altKeys: ["scholar_id"], label: "Google Scholar ID" },
    { key: "sinta", altKeys: ["sinta_id"], label: "SINTA ID" },
    { key: "researchTopics", altKeys: ["expertise", "topics"], label: "Research Topics", kind: "tags", full: true },
    { key: "photo", altKeys: ["photo_path"], label: "Photo Path" },
    { key: "sdgAssignments", label: "SDG Assignments", kind: "sdgs", full: true },
  ],
  publications: [
    { key: "title", label: "Publication Title", full: true },
    { key: "type", altKeys: ["publication_type"], label: "Publication Type" },
    { key: "year", label: "Year" },
    { key: "doi", label: "DOI" },
    { key: "journal", altKeys: ["journal_or_publisher"], label: "Journal / Publisher", full: true },
    { key: "author", altKeys: ["authors"], label: "Authors", full: true },
    { key: "nidn", label: "Author NIDN" },
    { key: "faculty", label: "Faculty" },
    { key: "volume", label: "Volume / Issue" },
    { key: "pages", altKeys: ["page_range"], label: "Pages" },
    { key: "status", label: "Review Status" },
    { key: "topics", label: "Topics", kind: "tags", full: true },
    { key: "sdgs", label: "SDGs", kind: "sdgs", full: true },
    { key: "abstract", label: "Abstract", full: true },
  ],
  projects: [
    { key: "title", label: "Project Title", full: true },
    { key: "code", altKeys: ["scheme_code"], label: "Project Code" },
    { key: "sourceType", label: "Source Type" },
    { key: "scheme", label: "Scheme" },
    { key: "funder", label: "Funder" },
    { key: "pi", label: "Principal Investigator (PI)" },
    { key: "coInvestigators", altKeys: ["member_names"], label: "Co-Investigators", full: true },
    { key: "faculty", label: "Faculty" },
    { key: "fiscalYear", altKeys: ["year"], label: "Fiscal Year" },
    { key: "period", label: "Period" },
    { key: "startDate", label: "Start Date" },
    { key: "endDate", label: "End Date" },
    { key: "activeYears", label: "Active Years", kind: "tags" },
    { key: "budgetIdr", label: "Budget (IDR)" },
    { key: "budgetUsd", label: "Budget (USD)" },
    { key: "fundingAmount", label: "Funding Amount" },
    { key: "status", label: "Status" },
    { key: "field", label: "Research Field", full: true },
    { key: "sdgs", label: "SDGs", kind: "sdgs", full: true },
  ],
  ipr: [
    { key: "title", label: "IPR Title", full: true },
    { key: "code", label: "IPR Code" },
    { key: "regNo", altKeys: ["application_number"], label: "Registration / Application No." },
    { key: "type", label: "IPR Type" },
    { key: "year", label: "Year" },
    { key: "status", label: "DJKKI Status" },
    { key: "creator", altKeys: ["inventor_names"], label: "Creator / Inventors", full: true },
    { key: "faculty", label: "Faculty" },
    { key: "sdgs", label: "SDGs", kind: "sdgs", full: true },
  ],
};

const CloseIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const CheckIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
  </svg>
);

const XIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

function parsePayload(raw) {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" ? raw : {};
}

function formatDateTime(ts) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return "—";
  return new Date(num).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function extractString(value) {
  if (value === null || value === undefined || value === "") return "";
  if (Array.isArray(value)) {
    return value.map(extractString).filter(Boolean).join(", ");
  }
  if (typeof value === "object") {
    if ("name" in value) {
      const extra = value.faculty ? ` (${value.faculty})` : "";
      const base = extractString(value.name);
      return base ? `${base}${extra}` : extractString(value.faculty);
    }
    return Object.entries(value)
      .map(([k, v]) => {
        const s = extractString(v);
        return s ? `${k}: ${s}` : "";
      })
      .filter(Boolean)
      .join(", ");
  }
  return String(value).trim();
}

function extractList(value) {
  if (value === null || value === undefined || value === "") return [];
  if (Array.isArray(value)) return value.map(extractString).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(/[,;|]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [extractString(value)].filter(Boolean);
}

function humanizeKey(key) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function resolveFieldValue(payload, def) {
  if (payload[def.key] !== undefined && payload[def.key] !== null && payload[def.key] !== "") {
    return { matchedKey: def.key, value: payload[def.key] };
  }
  if (Array.isArray(def.altKeys)) {
    for (const alt of def.altKeys) {
      if (payload[alt] !== undefined && payload[alt] !== null && payload[alt] !== "") {
        return { matchedKey: alt, value: payload[alt] };
      }
    }
  }
  return { matchedKey: def.key, value: payload[def.key] };
}

export default function RequestReviewModal({
  request,
  status = "pending",
  initialMode = "detail",
  busy = false,
  error = "",
  onApprove,
  onReject,
  onClose,
}) {
  const [mode, setMode] = useState(initialMode);
  const [openedFromDetail, setOpenedFromDetail] = useState(initialMode === "detail");
  const [rejectNote, setRejectNote] = useState("");

  useEffect(() => {
    setMode(initialMode);
    setOpenedFromDetail(initialMode === "detail");
    setRejectNote("");
  }, [request?.id, initialMode]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    lockScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [busy, onClose]);

  const payload = useMemo(() => parsePayload(request?.payload), [request?.payload]);

  const detailFields = useMemo(() => {
    const defs = ENTITY_FIELDS[request?.entity] ?? [];
    const seenKeys = new Set(["id"]);
    const rows = [];

    for (const def of defs) {
      seenKeys.add(def.key);
      if (Array.isArray(def.altKeys)) {
        for (const alt of def.altKeys) seenKeys.add(alt);
      }
      const { value } = resolveFieldValue(payload, def);
      rows.push({
        key: def.key,
        label: def.label,
        kind: def.kind ?? "text",
        full: Boolean(def.full),
        value,
      });
    }

    for (const [key, value] of Object.entries(payload)) {
      if (seenKeys.has(key)) continue;
      rows.push({
        key,
        label: humanizeKey(key),
        kind: /sdg/i.test(key) ? "sdgs" : Array.isArray(value) ? "tags" : "text",
        full: String(extractString(value)).length > 70,
        value,
      });
    }

    return rows;
  }, [request?.entity, payload]);

  if (!request) return null;

  const entityLabel = ENTITY_LABELS[request.entity] ?? request.entity;
  const actionMeta = ACTION_META[request.action] ?? ACTION_META.add;
  const statusMeta = STATUS_META[status] ?? STATUS_META.pending;
  const titleText = extractString(payload.title ?? payload.name ?? request.label) || "Request Detail";
  const decisionNote = extractString(request.decisionNote);
  const isPending = status === "pending";

  return createPortal(
    <div
      className="rrm-backdrop"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rrm-modal-title"
        className="rrm-dialog"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="rrm-accent" />

        <div className="rrm-head">
          <div className="rrm-head__main">
            <div className="rrm-badges">
              <span className="rrm-badge rrm-badge--entity">{entityLabel}</span>
              <span className={`rrm-badge ${actionMeta.className}`}>{actionMeta.label}</span>
              <span className={`rrm-badge ${statusMeta.className}`}>{statusMeta.label}</span>
            </div>
            <h2 id="rrm-modal-title" className="rrm-head__title">
              {mode === "reject" ? "Reject Approval Request" : titleText}
            </h2>
            <p className="rrm-head__sub">
              {mode === "reject"
                ? `Berikan pesan penolakan untuk pengajuan ${entityLabel.toLowerCase()} sebelum menolak data ini.`
                : "Tinjau seluruh detail data usulan operator sebelum melakukan Approve atau Reject."}
            </p>
          </div>
          <button
            type="button"
            className="rrm-close"
            aria-label="Tutup dialog"
            disabled={busy}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="rrm-meta">
          <div className="rrm-meta__item">
            <span className="rrm-meta__label">Request ID</span>
            <span className="rrm-meta__value">#{request.id}</span>
          </div>
          <div className="rrm-meta__item">
            <span className="rrm-meta__label">Submitted By</span>
            <span className="rrm-meta__value">{extractString(request.by) || "Operator"}</span>
          </div>
          <div className="rrm-meta__item">
            <span className="rrm-meta__label">Submitted At</span>
            <span className="rrm-meta__value">{formatDateTime(request.createdAt)}</span>
          </div>
          {request.targetId && (
            <div className="rrm-meta__item">
              <span className="rrm-meta__label">Target Record ID</span>
              <span className="rrm-meta__value">{String(request.targetId)}</span>
            </div>
          )}
          {!isPending && request.decidedBy && (
            <div className="rrm-meta__item">
              <span className="rrm-meta__label">Reviewed By</span>
              <span className="rrm-meta__value">
                {request.decidedBy} ({formatDateTime(request.decidedAt)})
              </span>
            </div>
          )}
        </div>

        <div className="rrm-body">
          {mode === "reject" ? (
            <div className="rrm-reject-panel">
              <div className="rrm-reject-summary">
                <div className="rrm-reject-summary__text">
                  <p className="rrm-reject-summary__title">{titleText}</p>
                  <p className="rrm-reject-summary__sub">
                    {entityLabel} • {actionMeta.label} • Diajukan oleh {extractString(request.by) || "Operator"}
                  </p>
                </div>
                <button
                  type="button"
                  className="rrm-link-btn"
                  disabled={busy}
                  onClick={() => setMode("detail")}
                >
                  Lihat Detail Lengkap
                </button>
              </div>

              <div className="rrm-textarea-wrap">
                <label htmlFor="rrm-reject-note" className="rrm-textarea-label">
                  Pesan / Alasan Penolakan
                </label>
                <textarea
                  id="rrm-reject-note"
                  className="rrm-textarea"
                  value={rejectNote}
                  maxLength={1000}
                  disabled={busy}
                  autoFocus
                  onChange={(event) => setRejectNote(event.target.value)}
                  placeholder="Tuliskan alasan penolakan atau catatan revisi untuk operator (opsional)..."
                />
                <span className="rrm-char-count">{rejectNote.length} / 1000</span>
              </div>
            </div>
          ) : (
            <>
              {decisionNote && (
                <div className={`rrm-note-box ${status === "rejected" ? "" : "rrm-note-box--neutral"}`}>
                  <span className="rrm-note-box__label">
                    {status === "rejected" ? "Pesan Penolakan Admin" : "Catatan Admin"}
                  </span>
                  <p className="rrm-note-box__text">{decisionNote}</p>
                </div>
              )}

              {request.action === "delete" && (
                <div className="rrm-delete-banner">
                  Permintaan ini akan <strong>menghapus data</strong> (Target ID:{" "}
                  <code>{String(request.targetId ?? "—")}</code>) secara permanen dari database apabila disetujui.
                </div>
              )}

              <div className="rrm-grid">
                {detailFields.map((field) => {
                  const isTagList = field.kind === "tags" || field.kind === "sdgs";
                  const items = isTagList ? extractList(field.value) : [];
                  const textValue = extractString(field.value);
                  return (
                    <div
                      key={field.key}
                      className={`rrm-field ${field.full ? "rrm-field--full" : ""}`}
                    >
                      <span className="rrm-field__label">{field.label}</span>
                      {isTagList && items.length > 0 ? (
                        <div className="rrm-tags">
                          {items.map((item, idx) => (
                            <span
                              key={`${field.key}-${idx}`}
                              className={`rrm-tag ${field.kind === "sdgs" ? "rrm-tag--sdg" : ""}`}
                            >
                              {field.kind === "sdgs" && !/^sdg/i.test(item) ? `SDG ${item}` : item}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="rrm-field__value">{textValue || "—"}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {error && (
          <div role="alert" className="rrm-error">
            Gagal memproses keputusan: {error}
          </div>
        )}

        <div className="rrm-footer">
          {mode === "reject" ? (
            <>
              <button
                type="button"
                className="rrm-btn-secondary"
                disabled={busy}
                onClick={() => {
                  if (openedFromDetail) setMode("detail");
                  else onClose();
                }}
              >
                {openedFromDetail ? "Kembali" : "Batal"}
              </button>
              <button
                type="button"
                className="rrm-btn-reject-solid"
                disabled={busy}
                onClick={() => onReject(request.id, rejectNote)}
              >
                <XIcon />
                {busy ? "Memproses…" : "Konfirmasi Reject"}
              </button>
            </>
          ) : isPending ? (
            <>
              <button
                type="button"
                className="rrm-btn-secondary"
                disabled={busy}
                onClick={onClose}
              >
                Tutup
              </button>
              <button
                type="button"
                className="rrm-btn-reject"
                disabled={busy}
                onClick={() => {
                  setOpenedFromDetail(true);
                  setMode("reject");
                }}
              >
                <XIcon />
                Reject
              </button>
              <button
                type="button"
                className="rrm-btn-approve"
                disabled={busy}
                onClick={() => onApprove(request.id)}
              >
                <CheckIcon />
                {busy ? "Memproses…" : "Approve"}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="rrm-btn-secondary"
              disabled={busy}
              onClick={onClose}
            >
              Tutup
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
