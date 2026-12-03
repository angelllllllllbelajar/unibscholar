import React, { useMemo, useState } from "react";
import AdminSidebar from "./AdminSidebar";
import AdminTopbar from "./AdminTopbar";
import ConfirmDialog from "./ConfirmDialog";
import RequestReviewModal from "./RequestReviewModal";
import ScrollableTableWrap from "../shared/ScrollableTableWrap";
import { useAdminData } from "../../context/adminDataContext";
import "../../styles/pages/admin-dashboard.css";

const PAGE_SIZE = 5;

const FILTERS = [
  { id: "all", label: "All Requests" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

const ACTION_FALLBACK = {
  add: { label: "Create New", tone: "green" },
  edit: { label: "Update Metadata", tone: "blue" },
  delete: { label: "Deletion Request", tone: "red" },
};

const COLUMNS = {
  researchers: [
    "Researcher & Identifier",
    "Faculty & Department",
    "Request Type & Date",
    "Linked External IDs",
    "Status",
    "Actions",
  ],
  publications: [
    "Title & Venue",
    "Lead Author & Operator",
    "Request Type & Date",
    "Indexing Source",
    "Status",
    "Actions",
  ],
  projects: [
    "Project Code & Title",
    "Lead PI & Operator",
    "Request Type & Date",
    "Funder & Scheme",
    "Budget & Cycle",
    "Status & Actions",
  ],
  ipr: [
    "IPR Code & Title",
    "Inventors & Operator",
    "Request Type & Date",
    "DJKKI Status & Stage",
    "Review Status",
    "Actions",
  ],
};

const SearchIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

const FilterIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
  </svg>
);

const DownloadIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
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

const EyeIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const TrashIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const PersonIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

const ChevronLeftIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </svg>
);

const fmtDate = (ts) =>
  new Date(ts).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });

