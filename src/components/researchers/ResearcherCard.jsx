import React from "react";
import { Link } from "react-router-dom";
import { getResearcherSourceBadges } from "../../data/researchersData";
import { getResearcherHIndex } from "../../utils/researcherMetrics";
import ResearcherAvatar from "./ResearcherAvatar";

export default function ResearcherCard({ researcher }) {
  if (!researcher) return null;

  const id = researcher.id;

  const name =
    researcher.full_name ||
    researcher.name ||
    "Nama Peneliti";

  const department =
    researcher.department ||
    "Dosen / Peneliti";

  const institution =
    researcher.institution ||
    "Universitas Bengkulu";

  const activeBadges = getResearcherSourceBadges(researcher);
  const hIndex = getResearcherHIndex(researcher);
  const sintaScore = Number(researcher.sinta_score) || 0;
  const sintaScore3Yr = Number(researcher.sinta_score_3yr) || 0;
  const pubsCount = Number(researcher.publications_count) || 0;
  const projectsCount = Number(researcher.projects_count) || 0;
  const citations = Number(researcher.citations_count) || 0;
  const sdgNumbers = Array.isArray(researcher.sdg_numbers)
    ? researcher.sdg_numbers.filter((number) => Number.isInteger(Number(number)) && Number(number) >= 1 && Number(number) <= 17)
    : [];

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow p-6 flex flex-col justify-between">
      <div>
        {/* Avatar & H-Index */}
        <div className="flex items-start justify-between mb-4">
          <ResearcherAvatar
            researcher={researcher}
            name={name}
            className="h-16 w-16"
          />

          <span
            title="Scopus H-Index"
            className="bg-[#12366b] text-white text-xs font-extrabold px-3 py-1.5 rounded-lg shadow-sm"
          >
            Scopus H-Index: {hIndex ?? "—"}
          </span>
        </div>

        {/* Informasi Peneliti */}
        <h3 className="text-lg font-extrabold text-slate-900 leading-snug mb-1 line-clamp-1">
          {name}
        </h3>

        <p className="text-xs font-bold text-sky-600 mb-0.5">
          {department}
        </p>

        <p className="text-xs text-slate-400 mb-4">
          {institution}
        </p>

        {/* Badge platform akademik (sesuai ID yang tercatat) */}
        {activeBadges.length > 0 && (
          <div className="r-card__badges mb-5">
            {activeBadges.map((badge) => (
              <span
                key={badge.label}
                className={`r-badge r-badge--${badge.variant}`}
              >
                {badge.label}
              </span>
            ))}
          </div>
        )}
        <div className="mb-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">SDG Alignment</p>
          {sdgNumbers.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {sdgNumbers.map((number) => (
                <img
                  key={number}
                  src={`/sdg-image/GOAL${number}.png`}
                  alt={`SDG ${number}`}
                  title={`SDG ${number}`}
                  className="h-7 w-7 rounded object-cover"
                />
              ))}
            </div>
          ) : (
            <span className="text-xs text-slate-400">No SDG data recorded</span>
          )}
        </div>
      </div>

      {/* Statistik Peneliti */}
      <div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          <span className="rounded-md bg-orange-50 px-2 py-1 text-[10px] font-bold text-orange-700 border border-orange-100">
            SINTA Overall: {sintaScore.toLocaleString("id-ID")}
          </span>
          <span className="rounded-md bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 border border-amber-100">
            SINTA 3Yr: {sintaScore3Yr.toLocaleString("id-ID")}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 mb-4 text-center">
          <div>
            <p className="text-base font-extrabold text-slate-800 leading-none">
              {pubsCount.toLocaleString("id-ID")}
            </p>

            <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mt-1">
              PUBS
            </p>
          </div>

          <div>
            <p className="text-base font-extrabold text-slate-800 leading-none">
              {projectsCount.toLocaleString("id-ID")}
            </p>

            <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mt-1">
              PROJECTS
            </p>
          </div>

          <div>
            <p className="text-base font-extrabold text-slate-800 leading-none">
              {citations.toLocaleString("id-ID")}
            </p>

            <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mt-1">
              CITATIONS
            </p>
          </div>
        </div>

        {/* Tombol Profil */}
        <Link
          to={`/researchers/${id}`}
          className="block w-full text-center bg-[#12366b] hover:bg-[#0c2448] text-white text-xs font-bold py-3 rounded-xl transition-colors shadow-sm"
        >
          View Full Profile
        </Link>
      </div>
    </div>
  );
}