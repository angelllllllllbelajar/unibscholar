import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AdminAuthContext } from "./adminAuthContext";
import { ADMIN_TOKEN_KEY, adminApi } from "../utils/adminApi";

export default function AdminAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    adminApi("/auth/me", {}, token)
      .then(({ user }) => {
        if (active) setSession({ token, user });
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 401) localStorage.removeItem(ADMIN_TOKEN_KEY);
        setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username, password, role) => {
    setError("");
    try {
      const result = await adminApi("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password, role }),
      }, null);
      localStorage.setItem(ADMIN_TOKEN_KEY, result.token);
      setSession({ token: result.token, user: result.user });
      return result.user;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    }
  }, []);

  const logout = useCallback(async () => {
    const token = session?.token;
    try {
      if (token) await adminApi("/auth/logout", { method: "POST" }, token);
    } finally {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      setSession(null);
    }
  }, [session?.token]);

  const role = session?.user?.role ?? null;
  const user = session?.user
    ? {
        ...session.user,
        role: role === "admin" ? "Admin" : "Operator",
        title: role === "admin" ? "Administrator" : "Research Data Operator",
        photo: "/researcher-placeholder.png",
      }
    : null;

  const value = useMemo(
    () => ({
      role,
      user,
      token: session?.token ?? null,
      loading,
      error,
      isAuthed: !!role,
      isOperator: role === "operator",
      isAdmin: role === "admin",
      login,
      logout,
    }),
    [role, user, session?.token, loading, error, login, logout]
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}