const initialsOf = (name = "") =>
  name
    .replace(/[^A-Za-z\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

/** Operator submissions carry only the form payload — derive a display shape. */
const deriveDisplay = (entity, request) => {
  const payload = request.payload ?? {};
  const action = ACTION_FALLBACK[request.action] ?? ACTION_FALLBACK.add;
  const date = fmtDate(request.createdAt);
  const by = request.by ?? "Operator";

  if (entity === "publications") {
    return {
      title: payload.title ?? request.label,
      venue: payload.journal ?? "—",
      meta: payload.doi ? `DOI: ${payload.doi}` : "",
      author: payload.author ?? "—",
      authorId: payload.nidn ?? "—",
      operator: by,
      action,
      date,
      source: { label: payload.type ?? "Manual Entry", tone: "slate" },
    };
  }
  if (entity === "projects") {
    return {
      code: payload.code ?? "—",
      title: payload.title ?? request.label,
      scheme: payload.scheme ?? payload.field ?? "—",
      pi: payload.pi?.name ?? "—",
      piId: "—",
      operator: by,
      action,
      date,
      funder: { label: payload.funder ?? "—", sub: payload.scheme ?? "" },
      budget: payload.budgetIdr ?? "—",
      cycle: payload.period ?? "",
    };
  }
  if (entity === "ipr") {
    return {
      title: payload.title ?? request.label,
      code: payload.code ?? "—",
      type: payload.type ?? "—",
      ref: payload.regNo ? `DJKKI Ref: ${payload.regNo}` : "",
      inventor: payload.creator?.name ?? "—",
      nidn: "—",
      operator: by,
      action,
      date,
      stage: { label: payload.status ?? "—", sub: payload.faculty ?? "" },
    };
  }
  return {
    initials: initialsOf(payload.name ?? request.label),
    tone: "slate",
    name: payload.name ?? request.label,
    nidn: payload.nidn ?? "—",
    staffId: payload.staffId ?? "—",
    submittedBy: by,
    faculty: payload.faculty ?? "—",
    dept: payload.rank ?? "—",
    action,
    date,
    ids: [
      payload.orcid && { label: `ORCID: ${payload.orcid}`, tone: "green" },
      payload.scopus && { label: `Scopus: ${payload.scopus}`, tone: "blue" },
      payload.scholar && { label: "Google Scholar", tone: "slate" },
    ].filter(Boolean),
  };
};

const ActionChip = ({ action }) => (
  <span className={`ad-chip ad-chip--${action.tone}`}>{action.label}</span>
);

const StatusPill = ({ status }) => (
  <span className={`ad-status ad-status--${status}`}>
    <span className="ad-status__dot" />
    {status === "approved" ? "Completed" : status.charAt(0).toUpperCase() + status.slice(1)}
  </span>
);

const StatusCell = ({ status, note }) => (
  <div>
    <StatusPill status={status} />
    {status === "rejected" && note && (
      <p className="ad-decision-note" title={note}>
        {note}
      </p>
    )}
  </div>
);

const ActionsCell = ({ vm, onViewDetail, onApprove, onOpenReject, onDelete, busy, disabled }) => (
  <div className="ad-actions">
    <button
      type="button"
      className="ad-detail"
      disabled={disabled}
      onClick={() => onViewDetail(vm)}
    >
      <EyeIcon />
      Detail
    </button>
    {vm.status === "pending" ? (
      <>
        <button
          type="button"
          className="ad-approve"
          disabled={disabled}
          onClick={() => onApprove(vm.id)}
        >
          <CheckIcon />
          {busy ? "Processing…" : "Approve"}
        </button>
        <button
          type="button"
          className="ad-reject"
          disabled={disabled}
          onClick={() => onOpenReject(vm)}
        >
          <XIcon />
          {busy ? "Processing…" : "Reject"}
        </button>
      </>
    ) : (
      <button
        type="button"
        className="ad-reject ad-history-delete"
        title="Delete approval history"
        aria-label="Delete approval history"
        disabled={disabled}
        onClick={() => onDelete(vm.id)}
      >
        <TrashIcon />
      </button>
    )}
  </div>
);

const RequestTypeCell = ({ display }) => (
  <td>
    <ActionChip action={display.action} />
    <p className="ad-cell-date ad-cell-date--stack">{display.date}</p>
    {display.note && <p className="ad-note">{display.note}</p>}
  </td>
);

const RowCells = ({ entity, vm, onViewDetail, onApprove, onOpenReject, onDelete, busy, disabled }) => {
  const d = vm.display;

  if (entity === "researchers") {
    return (
      <>
        <td>
          <div className="ad-cellperson">
            <span className={`ad-avatar ad-avatar--${d.tone}`}>{d.initials}</span>
            <div>
              <p className="ad-cell-author">{d.name}</p>
              <p className="ad-cell-id">
                NIDN: {d.nidn} • Staff ID: {d.staffId}
              </p>
              <p className="ad-cell-sub">
                <PersonIcon />
                Submitted by {d.submittedBy}
              </p>
            </div>
          </div>
        </td>
        <td>
          <p className="ad-cell-faculty">{d.faculty}</p>
          <span className="ad-chip ad-chip--slate">{d.dept}</span>
        </td>
        <RequestTypeCell display={d} />
        <td>
          <div className="ad-chiprow">
            {d.ids.map((id) => (
              <span key={id.label} className={`ad-chip ad-chip--${id.tone}`}>
                {id.label}
              </span>
            ))}
          </div>
        </td>
        <td>
          <StatusCell status={vm.status} note={vm.decisionNote} />
        </td>
        <td>
          <ActionsCell vm={vm} onViewDetail={onViewDetail} onApprove={onApprove} onOpenReject={onOpenReject} onDelete={onDelete} busy={busy} disabled={disabled} />
        </td>
      </>
    );
  }

  if (entity === "publications") {
    return (
      <>
        <td>
          <p className="ad-cell-title">{d.title}</p>
          <p className="ad-cell-sub ad-cell-sub--wrap">
            <span>{d.venue}</span>
            {d.badge && (
              <>
                <span className="ad-cell-sub__dot">•</span>
                <span className={`ad-chip ad-chip--${d.badge.tone}`}>{d.badge.label}</span>
              </>
            )}
            {d.meta && (
              <>
                <span className="ad-cell-sub__dot">•</span>
                <span className="ad-mono">{d.meta}</span>
              </>
            )}
          </p>
        </td>
        <td>
          <p className="ad-cell-author">{d.author}</p>
          <p className="ad-cell-id ad-mono">ID: {d.authorId}</p>
          <span className="ad-chip ad-chip--slate ad-chip--mt">Operator: {d.operator}</span>
        </td>
        <RequestTypeCell display={d} />
        <td>
          <span className={`ad-src ad-src--${d.source.tone}`}>{d.source.label}</span>
        </td>
        <td>
          <StatusCell status={vm.status} note={vm.decisionNote} />
        </td>
        <td>
          <ActionsCell vm={vm} onViewDetail={onViewDetail} onApprove={onApprove} onOpenReject={onOpenReject} onDelete={onDelete} busy={busy} disabled={disabled} />
        </td>
      </>
    );
  }

  if (entity === "projects") {
    return (
      <>
        <td>
          <p className="ad-code">{d.code}</p>
          <p className="ad-cell-title">{d.title}</p>
          <p className="ad-cell-sub ad-cell-sub--wrap">Scheme: {d.scheme}</p>
        </td>
        <td>
          <p className="ad-cell-author">{d.pi}</p>
          <p className="ad-cell-id">ID: {d.piId}</p>
          <p className="ad-cell-sub">
            <PersonIcon />
            Op: {d.operator}
          </p>
        </td>
        <RequestTypeCell display={d} />
        <td>
          <span className="ad-chip ad-chip--slate ad-chip--block">{d.funder.label}</span>
          <p className="ad-cell-sub ad-cell-sub--wrap">{d.funder.sub}</p>
        </td>
        <td>
          <p className="ad-budget">{d.budget}</p>
          <p className="ad-cell-sub ad-cell-sub--wrap">{d.cycle}</p>
        </td>
        <td>
          <div className="ad-statusactions">
            <StatusCell status={vm.status} note={vm.decisionNote} />
            <ActionsCell vm={vm} onViewDetail={onViewDetail} onApprove={onApprove} onOpenReject={onOpenReject} onDelete={onDelete} busy={busy} disabled={disabled} />
          </div>
        </td>
      </>
    );
  }

  // ipr
  const stageTone = /granted|certified/i.test(d.stage.label) ? "green" : "blue";
  return (
    <>
      <td>
        <p className="ad-cell-title">{d.title}</p>
        <p className="ad-cell-sub ad-cell-sub--wrap">
          <span className="ad-chip ad-chip--slate ad-mono">{d.code}</span>
          <span className="ad-cell-sub__dot">•</span>
          <span className="ad-link">{d.type}</span>
        </p>
        {d.ref && <p className="ad-cell-sub">• {d.ref}</p>}
      </td>
      <td>
        <p className="ad-cell-author">{d.inventor}</p>
        <p className="ad-cell-id">NIDN: {d.nidn}</p>
        <p className="ad-cell-sub ad-link">Submitting: Op: {d.operator}</p>
      </td>
      <RequestTypeCell display={d} />
      <td>
        <span className={`ad-src ad-src--${stageTone}`}>{d.stage.label}</span>
        <p className="ad-cell-sub ad-cell-sub--wrap">{d.stage.sub}</p>
      </td>
      <td>
        <StatusCell status={vm.status} note={vm.decisionNote} />
      </td>
      <td>
        <ActionsCell vm={vm} onViewDetail={onViewDetail} onApprove={onApprove} onOpenReject={onOpenReject} onDelete={onDelete} busy={busy} disabled={disabled} />
      </td>
    </>
  );
};

/**
 * Admin-only approval dashboard rendered in place of the operator
 * management UI for a given entity.
 */
export default function ApprovalDashboard({ entity, title, tableTitle, searchPlaceholder }) {
  const { requests, resolved, approve, reject, deleteResolved, loading, error: dataError } = useAdminData();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [modalError, setModalError] = useState("");
  const [decisionError, setDecisionError] = useState("");

  const decide = async (requestId, decision, note = "", { fromModal = false } = {}) => {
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

  const openReviewModal = (vm, initialMode) => {
    setModalError("");
    setReviewModal({
      request: vm.raw,
      status: vm.status,
      initialMode,
    });
  };

  const removeHistory = async () => {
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

  const rows = useMemo(
    () => [
      ...requests
        .filter((request) => request.entity === entity)
        .map((request) => ({
          id: request.id,
          status: "pending",
          decisionNote: "",
          raw: request,
          display: request.display ?? deriveDisplay(entity, request),
        })),
      ...resolved
        .filter((request) => request.entity === entity)
        .map((request) => ({
          id: request.id,
          status: request.decision,
          decisionNote: request.decisionNote ?? "",
          raw: request,
          display: request.display ?? deriveDisplay(entity, request),
        })),
    ],
    [requests, resolved, entity]
  );

  const pendingCount = rows.filter((request) => request.status === "pending").length;
  const entityResolved = resolved.filter((request) => request.entity === entity);
  const approvedCount = entityResolved.filter((request) => request.decision === "approved").length;
  const rejectedCount = entityResolved.filter((request) => request.decision === "rejected").length;
  const stats = [
    { label: "Total Pending Request", value: pendingCount },
    { label: "Approved", value: approvedCount },
    { label: "Rejected", value: rejectedCount },
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (q && !JSON.stringify(row.display).toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, query, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = filtered.length === 0 ? 0 : (current - 1) * PAGE_SIZE + 1;
  const end = Math.min(current * PAGE_SIZE, filtered.length);
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const columns = COLUMNS[entity];

  return (
    <div className="ad-root">
      <div className="ad-shell">
        <AdminSidebar />

        <div className="ad-main">
          <AdminTopbar />

          <div className="ad-content">
            <div className="ad-head">
              <h1 className="ad-head__title">{title}</h1>
              <button type="button" className="ad-export">
                <DownloadIcon />
                Export Report (XLS)
              </button>
            </div>

            <div className="ad-stats">
              {stats.map((stat) => (
                <div className="ad-stat" key={stat.label}>
                  <p className="ad-stat__label">{stat.label}</p>
                  <p className="ad-stat__value">
                    {loading ? "—" : stat.value.toLocaleString("en-US")}
                  </p>
                </div>
              ))}
            </div>

            <div className="ad-tablecard">
              {(decisionError || dataError) && (
                <p className="ad-note" role="alert">
                  {decisionError
                    ? `Could not process this request: ${decisionError}`
                    : `Could not load approval requests: ${dataError}`}
                </p>
              )}
              <div className="ad-tablecard__head">
                <div className="ad-tablecard__headleft">
                  <h2 className="ad-tablecard__title">
                    {tableTitle}
                    <span className="ad-pill-pending">{loading ? "—" : pendingCount} Pending</span>
                  </h2>
                  <div className="ad-tablesearch">
                    <div className="ad-searchfield">
                      <SearchIcon />
                      <input
                        type="text"
                        placeholder={searchPlaceholder}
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
                      onClick={() => setFilterOpen((open) => !open)}
                    >
                      <FilterIcon />
                      Filter
                    </button>
                    {filterOpen && (
                      <div className="ad-filtermenu">
                        {FILTERS.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            className={`ad-filtermenu__item ${statusFilter === option.id ? "ad-filtermenu__item--active" : ""}`}
                            onClick={() => {
                              setStatusFilter(option.id);
                              setFilterOpen(false);
                              setPage(1);
                            }}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <ScrollableTableWrap>
                <table className="ad-table">
                  <thead>
                    <tr>
                      {columns.map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((vm) => (
                      <tr key={vm.id}>
                        <RowCells
                          entity={entity}
                          vm={vm}
                          onViewDetail={(row) => openReviewModal(row, "detail")}
                          onApprove={(id) => decide(id, "approved")}
                          onOpenReject={(row) => openReviewModal(row, "reject")}
                          onDelete={(id) => {
                            const target = pageRows.find((row) => row.id === id);
                            if (target) setHistoryTarget(target);
                          }}
                          busy={busyId === vm.id}
                          disabled={busyId !== null}
                        />
                      </tr>
                    ))}
                    {pageRows.length === 0 && (
                      <tr>
                        <td colSpan={columns.length}>
                          <p className="ad-empty">
                            {loading
                              ? "Loading approval requests…"
                              : dataError
                                ? "Approval requests could not be loaded."
                                : "No requests match the current filter."}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </ScrollableTableWrap>

              <div className="ad-tablefoot">
                <p className="ad-tablefoot__info">
                  Showing <strong>{start}</strong> to <strong>{end}</strong> of{" "}
                  <strong>{filtered.length}</strong> requests
                </p>
                <div className="ad-tablefoot__nav">
                  <button
                    type="button"
                    className="ad-pagebtn"
                    disabled={current === 1}
                    onClick={() => setPage(current - 1)}
                  >
                    <ChevronLeftIcon />
                    Previous
                  </button>
                  {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`ad-pagebtn ${n === current ? "ad-pagebtn--active" : "ad-pagebtn--plain"}`}
                      onClick={() => setPage(n)}
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="ad-pagebtn"
                    disabled={current === pageCount}
                    onClick={() => setPage(current + 1)}
                  >
                    Next
                    <ChevronRightIcon />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {reviewModal && (
        <RequestReviewModal
          request={reviewModal.request}
          status={reviewModal.status}
          initialMode={reviewModal.initialMode}
          busy={busyId === reviewModal.request.id}
          error={modalError}
          onApprove={(id) => decide(id, "approved", "", { fromModal: true })}
          onReject={(id, note) => decide(id, "rejected", note, { fromModal: true })}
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
          onConfirm={removeHistory}
          onCancel={() => {
            if (busyId === null) setHistoryTarget(null);
          }}
        />
      )}
    </div>
  );
}
