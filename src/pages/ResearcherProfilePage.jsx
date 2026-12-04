import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getResearcherSourceBadges } from "../data/researchersData";
import { getResearcherHIndex } from "../utils/researcherMetrics";
import { lockScroll, unlockScroll } from "../utils/scrollLock";
import ResearcherAvatar from "../components/researchers/ResearcherAvatar";
import ContactResearcherModal from "../components/researchers/ContactResearcherModal";

const ACCENT = "#1a73e8";

const allSdgGoals = [
  { id: 1,  label: "NO POVERTY", image: "/sdg-image/GOAL1.png" },
  { id: 2,  label: "ZERO HUNGER", image: "/sdg-image/GOAL2.png" },
  { id: 3,  label: "GOOD HEALTH AND WELL-BEING", image: "/sdg-image/GOAL3.png" },
  { id: 4,  label: "QUALITY EDUCATION", image: "/sdg-image/GOAL4.png" },
  { id: 5,  label: "GENDER EQUALITY", image: "/sdg-image/GOAL5.png" },
  { id: 6,  label: "CLEAN WATER AND SANITATION", image: "/sdg-image/GOAL6.png" },
  { id: 7,  label: "AFFORDABLE AND CLEAN ENERGY", image: "/sdg-image/GOAL7.png" },
  { id: 8,  label: "DECENT WORK AND ECONOMIC GROWTH", image: "/sdg-image/GOAL8.png" },
  { id: 9,  label: "INDUSTRY, INNOVATION AND INFRASTRUCTURE", image: "/sdg-image/GOAL9.png" },
  { id: 10, label: "REDUCED INEQUALITIES", image: "/sdg-image/GOAL10.png" },
  { id: 11, label: "SUSTAINABLE CITIES AND COMMUNITIES", image: "/sdg-image/GOAL11.png" },
  { id: 12, label: "RESPONSIBLE CONSUMPTION AND PRODUCTION", image: "/sdg-image/GOAL12.png" },
  { id: 13, label: "CLIMATE ACTION", image: "/sdg-image/GOAL13.png" },
  { id: 14, label: "LIFE BELOW WATER", image: "/sdg-image/GOAL14.png" },
  { id: 15, label: "LIFE ON LAND", image: "/sdg-image/GOAL15.png" },
  { id: 16, label: "PEACE, JUSTICE AND STRONG INSTITUTIONS", image: "/sdg-image/GOAL16.png" },
  { id: 17, label: "PARTNERSHIPS FOR THE GOALS", image: "/sdg-image/GOAL17.png" },
];

function SdgTile({ goal }) {
  return (
    <img
      src={encodeURI(goal.image)}
      alt={`SDG ${goal.id}: ${goal.label}`}
      title={`SDG ${goal.id}: ${goal.label}`}
      className="aspect-square w-full rounded-md object-cover cursor-pointer hover:scale-105 transition-transform duration-150 shadow-sm"
    />
  );
}

function getYear(value) {
  const yearMatch = String(value ?? "").match(/\b\d{4}\b/);
  const year = Number(yearMatch?.[0]);
  return Number.isInteger(year) && year >= 1900 && year <= 2100 ? year : null;
}

function formatResearcherName(value) {
  return String(value || "")
    .toLocaleLowerCase("id")
    .replace(/(^|\s)\p{L}/gu, (letter) => letter.toLocaleUpperCase("id"));
}

function buildCumulativeTrend(records, getRecordYear) {
  const countsByYear = new Map();
  for (const record of records) {
    const year = getRecordYear(record);
    if (year === null) continue;
    countsByYear.set(year, (countsByYear.get(year) || 0) + 1);
  }

  const years = [...countsByYear.keys()].sort((a, b) => a - b);
  if (years.length === 0) return { points: [], startYear: null, endYear: null };

  const points = [];
  let cumulativeCount = 0;
  for (let year = years[0]; year <= years[years.length - 1]; year += 1) {
    cumulativeCount += countsByYear.get(year) || 0;
    points.push({ year, value: cumulativeCount });
  }
  return { points, startYear: years[0], endYear: years[years.length - 1] };
}

