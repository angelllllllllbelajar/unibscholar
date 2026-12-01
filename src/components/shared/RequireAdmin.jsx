import React from "react";
import { Navigate } from "react-router-dom";
import { useAdminAuth } from "../../context/adminAuthContext";

/** Blocks non-admin visitors from admin-only routes. */
export default function RequireAdmin({ children }) {
  const { isAdmin, isOperator, loading } = useAdminAuth();
  if (loading) return <p role="status">Checking administrative session…</p>;
  if (!isAdmin) {
    return <Navigate to={isOperator ? "/operator" : "/admin/login"} replace />;
  }
  return children;
}
