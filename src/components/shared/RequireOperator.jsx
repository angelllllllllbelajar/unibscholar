import React from "react";
import { Navigate } from "react-router-dom";
import { useAdminAuth } from "../../context/adminAuthContext";

export default function RequireOperator({ children }) {
  const { isAdmin, isOperator, loading } = useAdminAuth();
  if (loading) return <p role="status">Checking administrative session…</p>;
  if (!isOperator) {
    return <Navigate to={isAdmin ? "/admin" : "/admin/login"} replace />;
  }
  return children;
}