function TrendSparkline({ series, color, label, error = "" }) {
  if (error) {
    return <p className="mt-3 flex h-10 items-center text-[10px] text-slate-500" role="status">{error}</p>;
  }
  if (series.points.length === 0) {
    return <p className="mt-3 flex h-10 items-center text-[10px] text-slate-500">Tren belum tersedia</p>;
  }

  const width = 300;
  const height = 44;
  const padding = 4;
  const maximum = series.points[series.points.length - 1].value;
  const coordinates = series.points.map((point, index) => ({
    x: series.points.length === 1
      ? width / 2
      : padding + (index / (series.points.length - 1)) * (width - padding * 2),
    y: height - padding - (point.value / maximum) * (height - padding * 2),
  }));
  const linePath = coordinates
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const firstPoint = coordinates[0];
  const lastPoint = coordinates[coordinates.length - 1];
  const areaPath = `${linePath} L ${lastPoint.x} ${height - padding} L ${firstPoint.x} ${height - padding} Z`;

  return (
    <div className="mt-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-10 w-full"
        role="img"
        aria-label={`${label} kumulatif ${series.startYear}–${series.endYear}`}
      >
        <path d={areaPath} fill={color} fillOpacity="0.14" />
        <path d={linePath} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
        {coordinates.length === 1 && <circle cx={firstPoint.x} cy={firstPoint.y} r="2.5" fill={color} />}
      </svg>
      <div className="flex justify-between text-[9px] text-slate-500">
        <span>{series.startYear}</span>
        <span>{series.endYear}</span>
      </div>
    </div>
  );
}

