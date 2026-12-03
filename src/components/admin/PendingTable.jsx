import React, { useMemo, useState } from "react";
import ConfirmDialog from "./ConfirmDialog";
import RequestReviewModal from "./RequestReviewModal";
import ScrollableTableWrap from "../shared/ScrollableTableWrap";
import { useAdminData } from "../../context/adminDataContext";

const FunnelIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h18M6 8h12M9 12h6M12 16h0" />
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

const TrashIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const ChevronLeft = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
  </svg>
);

const ChevronRight = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </svg>
);

const SearchIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

const EyeIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

function SourceIcon({ icon }) {
  if (icon === "scopus") {
    return (
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10m0-7h6m-6 3h6m10-6v10m0-7h-6m6 3h-6" />
      </svg>
    );
  }
  if (icon === "node") {
    return (
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v4m0 8v4m8-8h-4M8 12H4m12.5-3.5l-2.8 2.8m-3.4 3.4l-2.8 2.8m9-0l-2.8-2.8m-3.4-3.4L7.5 8.5" />
      </svg>
    );
  }
  if (icon === "scholar") {
    return (
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0v6" />
      </svg>
    );
  }
  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

const FILTER_OPTIONS = [
  { id: "all", label: "All Statuses" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

const STATUS_LABEL = {
  pending: "Pending",
  approved: "Completed",
  rejected: "Rejected",
};

const PAGE_SIZE = 5;

function toDashboardRow(request, status = "pending") {
  const payload = request.payload && typeof request.payload === "object"
    ? request.payload
    : {};
  const isProject = request.entity === "projects";
  const title = payload.title ?? request.label ?? "Untitled request";
  const author = isProject
    ? payload.pi?.name ?? payload.leadResearcher ?? "—"
    : payload.author ?? payload.authors ?? "—";
  const authorId = isProject
    ? payload.pi?.faculty ?? payload.faculty ?? "—"
    : payload.nidn ?? "—";
  const qualifier = isProject
    ? [payload.code, payload.period].filter(Boolean).join(" · ") || "Project request"
    : payload.doi
      ? `DOI: ${payload.doi}`
      : payload.year
        ? `Year: ${payload.year}`
        : "Publication request";
  const sourceLabel = isProject
    ? payload.scheme ?? payload.funder ?? "Project"
    : payload.type ?? "Operator submission";

  return {
    id: request.id,
    title,
    venue: isProject ? payload.funder ?? payload.scheme ?? "Research project" : payload.journal ?? "—",
    qualifier,
    author: String(author),
    authorId: String(authorId),
    date: Number.isFinite(Number(request.createdAt))
      ? new Date(Number(request.createdAt)).toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
          year: "numeric",
        })
      : "—",
    createdAt: Number(request.createdAt) || 0,
    source: {
      label: sourceLabel,
      variant: isProject || payload.doi ? "blue" : "gray",
      icon: isProject ? "node" : "scholar",
    },
    status,
    decisionNote: request.decisionNote ?? "",
    raw: request,
  };
}

export default function PendingTable() {
  const { requests, resolved, approve, reject, deleteResolved, loading, error: dataError } = useAdminData();
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [modalError, setModalError] = useState("");
  const [decisionError, setDecisionError] = useState("");

  const needle = query.trim().toLowerCase();

  const rows = useMemo(
    () => [
      ...requests
        .filter((request) => ["publications", "projects"].includes(request.entity))
        .map((request) => toDashboardRow(request)),
      ...resolved
        .filter((request) => ["publications", "projects"].includes(request.entity))
        .map((request) => toDashboardRow(request, request.decision)),
    ].sort((a, b) => b.createdAt - a.createdAt),
    [requests, resolved]
  );

  const filteredRows = rows.filter(
    (row) =>
      (statusFilter === "all" || row.status === statusFilter) &&
      (!needle ||
        [row.title, row.venue, row.qualifier, row.author, row.authorId, row.source.label]
          .some((value) => String(value).toLowerCase().includes(needle)))
  );
  const pendingCount = rows.filter((row) => row.status === "pending").length;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const firstResult = filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(currentPage * PAGE_SIZE, filteredRows.length);
  const visibleRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleDecision = async (requestId, decision, note = "", { fromModal = false } = {}) => {
    if (busyId !== null) return;
    setBusyId(requestId);
    setDecisionError("");
    if (fromModal) setModalError("");
    try {
      await (decision === "approved" ? approve(requestId, note) : reject(requestId, note));
      if (fromModal) setReviewModal(null);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (fromModal) setModalError(msg);
      else setDecisionError(msg);
    } finally {
      setBusyId(null);
    }
  };

  const openReviewModal = (row, initialMode) => {
    setModalError("");
    setReviewModal({
      request: row.raw,
      status: row.status,
      initialMode,
    });
  };

  const handleDeleteHistory = async () => {
    if (!historyTarget || busyId !== null) return;
    setBusyId(historyTarget.id);
    setDecisionError("");
    try {
      await deleteResolved(historyTarget.id);
      setHistoryTarget(null);
    } catch (error) {
      setDecisionError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="ad-tablecard">
      <div className="ad-tablecard__head">
        <div className="ad-tablecard__headleft">
          <div className="ad-tablecard__title">
            Publication and Project Approval Requests
            <span className="ad-pill-pending">{pendingCount} Pending</span>
          </div>

          <div className="ad-tablesearch">
            <div className="ad-searchfield">
              <SearchIcon />
              <input
                type="text"
                placeholder="Search publications and projects..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <button type="button" className="ad-searchbtn">Search</button>
          </div>
        </div>

        <div className="ad-tablecard__actions">
          <div className="ad-filterwrap">
            <button
              type="button"
              className="ad-filterbtn"
              onClick={() => setFilterOpen((v) => !v)}
            >
              <FunnelIcon />
              Filter
            </button>
            {filterOpen && (
              <div className="ad-filtermenu">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`ad-filtermenu__item ${statusFilter === opt.id ? "ad-filtermenu__item--active" : ""}`}
                    onClick={() => {
                      setStatusFilter(opt.id);
                      setFilterOpen(false);
                      setPage(1);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {(dataError || decisionError) && (
        <p className="ad-note" role="alert">
          {decisionError ? `Unable to save decision: ${decisionError}` : dataError}
        </p>
      )}

      <ScrollableTableWrap>
        <table className="ad-table">
          <thead>
            <tr>
              <th>Title &amp; Venue</th>
              <th>Lead Author &amp; ID</th>
              <th>Date Submitted</th>
              <th>Indexing Source</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.id}>
                <td>
                  <p className="ad-cell-title">{row.title}</p>
                  <p className="ad-cell-sub">
                    <span>{row.venue}</span>
                    <span className="ad-cell-sub__dot">•</span>
                    <span>{row.qualifier}</span>
                  </p>
                </td>
                <td>
                  <p className="ad-cell-author">{row.author}</p>
                  <p className="ad-cell-id">ID: {row.authorId}</p>
                </td>
                <td>
                  <span className="ad-cell-date">{row.date}</span>
                </td>
                <td>
                  <span className={`ad-src ad-src--${row.source.variant}`}>
                    <SourceIcon icon={row.source.icon} />
                    {row.source.label}
                  </span>
                </td>
                <td>
                  <span className={`ad-status ad-status--${row.status}`}>
                    <i className="ad-status__dot" />
                    {STATUS_LABEL[row.status]}
                  </span>
                  {row.status === "rejected" && row.decisionNote && (
                    <p className="ad-decision-note" title={row.decisionNote}>
                      {row.decisionNote}
                    </p>
                  )}
                </td>
                <td>
                  <div className="ad-actions">
                    <button
                      type="button"
                      className="ad-detail"
                      disabled={busyId !== null}
                      onClick={() => openReviewModal(row, "detail")}
                    >
                      <EyeIcon />
                      Detail
                    </button>
                    {row.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          className="ad-approve"
                          disabled={busyId !== null}
                          onClick={() => handleDecision(row.id, "approved")}
                        >
                          <CheckIcon />
                          {busyId === row.id ? "Processing…" : "Approve"}
                        </button>
                        <button
                          type="button"
                          className="ad-reject"
                          disabled={busyId !== null}
                          onClick={() => openReviewModal(row, "reject")}
                        >
                          <XIcon />
                          {busyId === row.id ? "Processing…" : "Reject"}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="ad-reject ad-history-delete"
                        title="Delete approval history"
                        aria-label="Delete approval history"
                        disabled={busyId !== null}
                        onClick={() => setHistoryTarget(row)}
                      >
                        <TrashIcon />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && visibleRows.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <p className="ad-empty">
                    {dataError
                      ? "Approval requests could not be loaded."
                      : "No publication or project requests match this filter."}
                  </p>
                </td>
              </tr>
            )}
            {loading && visibleRows.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <p className="ad-empty">Loading approval requests…</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ScrollableTableWrap>

      {reviewModal && (
        <RequestReviewModal
          request={reviewModal.request}
          status={reviewModal.status}
          initialMode={reviewModal.initialMode}
          busy={busyId === reviewModal.request.id}
          error={modalError}
          onApprove={(id) => handleDecision(id, "approved", "", { fromModal: true })}
          onReject={(id, note) => handleDecision(id, "rejected", note, { fromModal: true })}
          onClose={() => {
            if (busyId === null) {
              setReviewModal(null);
              setModalError("");
            }
          }}
        />
      )}

      {historyTarget && (
        <ConfirmDialog
          tone="delete"
          title="Delete Approval History?"
          message="This permanently removes the resolved request from approval history. Any data already published by an approved request will remain unchanged."
          confirmLabel={busyId === historyTarget.id ? "Deleting…" : "Delete History"}
          onConfirm={handleDeleteHistory}
          onCancel={() => {
            if (busyId === null) setHistoryTarget(null);
          }}
        />
      )}

      <div className="ad-tablefoot">
        <p className="ad-tablefoot__info">
          Showing <strong>{firstResult}</strong> to <strong>{lastResult}</strong> of{" "}
          <strong>{filteredRows.length}</strong> items
        </p>
        <div className="ad-tablefoot__nav">
          <button
            type="button"
            className="ad-pagebtn"
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
          >
            <ChevronLeft />
            Previous
          </button>
          <span>{currentPage} / {pageCount}</span>
          <button
            type="button"
            className="ad-pagebtn"
            disabled={currentPage === pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
            <ChevronRight />
          </button>
        </div>
      </div>
    </div>
  );
}
