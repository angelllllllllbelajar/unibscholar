import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AdminDataContext } from "./adminDataContext";
import { adminApi } from "../utils/adminApi";
import { useAdminAuth } from "./adminAuthContext";

const ENTITIES = ["researchers", "publications", "projects", "ipr"];
const EMPTY_RECORDS = {
  researchers: [],
  publications: [],
  projects: [],
  ipr: [],
};

export default function AdminDataProvider({ children }) {
  const { role, token } = useAdminAuth();
  const [records, setRecords] = useState(EMPTY_RECORDS);
  const [requests, setRequests] = useState([]);
  const [resolved, setResolved] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refreshRecords = useCallback(async () => {
    if (role !== "operator" || !token) return;
    const loadedRecords = await Promise.all(
      ENTITIES.map(async (entity) => {
        const result = await adminApi(`/admin/records/${entity}`, {}, token);
        if (!Array.isArray(result.data)) {
          throw new Error(`The ${entity} response is not a record list.`);
        }
        return [entity, result.data];
      })
    );
    setRecords(Object.fromEntries(loadedRecords));
  }, [role, token]);

  const refreshRequests = useCallback(async () => {
    if (role !== "admin" || !token) return;
    const result = await adminApi("/admin/requests", {}, token);
    if (!Array.isArray(result.requests) || !Array.isArray(result.resolved)) {
      throw new Error("The approval queue response has an invalid shape.");
    }
    setRequests(result.requests);
    setResolved(result.resolved);
  }, [role, token]);

  useEffect(() => {
    let active = true;
    if (!token || !role) {
      setRecords(EMPTY_RECORDS);
      setRequests([]);
      setResolved([]);
      setLoading(false);
      setError("");
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError("");
    const load = role === "operator" ? refreshRecords : refreshRequests;
    load()
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const interval = role === "admin"
      ? window.setInterval(() => {
          refreshRequests().catch((requestError) => {
            if (active) setError(requestError.message);
          });
        }, 15000)
      : null;

    return () => {
      active = false;
      if (interval !== null) window.clearInterval(interval);
    };
  }, [role, token, refreshRecords, refreshRequests]);

  const submit = useCallback(async (entity, action, { targetId = null, payload = null, label = "" } = {}) => {
    if (role !== "operator" || !token) throw new Error("An operator session is required.");
    setError("");
    const result = await adminApi("/operator/requests", {
      method: "POST",
      body: JSON.stringify({ entity, action, targetId, payload, label }),
    }, token);
    return result.id;
  }, [role, token]);

  const submitMany = useCallback(async (entity, submissions) => {
    if (role !== "operator" || !token) throw new Error("An operator session is required.");
    if (!Array.isArray(submissions) || submissions.length === 0) return 0;
    setError("");
    let submitted = 0;
    for (let offset = 0; offset < submissions.length; offset += 25) {
      const batch = submissions.slice(offset, offset + 25);
      try {
        await adminApi("/operator/requests/bulk", {
          method: "POST",
          body: JSON.stringify({ entity, requests: batch }),
        }, token);
      } catch (requestError) {
        throw new Error(
          `Import stopped after ${submitted} of ${submissions.length} requests were submitted: ${requestError.message}`
        );
      }
      submitted += batch.length;
    }
    return submitted;
  }, [role, token]);

  const decide = useCallback(async (requestId, decision, note = "") => {
    if (role !== "admin" || !token) throw new Error("An administrator session is required.");
    setError("");
    const trimmedNote = typeof note === "string" ? note.trim() : "";
    await adminApi(`/admin/requests/${encodeURIComponent(requestId)}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      }),
    }, token);
    await refreshRequests();
  }, [role, token, refreshRequests]);

  const approve = useCallback((requestId, note = "") => decide(requestId, "approved", note), [decide]);
  const reject = useCallback((requestId, note = "") => decide(requestId, "rejected", note), [decide]);

  const deleteResolved = useCallback(async (requestId) => {
    if (role !== "admin" || !token) throw new Error("An administrator session is required.");
    setError("");
    await adminApi(`/admin/requests/${encodeURIComponent(requestId)}`, {
      method: "DELETE",
    }, token);
    await refreshRequests();
  }, [role, token, refreshRequests]);

  const pendingFor = useCallback(
    (entity) => requests.filter((request) => request.entity === entity),
    [requests]
  );

  const value = useMemo(
    () => ({
      records,
      requests,
      resolved,
      loading,
      error,
      pendingFor,
      submit,
      submitMany,
      approve,
      reject,
      deleteResolved,
      refreshRecords,
      refreshRequests,
    }),
    [
      records,
      requests,
      resolved,
      loading,
      error,
      pendingFor,
      submit,
      submitMany,
      approve,
      reject,
      deleteResolved,
      refreshRecords,
      refreshRequests,
    ]
  );

  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>;
}