// ─── Collaboration Network ────────────────────────────────────────────────
function CollaborationNetwork({ researcher, scope = "internal", isFullscreen = false }) {
  const params = new URLSearchParams({
    researcher_id: String(researcher.id),
    scope,
  });
  const researcherName = researcher.full_name || researcher.name;
  if (researcherName) params.set("researcher_name", researcherName);
  if (researcher.sinta_id) params.set("sinta_id", String(researcher.sinta_id));
  params.set("ui_revision", "profile-network-fs-20261204");
  const src = `http://127.0.0.1:8768/?${params.toString()}`;
  return (
    <div className={isFullscreen ? "flex-1 min-h-0 flex flex-col" : "space-y-3"}>
      <iframe
        title={`Collaboration Network (${scope === "external" ? "External" : "Internal"})`}
        src={src}
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        className={
          isFullscreen
            ? "block w-full flex-1 min-h-0 h-full rounded-xl border border-slate-200 bg-white"
            : "block w-full h-[520px] sm:h-[680px] lg:h-[820px] rounded-xl border border-slate-200 bg-white"
        }
      />
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ResearcherProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [researcher, setResearcher] = useState(null);
  const [similarResearchers, setSimilarResearchers] = useState([]);
  const [similarResearchersLoading, setSimilarResearchersLoading] = useState(true);
  const [similarResearchersError, setSimilarResearchersError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [topicsExpanded, setTopicsExpanded] = useState(false);
  const [projectRecords, setProjectRecords] = useState([]);
  const [projectTimelineError, setProjectTimelineError] = useState("");
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [networkScope, setNetworkScope] = useState("internal");
  const [networkFullscreen, setNetworkFullscreen] = useState(false);
  const networkSectionRef = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setProjectRecords([]);
      setSimilarResearchers([]);
      setSimilarResearchersLoading(true);
      setSimilarResearchersError("");
      setNetworkScope("internal");
      setNetworkFullscreen(false);
      try {
        // Ambil detail peneliti
        const resDetail = await fetch(`http://localhost:3000/researchers/${id}`);
        if (!resDetail.ok) throw new Error("Gagal mengambil data peneliti.");
        const jsonDetail = await resDetail.json();
        const researcherData = jsonDetail.data || jsonDetail;
        setResearcher(researcherData);

        setLoading(false);
      } catch (err) {
        console.error(err);
        setError("Gagal memuat profil dari database.");
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  useEffect(() => {
    if (!researcher?.id) return undefined;

    const controller = new AbortController();
    const loadProjectPage = async (page) => {
      const params = new URLSearchParams({
        researcherId: String(researcher.id),
        page: String(page),
        limit: "100",
      });
      const response = await fetch(`http://localhost:3000/projects?${params}`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Gagal mengambil tren proyek (HTTP ${response.status}).`);
      const result = await response.json();
      if (!Array.isArray(result.data) || !result.pagination) {
        throw new Error("Format data tren proyek tidak valid.");
      }
      return result;
    };

    const loadProjectHistory = async () => {
      setProjectRecords([]);
      setProjectTimelineError("");
      try {
        const firstPage = await loadProjectPage(1);
        const totalPages = Math.max(1, Number(firstPage.pagination.total_pages) || 1);
        const remainingPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) => loadProjectPage(index + 2))
        );
        const records = [firstPage, ...remainingPages].flatMap((page) => page.data);
        setProjectRecords(records);
      } catch (projectError) {
        if (projectError.name === "AbortError") return;
        console.error("Gagal memuat tren proyek peneliti:", projectError);
        setProjectTimelineError("Tren proyek gagal dimuat.");
      }
    };

    loadProjectHistory();
    return () => controller.abort();
  }, [researcher?.id]);

  useEffect(() => {
    if (!researcher?.id) return undefined;

    const controller = new AbortController();
    const loadSimilarResearchers = async () => {
      setSimilarResearchers([]);
      setSimilarResearchersLoading(true);
      setSimilarResearchersError("");
      try {
        const response = await fetch(
          `http://localhost:3000/researchers/${encodeURIComponent(researcher.id)}/similar`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          throw new Error(`Server mengembalikan status ${response.status}.`);
        }
        const result = await response.json();
        if (!Array.isArray(result.data)) {
          throw new Error("Format data peneliti serupa tidak valid.");
        }
        setSimilarResearchers(result.data);
      } catch (similarityError) {
        if (similarityError.name === "AbortError") return;
        console.error("Gagal memuat peneliti serupa:", similarityError);
        setSimilarResearchersError("Peneliti serupa gagal dimuat.");
      } finally {
        if (!controller.signal.aborted) setSimilarResearchersLoading(false);
      }
    };

    loadSimilarResearchers();
    return () => controller.abort();
  }, [researcher?.id]);

  const dynamicTopics = useMemo(() => {
    if (!researcher) return [];
    const rawTopics = researcher.topics_list || researcher.expertise || researcher.field || researcher.research_interests || researcher.subject || researcher.department || "";
    if (!rawTopics) return [];
    const topicsArray = rawTopics.split(/[,;]/).map(t => t.trim()).filter(t => t !== "");
    return [...new Set(topicsArray)];
  }, [researcher]);

  const publicationTrend = useMemo(
    () => buildCumulativeTrend(
      Array.isArray(researcher?.publications) ? researcher.publications : [],
      (publication) => getYear(publication.publication_date || publication.year)
    ),
    [researcher]
  );
  const projectTrend = useMemo(
    () => buildCumulativeTrend(projectRecords, (project) => getYear(project.year)),
    [projectRecords]
  );

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setNetworkFullscreen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape" && networkFullscreen && !document.fullscreenElement) {
        setNetworkFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("keydown", onKeyDown);
    if (networkFullscreen) lockScroll();
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("keydown", onKeyDown);
      if (networkFullscreen) unlockScroll();
    };
  }, [networkFullscreen]);

  const toggleNetworkFullscreen = () => {
    const target = networkSectionRef.current;
    if (!networkFullscreen) {
      setNetworkFullscreen(true);
      target?.requestFullscreen?.().catch(() => {});
    } else {
      setNetworkFullscreen(false);
      if (document.fullscreenElement === target) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  };

  if (loading) {
    return <div className="text-center py-24 font-bold text-slate-600 text-lg">Memuat profil dari Database MySQL...</div>;
  }

  if (error || !researcher) {
    return (
      <div className="text-center py-24">
        <p className="text-red-600 font-bold text-lg mb-4">{error || "Peneliti tidak ditemukan."}</p>
        <button onClick={() => navigate("/researchers")} className="bg-navy text-white px-5 py-2.5 rounded-lg font-bold">
          Kembali ke Daftar Peneliti
        </button>
      </div>
    );
  }

  const baseHIndex = getResearcherHIndex(researcher);
  const researcherName = researcher.full_name || researcher.nama || researcher.name || "peneliti";
  const dynamicPubs = Number(researcher.publications_count) || 0;
  const dynamicProjects = Number(researcher.projects_count) || 0;
  const dynamicCitations = Number(researcher.citations_count) || 0;
  const researcherSdgNumbers = Array.isArray(researcher.sdg_numbers)
    ? researcher.sdg_numbers.map(Number)
    : [];
  const dynamicSdgGoals = allSdgGoals.filter((goal) => researcherSdgNumbers.includes(goal.id));

  const visibleTopics = topicsExpanded ? dynamicTopics : dynamicTopics.slice(0, 6);
  const hiddenCount = Math.max(0, dynamicTopics.length - 6);

  return (
    <div className="bg-[#f1f5f9] min-h-screen">
      <div className="max-w-[1400px] mx-auto px-5 sm:px-8 py-4 flex items-center justify-between">
        <button
          onClick={() => navigate("/researchers")}
          className="flex items-center gap-2 text-[13px] font-medium text-slate-600 hover:text-navy transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Researchers Directory
        </button>
      </div>

      <div className="max-w-[1400px] mx-auto px-5 sm:px-8 pb-14 space-y-6">
        {/* Profile Card */}
        <div className="bg-gradient-to-r from-white to-slate-50 rounded-2xl border border-slate-100 shadow-sm p-5 sm:p-7">
          <div className="flex flex-col md:flex-row md:items-start gap-5 md:gap-7">
            <ResearcherAvatar
              researcher={researcher}
              name={researcherName}
              className="h-24 w-24 sm:h-[120px] sm:w-[120px]"
            />
            <div className="flex-1 min-w-0 pt-1">
              <h1 className="text-2xl sm:text-[28px] font-extrabold text-slate-900 leading-tight mb-3 break-words">
                {researcherName}
              </h1>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="bg-slate-100 text-slate-700 text-[11px] font-bold tracking-wide px-3 py-1.5 rounded-md">
                  {researcher.department || "DOSEN / PENELITI"}
                </span>
                <span className="bg-slate-100 text-slate-700 text-[11px] font-bold tracking-wide px-3 py-1.5 rounded-md">
                  {researcher.institution || "Universitas Bengkulu"}
                </span>
              </div>
              {(() => {
                const activeBadges = getResearcherSourceBadges(researcher);
                if (activeBadges.length === 0) return null;
                return (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {activeBadges.map((badge) => (
                      <span
                        key={badge.label}
                        className={`r-badge r-badge--${badge.variant}`}
                      >
                        {badge.label}
                      </span>
                    ))}
                  </div>
                );
              })()}
              <div className="border-t border-slate-200 max-w-md pt-3.5 flex flex-wrap gap-2">
                <span className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-700">
                  SINTA ID: {researcher.sinta_id || "-"}
                </span>
                <span className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-orange-100 text-orange-700">
                  SINTA Score: {(Number(researcher.sinta_score) || 0).toLocaleString("id-ID")}
                </span>
                <span className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-amber-100 text-amber-800">
                  SINTA 3Yr: {(Number(researcher.sinta_score_3yr) || 0).toLocaleString("id-ID")}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-col items-stretch gap-2.5 w-full md:w-auto flex-shrink-0 pt-1 md:pt-2">
              <div className="bg-navy text-white text-sm font-bold px-6 py-2.5 rounded-lg text-center">
                Scopus H-Index: {baseHIndex ?? "—"}
              </div>
              <button
                type="button"
                onClick={() => setContactModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-900 transition-colors hover:bg-amber-500"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l9 6 9-6M5 5h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z" />
                </svg>
                Contact &amp; Collaborate
              </button>
            </div>
          </div>
        </div>

        {contactModalOpen && (
          <ContactResearcherModal
            researcherId={researcher.id}
            fallbackName={researcherName}
            onClose={() => setContactModalOpen(false)}
          />
        )}

        {/* Stat Cards Murni Sesuai Database */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div 
            onClick={() => navigate(`/publications?researcherId=${researcher.id}&name=${encodeURIComponent(researcher.full_name || researcher.name)}`)}
            className="bg-[#e8f1fb] rounded-xl p-6 cursor-pointer hover:shadow-md transition-shadow relative group overflow-hidden"
          >
            <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
              <svg className="w-5 h-5 text-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </div>
            <p className="text-[11px] font-bold tracking-widest uppercase mb-1" style={{ color: ACCENT }}>Publications</p>
            <p className="text-[28px] font-extrabold text-navy leading-none">{dynamicPubs.toLocaleString("id-ID")}</p>
            <TrendSparkline series={publicationTrend} color={ACCENT} label="Publikasi" />
          </div>

          <div 
            onClick={() => navigate(`/projects?researcherId=${researcher.id}&name=${encodeURIComponent(researcher.full_name || researcher.name)}`)}
            className="bg-[#e8f7ee] rounded-xl p-6 cursor-pointer hover:shadow-md transition-shadow relative group overflow-hidden"
          >
            <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
              <svg className="w-5 h-5 text-[#27ae60]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </div>
            <p className="text-[11px] font-bold tracking-widest uppercase mb-1 text-[#27ae60]">Projects</p>
            <p className="text-[28px] font-extrabold text-navy leading-none">{dynamicProjects.toLocaleString("id-ID")}</p>
            <TrendSparkline
              series={projectTrend}
              color="#27ae60"
              label="Proyek"
              error={projectTimelineError}
            />
          </div>

          <div className="rounded-xl bg-[#fff7e8] p-6">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-widest text-amber-700">Citations</p>
            <p className="text-[28px] font-extrabold leading-none text-navy">{dynamicCitations.toLocaleString("id-ID")}</p>
          </div>
        </div>

        {/* Lower Content */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Similar Researchers */}
          <div className="w-full lg:w-[400px] flex-shrink-0 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="mb-4 flex items-center gap-2.5">
              <svg className="h-5 w-5 shrink-0 text-blue-600" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <circle cx="12" cy="12" r="9" strokeWidth="1.8" />
                <path d="m15.5 8.5-2.7 4.3-4.3 2.7 2.7-4.3 4.3-2.7Z" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
              <h2 className="text-[15px] font-bold text-slate-900">Similar Researchers</h2>
            </div>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Persentase menunjukkan proporsi proyek dan publikasi peneliti ini yang dikerjakan bersama.
            </p>
            <div className="space-y-3 max-h-[720px] overflow-y-auto pr-1">
              {similarResearchersLoading && (
                <p className="text-sm text-slate-500">Memuat peneliti serupa...</p>
              )}
              {similarResearchersError && (
                <p role="alert" className="text-sm text-red-600">{similarResearchersError}</p>
              )}
              {!similarResearchersLoading && !similarResearchersError && similarResearchers.length === 0 && (
                <p className="text-sm text-slate-500">
                  Belum ditemukan peneliti dengan proyek atau publikasi bersama.
                </p>
              )}
              {similarResearchers.map((candidate) => {
                const candidateName = formatResearcherName(candidate.full_name);
                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => navigate(`/researchers/${candidate.id}`)}
                    title={`${candidate.shared_projects} proyek dan ${candidate.shared_publications} publikasi bersama`}
                    className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-white p-3.5 text-left transition-colors hover:border-blue-100 hover:bg-blue-50"
                  >
                    <ResearcherAvatar
                      researcher={candidate}
                      name={candidateName}
                      className="h-10 w-10"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="block truncate text-[15px] font-semibold leading-snug text-[#07549a]">
                          {candidateName}
                        </span>
                        <span className="shrink-0 rounded-md bg-blue-100 px-2 py-1 text-[13px] font-semibold leading-none text-blue-700">
                          {candidate.similarity_percent}%
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] leading-snug text-slate-500">
                        {candidate.department || candidate.institution || "Universitas Bengkulu"}
                      </span>
                      <span className="mt-1 block truncate text-[12px] leading-snug text-slate-400">
                        Scopus H:{getResearcherHIndex(candidate) ?? "—"} · {Number(candidate.publications_count) || 0} publications · {Number(candidate.projects_count) || 0} projects
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-6 w-full">
            {/* SDG Alignment */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <div className="flex items-center gap-2.5 mb-5">
                <svg className="w-5 h-5" fill="none" stroke={ACCENT} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h2 className="text-[15px] font-bold text-slate-900">Sustainable Development Goals (SDG) Alignment</h2>
              </div>
              {dynamicSdgGoals.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-3">
                  {dynamicSdgGoals.map((goal) => <SdgTile key={goal.id} goal={goal} />)}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Belum ada SDG yang tercatat pada publikasi atau proyek peneliti ini.</p>
              )}
            </div>

            {/* Key Research Topics */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
              <div className="flex items-center gap-2.5 mb-5">
                <svg className="w-5 h-5" fill="none" stroke={ACCENT} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 4v4m0 0v2m0-2H7m5 0h5M7 8v2m10-2v2M5 12h4m6 0h4M7 12v2m10-2v2m-12 0h4v4H5zm10 0h4v4h-4z" />
                </svg>
                <h2 className="text-[15px] font-bold text-slate-900">Key Research Topics</h2>
              </div>
              
              {dynamicTopics.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                    {visibleTopics.map((t, idx) => (
                      <div key={idx} className="bg-slate-100 rounded-lg px-4 py-3 text-[13px] font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer">
                        {t}
                      </div>
                    ))}
                  </div>
                  {dynamicTopics.length > 6 && (
                    <div className="flex justify-center">
                      <button
                        onClick={() => setTopicsExpanded((v) => !v)}
                        className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200/70 text-[13px] font-bold text-slate-700 rounded-lg px-5 py-2.5 transition-colors cursor-pointer"
                      >
                        {topicsExpanded ? "Show less topics" : `Show more topics (${hiddenCount}+)`}
                        <svg className={`w-3.5 h-3.5 transition-transform ${topicsExpanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-[13px] text-slate-500 italic">Belum ada topik spesifik yang terdaftar untuk peneliti ini.</p>
              )}
            </div>

            {/* Collaboration Network */}
            <div
              ref={networkSectionRef}
              className={
                networkFullscreen
                  ? "fixed inset-0 z-50 flex flex-col bg-white p-3 sm:p-5 h-[100dvh] w-screen overflow-hidden"
                  : "bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-6"
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-5 shrink-0">
                <div className="flex items-center gap-2.5">
                  <svg className="w-5 h-5" fill="none" stroke={ACCENT} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M8.5 14.5L15 18m-6.5-3.5L15 6m-6.5 8.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm9-8.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm0 12a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                  </svg>
                  <h2 className="text-[15px] font-bold text-slate-900">Collaboration Network</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Collaboration network scope"
                    className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
                  >
                    <button
                      type="button"
                      aria-pressed={networkScope === "internal"}
                      onClick={() => setNetworkScope("internal")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        networkScope === "internal"
                          ? "bg-[#12366b] text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Internal (Dosen UNIB)
                    </button>
                    <button
                      type="button"
                      aria-pressed={networkScope === "external"}
                      onClick={() => setNetworkScope("external")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        networkScope === "external"
                          ? "bg-amber-600 text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      External (Dosen Luar UNIB)
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={toggleNetworkFullscreen}
                    aria-pressed={networkFullscreen}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    {networkFullscreen ? (
                      <>
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 9V4H4m11 5V4h5M9 15v5H4m11-5v5h5" />
                        </svg>
                        Exit Full Screen
                      </>
                    ) : (
                      <>
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4h4m8 0h4v4M4 16v4h4m8 0h4v-4" />
                        </svg>
                        Full Screen
                      </>
                    )}
                  </button>
                  <span className="flex items-center gap-1.5 bg-blue-50 rounded-full px-3 py-1.5">
                    <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: ACCENT }} />
                    <span className="text-[11px] font-bold" style={{ color: ACCENT }}>Model Relasi</span>
                  </span>
                </div>
              </div>
              <CollaborationNetwork researcher={researcher} scope={networkScope} isFullscreen={networkFullscreen} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}