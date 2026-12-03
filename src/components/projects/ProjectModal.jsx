import React, { useEffect } from "react";
import { lockScroll, unlockScroll } from "../../utils/scrollLock";
import { SDG_FORM_OPTIONS, SDG_STYLES } from "../../data/adminPublicationsData";

const SDG_STYLE_FALLBACK = {
  bg: "#eff6ff",
  border: "#bfdbfe",
  text: "#1d4ed8",
  dot: "#3b82f6",
};
const GENERIC_LOCATION_KEYWORDS = new Set([
  "bengkulu",
  "desa",
  "kabupaten",
  "kota",
  "provinsi",
]);

const BADGE_STYLES = {
  research: { dot: "#16a34a", bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d" },
  community_service: { dot: "#0ea5e9", bg: "#f0f9ff", border: "#bae6fd", text: "#0369a1" },
};
const RUPIAH_FORMATTER = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function formatFundingAmount(value) {
  if (value == null || String(value).trim() === "") return value;
  const amount = Number(value);
  return Number.isFinite(amount) ? RUPIAH_FORMATTER.format(amount) : value;
}

function getExternalUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

const CloseIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const StarIcon = () => (
  <svg className="w-4 h-4 text-yellow-400 fill-current flex-shrink-0" viewBox="0 0 20 20">
    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034a1 1 0 01-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
  </svg>
);

export default function ProjectModal({
  project,
  onClose,
  similarProjects = [],
  similarProjectsLoading = false,
  similarProjectsError = "",
  onSelectSimilarProject,
}) {
  useEffect(() => {
    const onKey = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    lockScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [onClose]);

  if (!project) return null;

  const style = BADGE_STYLES[project.sourceType] || BADGE_STYLES.research;
  const externalUrl = getExternalUrl(project.detailUrl);
  const projectSdgs = Array.isArray(project.sdgs) ? project.sdgs : [];
  const projectKeywords = Array.isArray(project.keywords) ? project.keywords : [];
  const projectTopics = Array.isArray(project.topics) ? project.topics : [];
  const informativeKeywords = projectKeywords.filter(
    (keyword) => !GENERIC_LOCATION_KEYWORDS.has(keyword.toLocaleLowerCase("id"))
  );
  const keywordTags = informativeKeywords.length > 0
    ? informativeKeywords
    : projectTopics.length > 0
      ? projectTopics
      : projectKeywords;
  const details = [
    ["Funding source", project.fundingSource],
    ["Funding amount", formatFundingAmount(project.fundingAmount)],
    ["Location", project.location],
  ].filter(([, value]) => value != null && String(value).trim() !== "");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={project.title}
        className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-y-auto relative"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex h-1.5">
          <div className="flex-1" style={{ background: "var(--color-navy)" }} />
          <div className="w-10 bg-yellow-400" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 transition-colors z-10"
        >
          <CloseIcon />
        </button>

        <div className="p-4 sm:p-6 md:p-8">
          <div className="grid gap-6 md:gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="min-w-0">
              <div className="flex items-start justify-between gap-3 mb-3">
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border"
                  style={{ background: style.bg, borderColor: style.border, color: style.text }}
                >
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: style.dot }} />
                  {project.sourceLabel}
                </span>
                <span className="text-sm font-bold text-teal-600 bg-teal-50 px-2.5 py-0.5 rounded-full flex-shrink-0">
                  {project.year}
                </span>
              </div>

              <h2 className="text-navy font-bold text-xl sm:text-2xl leading-snug mb-3 pr-8 break-words">{project.title}</h2>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-gray-500 mb-5">
                <span className="bg-gray-100 text-gray-600 font-mono px-2 py-0.5 rounded">{project.code}</span>
                {project.program && <span>{project.program}</span>}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm mb-5">
                <span className="font-bold text-navy mr-1">Team Members</span>
                <StarIcon />
                <span className="font-bold text-navy">{project.leadPI}</span>
                <span className="text-orange-500 font-semibold text-xs">(Lead)</span>
                {(project.contributors || []).map((contributor, index) => (
                  <span key={`${contributor}-${index}`} className="text-gray-500">• {contributor}</span>
                ))}
              </div>

              {details.length > 0 && (
                <dl className="grid gap-3 mb-5 text-sm sm:grid-cols-2">
                  {details.map(([label, value]) => (
                    <div key={label}>
                      <dt className="font-semibold text-navy">{label}</dt>
                      <dd className="text-gray-600">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <h3 className="text-navy font-bold text-lg mb-2">Summary</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                {project.abstract || "Ringkasan tidak tersedia pada data sumber."}
              </p>

              <section className="mt-6">
                <h3 className="text-navy font-bold text-lg mb-2">Sustainable Development Goals</h3>
                {projectSdgs.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {projectSdgs.map((sdg) => {
                      const goal = SDG_FORM_OPTIONS.find((option) => option.id === sdg);
                      const sdgStyle = SDG_STYLES[sdg] || SDG_STYLE_FALLBACK;
                      return (
                        <span
                          key={sdg}
                          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
                          style={{
                            background: sdgStyle.bg,
                            borderColor: sdgStyle.border,
                            color: sdgStyle.text,
                          }}
                        >
                          <span className="h-2 w-2 rounded-full" style={{ background: sdgStyle.dot }} />
                          {goal?.label || `SDG ${sdg}`}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">SDG belum terpetakan pada data sumber.</p>
                )}
              </section>

              <section className="mt-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 className="text-navy font-bold text-sm">Keywords</h3>
                  {keywordTags.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {keywordTags.map((keyword) => (
                      <span
                        key={keyword}
                        className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-blue-700"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                        {keyword}
                      </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">Keywords belum tersedia pada data sumber.</p>
                  )}
                </div>
              </section>

              {externalUrl && (
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block mt-4 text-sm font-semibold text-blue-600 hover:underline"
                >
                  View source record
                </a>
              )}
            </div>

            <aside className="border-t border-gray-100 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <h3 className="text-navy font-bold text-lg mb-1">Similar Projects</h3>
              <p className="mb-4 text-xs leading-relaxed text-gray-500">
                Mengutamakan relasi anggota tim, proyek kolaborasi sebelumnya, dan kesamaan topik.
              </p>
              {similarProjectsLoading && (
                <p className="text-sm text-gray-500">Memuat proyek serupa...</p>
              )}
              {similarProjectsError && (
                <p role="alert" className="text-sm text-red-600">{similarProjectsError}</p>
              )}
              {!similarProjectsLoading && !similarProjectsError && similarProjects.length === 0 && (
                <p className="text-sm text-gray-500">
                  Belum ada proyek serupa dengan metadata yang cukup.
                </p>
              )}
              <div className="flex flex-col gap-3">
                {similarProjects.map((similarProject) => (
                  <button
                    key={similarProject.id}
                    type="button"
                    onClick={() => onSelectSimilarProject?.(similarProject)}
                    aria-label={`Buka proyek serupa: ${similarProject.title}`}
                    className="w-full rounded-xl border border-gray-200 p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50"
                  >
                    <span className="mb-1 flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold leading-snug text-navy">
                        {similarProject.title}
                      </span>
                      <span className="flex-shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                        {similarProject.similarityPercent}%
                      </span>
                    </span>
                    <span className="text-xs text-gray-500">
                      {similarProject.sourceLabel} · {similarProject.year || "Tahun tidak tercatat"}
                    </span>
                  </button>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
