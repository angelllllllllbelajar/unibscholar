import React from "react";
import { useNavigate } from "react-router-dom";
import AdminSidebar from "../components/admin/AdminSidebar";
import AdminTopbar from "../components/admin/AdminTopbar";
import ResearcherCreateForm from "../components/admin/ResearcherCreateForm";
import { useAdminAuth } from "../context/adminAuthContext";
import { useAdminData } from "../context/adminDataContext";
import "../styles/pages/admin-dashboard.css";
import "../styles/pages/admin-researcher.css";

const ArrowLeftIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16l-4-4m0 0l4-4m-4 4h18" />
  </svg>
);

const CheckCircleIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const SaveIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
  </svg>
);

export default function AdminResearcherCreatePage() {
  const navigate = useNavigate();
  const { isOperator } = useAdminAuth();
  const { submit } = useAdminData();
  const [error, setError] = React.useState("");
  const goBack = () => navigate(isOperator ? "/operator/researchers" : "/admin/researchers");

  const handleCreate = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload = Object.fromEntries(formData.entries());
    const label = String(payload.name || "").trim();
    try {
      await submit("researchers", "add", { payload, label });
      goBack();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <div className="ad-root">
      <div className="ad-shell">
        <AdminSidebar />

        <div className="ad-main">
          <AdminTopbar />

          {/* Content */}
          <div className="ad-content">
            <div className="ad-head">
              <div>
                <h1 className="ad-head__title">Add New Researcher</h1>
                <p className="ad-head__sub">
                  Create a new faculty member profile with affiliations and external scholarly IDs.
                </p>
              </div>
              <button type="button" className="ar-back" onClick={goBack}>
                <ArrowLeftIcon />
                Back to Management
              </button>
            </div>

            <form id="researcher-create-form" onSubmit={handleCreate}>
              <ResearcherCreateForm />
            </form>
            {error && <p className="ar-rolenote" role="alert">{error}</p>}

            {/* Save bar */}
            <div className="ar-savebar">
              <p className="ar-savebar__note">
                <span className="ar-savebar__check"><CheckCircleIcon /></span>
                New researcher will be created in a pending-verification state.
              </p>
              <div className="ar-savebar__actions">
                <button type="button" className="ar-cancel" onClick={goBack}>Cancel</button>
                <button type="submit" form="researcher-create-form" className="ar-saveall">
                  <SaveIcon />
                  Create Researcher
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
