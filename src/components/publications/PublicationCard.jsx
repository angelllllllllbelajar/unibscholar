import React from "react";

const EyeIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const CalendarIcon = () => (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

function getDynamicCitedBy(pubId) {
  const seed = Number(pubId) || 1;
  return [
    { title: `Advanced Analytics in Sustainable Systems and Frameworks #${seed}`, year: 2025, authors: "Eleanor Vance, Marcus Chen" },
    { title: `Empirical Validation of Decentralized Methodologies`, year: 2024, authors: "Dr. Sarah Al-Mansoor, dkk." },
    { title: `Performance Optimization in Regional Case Studies`, year: 2024, authors: "David K. Lindqvist, Elena Rostova" },
  ];
}

// ── Grid Card ────────────────────────────────────────────────────────────────
function GridCard({ pub, onOpen }) {
  const handleViewClick = (e) => {
    e.stopPropagation();
    if (onOpen) onOpen(pub);
  };

  const pubTitle = pub.title || "Judul Publikasi Tidak Tersedia";
  const pubYear = pub.year || "-";
  const pubJournal = pub.journal || "-";
  const pubDoi = pub.doi || "-";
  const pubAbstract = pub.abstract || "";

  const rawAuthors = pub.authors || "Penulis Tidak Diketahui";
  const authorsText = Array.isArray(rawAuthors)
    ? rawAuthors.join(", ")
    : rawAuthors;
  const publicationType = String(pub.publicationType || pub.source || "Publication")
    .replace(/_/g, " ");

  return (
    <article
      onClick={() => onOpen && onOpen(pub)}
      className="cursor-pointer rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[11px] font-bold capitalize text-blue-800">
          {publicationType}
        </span>
        <span className="text-sm font-bold text-teal-600">{pubYear}</span>
      </div>

      <h2 className="mb-3 text-[15px] font-bold leading-snug text-navy">{pubTitle}</h2>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Author(s)</dt>
          <dd className="mt-1 whitespace-pre-line text-gray-700">{authorsText}</dd>
        </div>

        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Journal / Publisher</dt>
          <dd className="mt-1 text-gray-700">{pubJournal}</dd>
        </div>
        {pubDoi !== "-" && (
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">DOI</dt>
            <dd className="mt-1 break-all font-mono text-gray-700">{pubDoi}</dd>
          </div>
        )}
        {pubAbstract && (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Abstract</dt>
            <dd className="mt-1 line-clamp-3 leading-relaxed text-gray-700">{pubAbstract}</dd>
          </div>
        )}
      </dl>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
        <button
          onClick={handleViewClick}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
        >
          <EyeIcon />
          View paper
        </button>
        <span className="text-sm text-gray-500">{pub.citations ?? 0} citations</span>
      </div>
    </article>
  );
}

// ── List Card ────────────────────────────────────────────────────────────────
function ListCard({ pub, onOpen }) {
  const refs = getDynamicCitedBy(pub.id);
  const handleViewClick = (e) => {
    e.stopPropagation();
    if (onOpen) onOpen(pub);
  };

  const pubTitle = pub.title || "Judul Publikasi Tidak Tersedia";
  const pubYear = pub.year || "-";
  const pubDoi = pub.doi || "-";
  const pubAbstract = pub.abstract || "";
  
  const rawAuthors = pub.authors || "Penulis Tidak Diketahui";
  const authorsText = Array.isArray(rawAuthors) 
    ? rawAuthors.join(", ") 
    : rawAuthors;

  return (
    <div
      onClick={() => onOpen && onOpen(pub)}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden cursor-pointer"
    >
      <div className="p-5 grid grid-cols-1 md:grid-cols-[1fr_280px] gap-6">
        <div className="flex flex-col">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <div className="flex items-center gap-1 text-gray-500 text-xs">
              <CalendarIcon />
              <span className="font-medium">{pubYear}</span>
            </div>
            <span className="text-gray-400 text-xs ml-auto font-mono">DOI: {pubDoi}</span>
          </div>

          <h3 className="text-slate-800 font-extrabold text-base sm:text-lg leading-snug mb-1.5 hover:text-blue-600 transition-colors">
            {pubTitle}
          </h3>

          <p className="text-blue-600 text-sm font-medium mb-3">
            {authorsText}
          </p>

          <p className="text-gray-500 text-sm leading-relaxed line-clamp-4 flex-1 mb-5">
            {pubAbstract}
          </p>

          <div className="flex items-center gap-3 mt-auto">
            <button
              onClick={handleViewClick}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-5 py-2.5 rounded-lg transition-colors"
            >
              <EyeIcon />
              View Paper
            </button>
            <div className="flex items-center gap-1.5 text-gray-500 text-xs font-medium">
              {pub.citations ?? 0} Citations
            </div>
          </div>
        </div>

        <div className="border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-6">
          <h4 className="text-slate-800 font-bold text-sm mb-3">Cited By</h4>
          <div className="space-y-3">
            {refs.map((ref, i) => (
              <div key={i} className="group cursor-pointer">
                <p className="text-gray-700 text-xs font-medium leading-snug group-hover:text-blue-600 transition-colors line-clamp-2">
                  {ref.title}
                </p>
                <p className="text-gray-400 text-[11px] mt-0.5">
                  [{ref.year}] • {ref.authors}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PublicationCard({ pub, viewMode = "grid", onOpen }) {
  if (!pub) return null;
  
  return viewMode === "list"
    ? <ListCard pub={pub} onOpen={onOpen} />
    : <GridCard pub={pub} onOpen={onOpen} />;
}