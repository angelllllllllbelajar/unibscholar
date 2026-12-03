import React, { useMemo, useState } from "react";
import AdminSidebar from "../components/admin/AdminSidebar";
import AdminTopbar from "../components/admin/AdminTopbar";
import ApprovalDashboard from "../components/admin/ApprovalDashboard";
import ConfirmDialog from "../components/admin/ConfirmDialog";
import OperatorDataTransfer from "../components/admin/OperatorDataTransfer";
import ResearcherFormModal from "../components/admin/ResearcherFormModal";
import ScrollableTableWrap from "../components/shared/ScrollableTableWrap";
import { useAdminAuth } from "../context/adminAuthContext";
import { useAdminData } from "../context/adminDataContext";
import "../styles/pages/admin-dashboard.css";
import "../styles/pages/admin-researcher.css";

const PAGE_SIZE = 50;

export default function AdminResearcherManagementPage() {
  const { isOperator, isAdmin } = useAdminAuth();
  const { records, submit, submitMany, loading, error: dataError } = useAdminData();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [formModal, setFormModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [feedback, setFeedback] = useState("");
  const rows = records.researchers;

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("id");
    if (!needle) return rows;
    return rows.filter((row) =>
      [row.name, row.nidn, row.sinta, row.faculty, row.department, row.email]
        .some((value) => String(value ?? "").toLocaleLowerCase("id").includes(needle))
    );
  }, [rows, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const firstResult = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(currentPage * PAGE_SIZE, filtered.length);

  const handleSave = async (form) => {
    const isEdit = formModal?.mode === "edit";
    try {
      await submit("researchers", isEdit ? "edit" : "add", {
        targetId: isEdit ? formModal.id : null,
        payload: form,
        label: form.name,
      });
      setFormModal(null);
      setFeedback("Usulan peneliti dikirim ke antrean persetujuan Admin.");
    } catch (requestError) {
      setFeedback(`Gagal mengirim usulan: ${requestError.message}`);
    }
  };

  const handleDelete = async () => {
    try {
      await submit("researchers", "delete", {
        targetId: confirm.row.id,
        label: confirm.row.name,
      });
      setFeedback("Usulan penghapusan peneliti dikirim ke antrean persetujuan Admin.");
      setConfirm(null);
    } catch (requestError) {
      setFeedback(`Gagal mengirim usulan: ${requestError.message}`);
    }
  };

  if (isAdmin) {
    return (
      <ApprovalDashboard
        entity="researchers"
        title="Researchers Dashboard"
        tableTitle="Researcher Approval Requests"
        searchPlaceholder="Search researcher name, NIDN, or faculty..."
      />
    );
  }

  return (
    <div className="ad-root">
      <div className="ad-shell">
        <AdminSidebar />
        <div className="ad-main">
          <AdminTopbar />
          <div className="ad-content">
            <div className="ad-head">
              <div>
                <h1 className="ad-head__title">Peneliti</h1>
                <p className="ad-head__sub">
                  Kelola profil peneliti. Perubahan baru tampil setelah disetujui Admin.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <OperatorDataTransfer
                  entity="researchers"
                  records={rows}
                  submitMany={submitMany}
                  disabled={loading}
                />
                {isOperator && (
                  <button
                    type="button"
                    className="ar-addnew"
                    onClick={() => setFormModal({ mode: "add" })}
                  >
                    + Tambah Peneliti
                  </button>
                )}
              </div>
            </div>

            <div className="ar-editbar">
              <div className="ad-searchfield">
                <input
                  type="search"
                  placeholder="Cari nama, NIDN, SINTA, fakultas, atau email"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                  }}
                  aria-label="Cari data peneliti"
                />
              </div>
              <span>{filtered.length.toLocaleString("id-ID")} data</span>
            </div>

            {(dataError || feedback) && (
              <p className="ar-rolenote" role={dataError ? "alert" : "status"}>
                {dataError || feedback}
              </p>
            )}

            <div className="ad-tablecard">
              <ScrollableTableWrap>
                <table className="min-w-[46rem] w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Nama</th>
                      <th className="px-4 py-3">NIDN / SINTA</th>
                      <th className="px-4 py-3">Fakultas / Program Studi</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((row) => (
                      <tr key={row.id} className="border-t border-slate-100">
                        <td className="px-4 py-3 font-semibold text-slate-800">{row.name}</td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>{row.nidn || "—"}</div>
                          <div className="text-xs">SINTA: {row.sinta || "—"}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>{row.faculty || "—"}</div>
                          <div className="text-xs">{row.department || "—"}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{row.email || "—"}</td>
                        <td className="px-4 py-3">
                          {isOperator ? (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="rounded-md border border-blue-200 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                                onClick={() => setFormModal({ mode: "edit", id: row.id })}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                                onClick={() => setConfirm({ row })}
                              >
                                Hapus
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Admin (review only)</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!loading && pageRows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                          {dataError ? "Data peneliti gagal dimuat." : "Data peneliti tidak ditemukan."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </ScrollableTableWrap>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
                <span>Menampilkan {firstResult}–{lastResult} dari {filtered.length.toLocaleString("id-ID")}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="rounded-md border px-3 py-1 disabled:opacity-40"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Sebelumnya
                  </button>
                  <span>{currentPage} / {pageCount}</span>
                  <button
                    type="button"
                    className="rounded-md border px-3 py-1 disabled:opacity-40"
                    disabled={currentPage === pageCount}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {formModal && (
        <ResearcherFormModal
          mode={formModal.mode}
          researcher={rows.find((row) => row.id === formModal.id) ?? null}
          onClose={() => setFormModal(null)}
          onSave={handleSave}
        />
      )}
      {confirm && (
        <ConfirmDialog
          tone="delete"
          title="Ajukan penghapusan peneliti?"
          message={`Profil ${confirm.row.name} akan dihapus dari data publik hanya setelah Admin menyetujui usulan ini.`}
          confirmLabel="Kirim usulan hapus"
          onConfirm={handleDelete}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
