import React, { useEffect, useState } from "react";
import Footer from "../components/Footer";
import AdminSidebar from "../components/admin/AdminSidebar";
import PendingTable from "../components/admin/PendingTable";
import { adminUser } from "../data/adminData";
import "../styles/pages/admin-dashboard.css";

const API_URL = "http://localhost:3000";
const countFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const currencyFormat = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const usdFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function downloadCsvReport(summary) {
  const rows = [
    ["Metric", "Value"],
    ["Total Researchers", summary.totalResearchers],
    [`Publications (${summary.publicationYear})`, summary.publications],
    ["Active Research Grants", summary.activeGrants],
    ["Allocated Funds (IDR)", summary.budgetDataAvailable ? summary.allocatedFundsIdr : "Not recorded"],
    ["Allocated Funds (USD)", summary.budgetDataAvailable ? summary.allocatedFundsUsd : "Not recorded"],
    ["Report Generated", new Date().toLocaleString("id-ID")],
  ];
  const csv = `\uFEFF${rows
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  const now = new Date();
  const dateStamp = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  link.download = `unibscholar-admin-report-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const UploadIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
  </svg>
);

const ChevronDown = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
  </svg>
);

const ResearchersIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6-4a3 3 0 11-3-3" />
  </svg>
);

const BookIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
  </svg>
);

const RocketIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
  </svg>
);

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadSummary() {
      try {
        const response = await fetch(`${API_URL}/home/summary`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Dashboard summary request failed (${response.status}).`);
        }

        const payload = await response.json();
        const values = payload?.data?.dashboard;
        const numericFields = [
          values?.total_researchers,
          values?.publications_in_year,
          values?.active_grant_count,
          values?.publication_year,
        ];
        if (
          numericFields.some((value) => !Number.isFinite(Number(value)) || Number(value) < 0) ||
          !Number.isInteger(Number(values?.publication_year)) ||
          typeof values?.budget_data_available !== "boolean" ||
          (values.budget_data_available &&
            [values.allocated_funds_idr, values.allocated_funds_usd]
              .some((value) => !Number.isFinite(Number(value)) || Number(value) < 0))
        ) {
          throw new Error("Dashboard summary response has an invalid shape.");
        }

        setSummary({
          totalResearchers: Number(values.total_researchers),
          publicationYear: Number(values.publication_year),
          publications: Number(values.publications_in_year),
          activeGrants: Number(values.active_grant_count),
          allocatedFundsIdr: values.budget_data_available ? Number(values.allocated_funds_idr) : null,
          allocatedFundsUsd: values.budget_data_available ? Number(values.allocated_funds_usd) : null,
          budgetDataAvailable: values.budget_data_available,
        });
      } catch (requestError) {
        if (requestError.name === "AbortError") return;
        console.error("Failed to load admin dashboard summary:", requestError);
        setError("Dashboard statistics are temporarily unavailable. Please try again later.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadSummary();
    return () => controller.abort();
  }, []);

  return (
    <div className="ad-root">
      <div className="ad-shell">
        <AdminSidebar />

        <div className="ad-main">
          {/* Top bar */}
          <div className="ad-topbar">
            <div className="ad-topbar__user">
              <img src={adminUser.photo} alt={adminUser.name} />
              <div className="ad-topbar__meta">
                <p className="ad-topbar__name">{adminUser.name}</p>
                <p className="ad-topbar__role">{adminUser.role}</p>
              </div>
              <span className="ad-topbar__chev">
                <ChevronDown />
              </span>
            </div>
          </div>

          {/* Content */}
          <div className="ad-content">
            <div className="ad-head">
              <div>
                <h1 className="ad-head__title">Admin Dashboard</h1>
                <p className="ad-head__sub">
                  Overview of institutional research outputs, verification queues, and system activity.
                </p>
              </div>
              <button
                type="button"
                className="ad-export"
                onClick={() => summary && downloadCsvReport(summary)}
                disabled={!summary}
              >
                <UploadIcon />
                Export Report (CSV)
              </button>
            </div>

            <div className="ad-stats">
              <div className="ad-stat">
                <p className="ad-stat__label">Total Researchers</p>
                <span className="ad-stat__icon ad-stat__icon--blue">
                  <ResearchersIcon />
                </span>
                <p className="ad-stat__value">
                  {loading ? "—" : summary ? countFormat.format(summary.totalResearchers) : "—"}
                </p>
              </div>

              <div className="ad-stat">
                <p className="ad-stat__label">
                  Publications ({summary?.publicationYear ?? new Date().getFullYear()})
                </p>
                <span className="ad-stat__icon ad-stat__icon--green">
                  <BookIcon />
                </span>
                <p className="ad-stat__value">
                  {loading ? "—" : summary ? countFormat.format(summary.publications) : "—"}
                </p>
              </div>

              <div className="ad-stat">
                <p className="ad-stat__label">Active Research Grants</p>
                <span className="ad-stat__icon ad-stat__icon--amber">
                  <RocketIcon />
                </span>
                <p className="ad-stat__value">
                  {loading ? "—" : summary ? countFormat.format(summary.activeGrants) : "—"}
                </p>
                <div className="ad-stat__foot">
                  <span className="ad-stat__footlabel">Allocated Funds</span>
                  <span className="ad-stat__footvalue">
                    {loading || !summary
                      ? "—"
                      : summary.budgetDataAvailable
                        ? `${currencyFormat.format(summary.allocatedFundsIdr)} · ${usdFormat.format(summary.allocatedFundsUsd)}`
                        : "Not recorded"}
                  </span>
                </div>
              </div>
            </div>

            <p className="ad-dashboard-status" role="status" aria-live="polite">
              {error || (summary && !summary.budgetDataAvailable
                ? "Budget totals are unavailable because this database does not have the budget_idr and budget_usd columns."
                : "Active grants count ongoing project records; allocated funds use project budgets only. Intellectual Property records are excluded because they have no funding amount.")}
            </p>

            <PendingTable />
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
