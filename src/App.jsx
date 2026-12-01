import React from "react";
import { Routes, Route, Outlet, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import RequireAdmin from "./components/shared/RequireAdmin";
import RequireOperator from "./components/shared/RequireOperator";
import AdminAuthProvider from "./context/AdminAuthProvider";
import AdminDataProvider from "./context/AdminDataProvider";
import HomePage from "./pages/HomePage";
import ResearchersPage from "./pages/ResearchersPage";
import ResearcherProfilePage from "./pages/ResearcherProfilePage";
import PublicationsPage from "./pages/PublicationsPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminResearcherManagementPage from "./pages/AdminResearcherManagementPage";
import AdminResearcherCreatePage from "./pages/AdminResearcherCreatePage";
import AdminChangePasswordPage from "./pages/AdminChangePasswordPage";
import AdminSignOutPage from "./pages/AdminSignOutPage";
import AdminPublicationsManagementPage from "./pages/AdminPublicationsManagementPage";
import AdminProjectsManagementPage from "./pages/AdminProjectsManagementPage";
import AdminIprManagementPage from "./pages/AdminIprManagementPage";
import ProjectsPage from "./pages/ProjectsPage";
import IntellectualPropertyPage from "./pages/IntellectualPropertyPage";

/** Public chrome (navbar + footer) shared by all visitor-facing pages. */
function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AdminAuthProvider>
      <AdminDataProvider>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/researchers" element={<ResearchersPage />} />
            <Route path="/researchers/:id" element={<ResearcherProfilePage />} />
            <Route path="/publications" element={<PublicationsPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/intellectual-property" element={<IntellectualPropertyPage />} />
          </Route>

          {/* Role-specific administrative areas. */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminDashboardPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/researchers"
            element={
              <RequireAdmin>
                <AdminResearcherManagementPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/researchers/new"
            element={
              <RequireAdmin>
                <AdminResearcherCreatePage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/change-password"
            element={
              <RequireAdmin>
                <AdminChangePasswordPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/sign-out"
            element={
              <RequireAdmin>
                <AdminSignOutPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/publications"
            element={
              <RequireAdmin>
                <AdminPublicationsManagementPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/projects"
            element={
              <RequireAdmin>
                <AdminProjectsManagementPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/ipr"
            element={
              <RequireAdmin>
                <AdminIprManagementPage />
              </RequireAdmin>
            }
          />

          <Route
            path="/operator"
            element={
              <RequireOperator>
                <Navigate to="/operator/researchers" replace />
              </RequireOperator>
            }
          />
          <Route
            path="/operator/researchers"
            element={
              <RequireOperator>
                <AdminResearcherManagementPage />
              </RequireOperator>
            }
          />
          <Route
            path="/operator/researchers/new"
            element={
              <RequireOperator>
                <AdminResearcherCreatePage />
              </RequireOperator>
            }
          />
          <Route
            path="/operator/change-password"
            element={
              <RequireOperator>
                <AdminChangePasswordPage />
              </RequireOperator>
            }
          />
          <Route
            path="/operator/sign-out"
            element={
              <RequireOperator>
                <AdminSignOutPage />
              </RequireOperator>
            }
          />
          <Route
            path="/operator/publications"
            element={
              <RequireOperator>
                <AdminPublicationsManagementPage />
              </RequireOperator>
            }
          />
          <Route
            path="/operator/projects"
            element={
              <RequireOperator>
                <AdminProjectsManagementPage />
              </RequireOperator>
            }
          />
          <Route
            path="/operator/ipr"
            element={
              <RequireOperator>
                <AdminIprManagementPage />
              </RequireOperator>
            }
          />
        </Routes>
      </AdminDataProvider>
    </AdminAuthProvider>
  );
}
