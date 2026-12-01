import React, { useState } from "react";
import SearchBar from "../components/shared/SearchBar";
import UnitCard from "../components/studycenter/UnitCard";
import { units as studyCenterUnits } from "../data/studyCenterData";
import "../styles/pages/study-center.css";

const PAGE_SIZE = 7;
const FACULTIES = [
  { code: "FEB", label: "FEB" },
  { code: "FAPERTA", label: "FAPERTA" },
  { code: "FT", label: "FT" },
  { code: "FH", label: "FH" },
];
const FACULTY_FILTERS = [{ code: "All", label: "Semua" }, ...FACULTIES];

const ChevronLeft = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
  </svg>
);

const ChevronRight = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </svg>
);

export default function StudyCenterPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [facultyFilter, setFacultyFilter] = useState("All");
  const units = studyCenterUnits.map((center) => {
    const facultyCode = center.facultyFull?.match(/\(([^)]+)\)$/)?.[1] || "";
    return {
      ...center,
      facultyCode,
      members: center.memberChips || [],
      stats: center.stats || {
        members: center.memberChips?.length || 0,
        publications: Number(center.pubs) || 0,
        projects: Number(center.projects) || 0,
      },
    };
  }).filter((center) => FACULTIES.some((faculty) => faculty.code === center.facultyCode));

  const filteredUnits = units.filter((unit) =>
    (facultyFilter === "All" || unit.facultyCode === facultyFilter) &&
    [unit.title, unit.facultyFull, unit.kepala]
      .some((value) => value.toLowerCase().includes(searchQuery.trim().toLowerCase()))
  );
  const totalPages = Math.max(1, Math.ceil(filteredUnits.length / PAGE_SIZE));
  const visibleUnits = filteredUnits.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const firstItem = filteredUnits.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(currentPage * PAGE_SIZE, filteredUnits.length);
  const facultyCount = (code) => code === "All"
    ? units.length
    : units.filter((unit) => unit.facultyCode === code).length;

  return (
    <div className="page-root sc-listing-page">
      <SearchBar
        value={searchQuery}
        onChange={(value) => { setSearchQuery(value); setCurrentPage(1); }}
        placeholder="Search study center..."
      />

      <div className="page-container page-body">
        <div className="page-main">
          <div className="sc-faculty-filters" role="group" aria-label="Filter by faculty">
            <span className="sc-faculty-filters__label">Fakultas:</span>
            {FACULTY_FILTERS.map((faculty) => (
              <button
                type="button"
                key={faculty.code}
                className={`sc-faculty-filter${facultyFilter === faculty.code ? " sc-faculty-filter--active" : ""}`}
                aria-pressed={facultyFilter === faculty.code}
                onClick={() => { setFacultyFilter(faculty.code); setCurrentPage(1); }}
              >
                {faculty.label} <span>({facultyCount(faculty.code)})</span>
              </button>
            ))}
          </div>
          {visibleUnits.length === 0 && (
            <p className="py-12 text-center text-gray-500">
              {searchQuery
                ? "Tidak ada pusat studi yang cocok dengan pencarian."
                : facultyFilter !== "All"
                  ? `Belum ada pusat studi terdata untuk fakultas ${facultyFilter}.`
                  : "Belum ada data pusat studi."}
            </p>
          )}
          {visibleUnits.length > 0 && (
            <div className="sc-grid">
              {visibleUnits.map((unit, index) => (
                <UnitCard key={unit.id} unit={unit} featured={index === 0} />
              ))}
            </div>
          )}

          <div className="sc-pagination">
            <p className="sc-pagination__info">
              Showing <strong>{firstItem} - {lastItem}</strong> of <strong>{filteredUnits.length}</strong> study centers
            </p>

            <div className="sc-pagination__nav">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={currentPage === 1}
                className="sc-page-btn"
              >
                <ChevronLeft />
                Previous
              </button>

              {Array.from({ length: totalPages }, (_, index) => index + 1).map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  className={`sc-page-btn ${currentPage === p ? "sc-page-btn--active" : ""}`}
                >
                  {p}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={currentPage === totalPages}
                className="sc-page-btn sc-page-btn--box"
              >
                Next
                <ChevronRight />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
