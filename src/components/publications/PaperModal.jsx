import React, { useEffect } from "react";
import { SDG_FORM_OPTIONS, SDG_STYLES } from "../../data/adminPublicationsData";

const SDG_STYLE_FALLBACK = {
  bg: "#eff6ff",
  border: "#bfdbfe",
  text: "#1d4ed8",
  dot: "#3b82f6",
};

const CloseIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const BookIcon = () => (
  <svg className="w-4 h-4 text-navy flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
  </svg>
);

export default function PaperModal({
  pub,
  onClose,
  similarPublications = [],
  similarPublicationsLoading = false,
  similarPublicationsError = "",
  onSelectSimilarPublication,
}) {
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if (!pub) return null;

  const authorsList = Array.isArray(pub.authors) ? pub.authors : [pub.authors || "Tim Peneliti UNIB"];
  const topics = Array.isArray(pub.topics) && pub.topics.length > 0
    ? pub.topics
    : pub.topic
      ? [pub.topic]
      : [];
  const publicationSdgs = Array.from(
    new Map(
      (Array.isArray(pub.sdgs) ? pub.sdgs : [])
        .map((item) => {
          const number = typeof item === "object" && item !== null
            ? Number(item.number ?? item.sdg_number ?? item.id)
            : Number(item);
          const title = typeof item === "object" && item !== null ? String(item.title || "").trim() : "";
          const label = SDG_FORM_OPTIONS.find((option) => option.id === number)?.label
            || (title ? `SDG ${number}: ${title}` : `SDG ${number}`);
          return [number, { number, label }];
        })
        .filter(([number]) => Number.isInteger(number) && number >= 1 && number <= 17)
    ).values()
  ).sort((a, b) => a.number - b.number);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={pub.title}
        className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-y-auto relative"
        onClick={e => e.stopPropagation()}
      >
        {/* Top accent bar */}
        <div
          className="h-1.5"
          style={{ background: "linear-gradient(90deg, #12366b 0%, #12366b 72%, #fbbf24 100%)" }}
        />

        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 transition-colors z-10 cursor-pointer"
        >
          <CloseIcon />
        </button>

        <div className="p-4 sm:p-6 md:p-8">
          <div className="grid gap-6 md:gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="min-w-0">
              <div className="flex items-start justify-between gap-3 mb-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border border-blue-200 bg-blue-50 text-blue-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                  {pub.publicationType || "Publication"}
                </span>
                <span className="text-sm font-bold text-teal-600 bg-teal-50 px-2.5 py-0.5 rounded-full flex-shrink-0">
                  {pub.year || "Year not recorded"}
                </span>
              </div>

              <h2 className="text-navy font-bold text-xl sm:text-2xl leading-snug mb-4 pr-8 break-words">{pub.title}</h2>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500 mb-5">
                <span className="inline-flex items-center gap-2">
                  <BookIcon />
                  {pub.journal || "Jurnal Ilmiah"}
                </span>
                <span>DOI: <span className="font-mono text-blue-600">{pub.doi || "-"}</span></span>
                <span>Citations: <span className="font-medium text-gray-800">{pub.citations ?? 0}</span></span>
              </div>

              <section className="mb-6">
                <h3 className="text-navy font-bold text-sm mb-2">Authors</h3>
                <div className="flex flex-wrap gap-2">
                  {authorsList.map((authorName, index) => (
                    <span
                      key={`${authorName}-${index}`}
                      className="rounded-md border border-slate-100 bg-slate-50 px-3 py-1 text-sm font-semibold text-gray-800"
                    >
                      {authorName}
                    </span>
                  ))}
                </div>
              </section>

              <section className="mb-6">
                <h3 className="text-navy font-bold text-lg mb-2">Abstract</h3>
                <p className="text-gray-600 text-sm leading-relaxed">
                  {pub.abstract || "Abstrak belum tersedia di database."}
                </p>
              </section>

              <section className="mb-6">
                <h3 className="text-navy font-bold text-sm mb-2">Sustainable Development Goals</h3>
                {publicationSdgs.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {publicationSdgs.map((sdg) => {
                      const sdgStyle = SDG_STYLES[sdg.number] || SDG_STYLE_FALLBACK;
                      return (
                        <span
                          key={sdg.number}
                          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
                          style={{
                            background: sdgStyle.bg,
                            borderColor: sdgStyle.border,
                            color: sdgStyle.text,
                          }}
                        >
                          <span className="h-2 w-2 rounded-full" style={{ background: sdgStyle.dot }} />
                          {sdg.label}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">SDG belum terpetakan pada data sumber.</p>
                )}
              </section>

              <section>
                <h3 className="text-navy font-bold text-sm mb-2">Topics</h3>
                {topics.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {topics.map((topic) => (
                      <span
                        key={topic}
                        className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                        {topic}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">Topik belum tersedia pada data sumber.</p>
                )}
              </section>
            </div>

            <aside className="border-t border-gray-100 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <h3 className="text-navy font-bold text-lg mb-1">Similar Publications</h3>
              <p className="mb-4 text-xs leading-relaxed text-gray-500">
                Berdasarkan kesamaan topik dan kemiripan judul publikasi.
              </p>
              {similarPublicationsLoading && (
                <p className="text-sm text-gray-500">Memuat publikasi serupa...</p>
              )}
              {similarPublicationsError && (
                <p role="alert" className="text-sm text-red-600">{similarPublicationsError}</p>
              )}
              {!similarPublicationsLoading && !similarPublicationsError && similarPublications.length === 0 && (
                <p className="text-sm text-gray-500">
                  Belum ada publikasi serupa dengan metadata yang cukup.
                </p>
              )}
              <div className="flex flex-col gap-3">
                {similarPublications.map((similarPublication) => (
                  <button
                    key={similarPublication.id}
                    type="button"
                    onClick={() => onSelectSimilarPublication?.(similarPublication)}
                    aria-label={`Buka publikasi serupa: ${similarPublication.title}`}
                    className="w-full rounded-xl border border-gray-200 p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50"
                  >
                    <span className="mb-1 flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold leading-snug text-navy">
                        {similarPublication.title}
                      </span>
                      <span className="flex-shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                        {similarPublication.similarity_percent}%
                      </span>
                    </span>
                    <span className="block text-xs text-gray-500">
                      {similarPublication.publicationType || "Publication"} · {similarPublication.year || "Year not recorded"}
                    </span>
                    {similarPublication.topics.length > 0 && (
                      <span className="mt-1 block text-xs text-gray-500">
                        {similarPublication.topics.slice(0, 2).join(" · ")}
                      </span>
                    )}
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