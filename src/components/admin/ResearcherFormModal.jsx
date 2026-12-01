import React, { useEffect, useState } from "react";

const EMPTY_FORM = {
  name: "",
  nidn: "",
  rank: "",
  faculty: "",
  department: "",
  email: "",
  orcid: "",
  scopus: "",
  scholar: "",
  sinta: "",
  researchTopics: "",
};

function initialForm(researcher) {
  if (!researcher) return EMPTY_FORM;
  return {
    name: researcher.name ?? "",
    nidn: researcher.nidn ?? "",
    rank: researcher.rank ?? "",
    faculty: researcher.faculty ?? "",
    department: researcher.department ?? "",
    email: researcher.email ?? "",
    orcid: researcher.orcid ?? "",
    scopus: researcher.scopus ?? "",
    scholar: researcher.scholar ?? "",
    sinta: researcher.sinta ?? "",
    researchTopics: Array.isArray(researcher.researchTopics)
      ? researcher.researchTopics.join(", ")
      : researcher.researchTopics ?? "",
  };
}

const fields = [
  ["name", "Nama lengkap", true],
  ["nidn", "NIDN", false],
  ["rank", "Jabatan akademik", false],
  ["faculty", "Kode/nama fakultas", false],
  ["department", "Program studi/departemen", false],
  ["email", "Email", false],
  ["orcid", "ORCID", false],
  ["scopus", "Scopus ID", false],
  ["scholar", "Google Scholar ID", false],
  ["sinta", "SINTA ID", false],
];

export default function ResearcherFormModal({ mode, researcher, onClose, onSave }) {
  const [form, setForm] = useState(() => initialForm(researcher));

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const setField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave(form);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="researcher-form-title"
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="researcher-form-title" className="text-xl font-bold text-slate-900">
              {mode === "edit" ? "Edit peneliti" : "Tambah peneliti"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Perubahan akan dikirim ke admin untuk disetujui sebelum tampil di portal.
            </p>
          </div>
          <button type="button" className="rounded-lg px-3 py-1 text-slate-500 hover:bg-slate-100" onClick={onClose}>
            Tutup
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(([field, label, required]) => (
              <label key={field} className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                {label}
                <input
                  type={field === "email" ? "email" : "text"}
                  value={form[field]}
                  onChange={setField(field)}
                  required={required}
                  className="rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </label>
            ))}
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700 sm:col-span-2">
              Topik penelitian (pisahkan dengan koma)
              <textarea
                rows={3}
                value={form.researchTopics}
                onChange={setField("researchTopics")}
                className="rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </label>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
              Kirim untuk persetujuan
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
