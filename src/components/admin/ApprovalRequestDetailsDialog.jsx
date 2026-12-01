import React, { useEffect } from "react";

const ENTITY_LABELS = {
  researchers: "Researcher",
  publications: "Publication",
  projects: "Project",
  ipr: "Intellectual Property",
};

const ACTION_LABELS = {
  add: "Create",
  edit: "Update",
  delete: "Delete",
};

export default function ApprovalRequestDetailsDialog({ request, status, onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const payload = request.payload ?? request.display;
  const submittedAt = request.display?.date ??
    (request.createdAt
      ? new Date(request.createdAt).toLocaleString("id-ID")
      : "—");

  return (
    <div className="ad-details-backdrop" onClick={onClose}>
      <section
        className="ad-details-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ad-details-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="ad-details-header">
          <div>
            <p className="ad-details-kicker">{ENTITY_LABELS[request.entity] ?? request.entity}</p>
            <h2 id="ad-details-title" className="ad-details-title">
              {request.label ?? request.payload?.title ?? request.payload?.name ?? "Request details"}
            </h2>
          </div>
          <button type="button" className="ad-details-close" onClick={onClose} aria-label="Close details">
            ×
          </button>
        </header>

        <dl className="ad-details-meta">
          <div><dt>Action</dt><dd>{ACTION_LABELS[request.action] ?? request.action}</dd></div>
          <div><dt>Status</dt><dd>{status}</dd></div>
          <div><dt>Submitted by</dt><dd>{request.by ?? "Operator"}</dd></div>
          <div><dt>Submitted</dt><dd>{submittedAt}</dd></div>
        </dl>

        {request.mock && (
          <p className="ad-details-note">
            This is a sample request. Approving or rejecting it updates the sample history only.
          </p>
        )}

        <div className="ad-details-content">
          <h3>Submitted data</h3>
          <pre>{JSON.stringify(payload, null, 2)}</pre>
        </div>
      </section>
    </div>
  );
}
