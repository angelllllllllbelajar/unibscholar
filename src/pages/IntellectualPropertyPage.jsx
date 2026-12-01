import React, { useCallback, useEffect, useState } from "react";
import SearchBar from "../components/shared/SearchBar";
import {
  FilterCheckRow,
  FilterSection,
  FilterSidebar,
} from "../components/shared/FilterSidebar";
import Pagination from "../components/publications/Pagination";
import IntellectualPropertyModal from "../components/intellectual-properties/IntellectualPropertyModal";
import "../styles/pages/publications.css";

const API_URL = "http://localhost:3000";
const PER_PAGE = 5;

function IntellectualPropertyCard({ record, onOpen }) {
  return (
    <article className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-800">
          {record.ipr_type || "Intellectual Property"}
        </span>
        {record.registration_year && (
          <span className="text-sm font-bold text-teal-600">{record.registration_year}</span>
        )}
      </div>

      <button
        type="button"
        onClick={() => onOpen(record)}
        className="mb-3 block w-full text-left text-[15px] font-bold leading-snug text-navy hover:text-blue-700"
      >
        {record.title}
      </button>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {record.application_number && (
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Application number</dt>
            <dd className="mt-1 break-words font-mono text-gray-700">{record.application_number}</dd>
          </div>
        )}
        {record.inventor_names && (
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Inventor(s)</dt>
            <dd className="mt-1 whitespace-pre-line text-gray-700">{record.inventor_names}</dd>
          </div>
        )}
        {record.holder_description && (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">Holder / Description</dt>
            <dd className="mt-1 whitespace-pre-line text-gray-700">{record.holder_description}</dd>
          </div>
        )}
      </dl>

      <div className="mt-4 flex justify-end border-t border-gray-100 pt-3">
        <button
          type="button"
          onClick={() => onOpen(record)}
          className="inline-flex items-center gap-1 rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-navy-dark"
        >
          View IP Details <span aria-hidden="true">→</span>
        </button>
      </div>
    </article>
  );
}

export default function IntellectualPropertyPage() {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const [type, setType] = useState("");
  const [year, setYear] = useState("");
  const [filters, setFilters] = useState({ types: [], years: [] });
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filtersError, setFiltersError] = useState("");
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [similarRecords, setSimilarRecords] = useState([]);
  const [similarRecordsLoading, setSimilarRecordsLoading] = useState(false);
  const [similarRecordsError, setSimilarRecordsError] = useState("");
  const selectedRecordId = selectedRecord?.id;

  const openRecord = (record) => {
    setSelectedRecord(record);
    setSimilarRecords([]);
    setSimilarRecordsLoading(true);
    setSimilarRecordsError("");
  };

  const closeRecord = useCallback(() => {
    setSelectedRecord(null);
    setSimilarRecords([]);
    setSimilarRecordsLoading(false);
    setSimilarRecordsError("");
  }, []);

  useEffect(() => {
    if (selectedRecordId == null) return undefined;

    const controller = new AbortController();
    const loadSimilarRecords = async () => {
      try {
        const response = await fetch(
          `${API_URL}/intellectual-properties/${encodeURIComponent(selectedRecordId)}/similar`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error(`Server returned status ${response.status}.`);
        const result = await response.json();
        if (!Array.isArray(result.data)) throw new Error("Invalid similar intellectual property response.");
        setSimilarRecords(result.data.map((record) => ({
          ...record,
          similarityPercent: Number(record.similarity_percent) || 0,
        })));
      } catch (fetchError) {
        if (fetchError.name === "AbortError") return;
        console.error("Failed to load similar intellectual properties:", fetchError);
        setSimilarRecordsError("Similar intellectual property records could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setSimilarRecordsLoading(false);
      }
    };

    loadSimilarRecords();
    return () => controller.abort();
  }, [selectedRecordId]);

  useEffect(() => {
    const controller = new AbortController();
    const loadFilters = async () => {
      try {
        const response = await fetch(`${API_URL}/intellectual-properties/filters`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Server returned status ${response.status}.`);
        const result = await response.json();
        if (!Array.isArray(result.types) || !Array.isArray(result.years)) {
          throw new Error("Invalid intellectual property filters.");
        }
        setFilters(result);
        setFiltersError("");
      } catch (fetchError) {
        if (fetchError.name === "AbortError") return;
        console.error("Failed to load intellectual property filters:", fetchError);
        setFiltersError("Intellectual property filters could not be loaded.");
      }
    };

    loadFilters();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PER_PAGE),
        sortBy,
      });
      if (query.trim()) params.set("search", query.trim());
      if (type) params.set("type", type);
      if (year) params.set("year", year);

      try {
        const response = await fetch(`${API_URL}/intellectual-properties?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Server returned status ${response.status}.`);
        const result = await response.json();
        if (!Array.isArray(result.data) || !result.pagination) {
          throw new Error("Invalid intellectual property response.");
        }
        setRecords(result.data);
        setTotal(Number(result.pagination.total) || 0);
        setTotalPages(Math.max(1, Number(result.pagination.total_pages) || 1));
        setError("");
      } catch (fetchError) {
        if (fetchError.name === "AbortError") return;
        console.error("Failed to load intellectual property records:", fetchError);
        setRecords([]);
        setTotal(0);
        setTotalPages(1);
        setError("Intellectual property records could not be loaded. Check the backend and database.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [page, query, sortBy, type, year]);

  const resetFilters = () => {
    setType("");
    setYear("");
    setPage(1);
    setLoading(true);
  };
  const firstItem = total === 0 ? 0 : (page - 1) * PER_PAGE + 1;
  const lastItem = Math.min(page * PER_PAGE, total);

  return (
    <div className="page-root">
      <SearchBar
        value={query}
        onChange={(value) => { setQuery(value); setPage(1); setLoading(true); }}
        onSubmit={() => { setPage(1); setLoading(true); }}
        placeholder="Search title, inventor, holder, or application number..."
      />

      <div className="page-container page-body">
        <FilterSidebar sticky onReset={resetFilters}>
          <FilterSection title="IPR Type">
            <div className="filter-list px-3 pb-3">
              <FilterCheckRow
                id="ipr-type-all"
                label="All types"
                checked={!type}
                onChange={() => { setType(""); setPage(1); setLoading(true); }}
              />
              {filters.types.map((option) => (
                <FilterCheckRow
                  key={option.name}
                  id={`ipr-type-${option.name}`}
                  label={option.name}
                  count={Number(option.count)}
                  checked={type === option.name}
                  onChange={() => {
                    setType(type === option.name ? "" : option.name);
                    setPage(1);
                    setLoading(true);
                  }}
                />
              ))}
            </div>
          </FilterSection>

          <FilterSection title="Registration Year">
            <div className="filter-list px-3 pb-3">
              <FilterCheckRow
                id="ipr-year-all"
                label="All years"
                checked={!year}
                onChange={() => { setYear(""); setPage(1); setLoading(true); }}
              />
              {filters.years.map((option) => (
                <FilterCheckRow
                  key={option.year}
                  id={`ipr-year-${option.year}`}
                  label={String(option.year)}
                  count={Number(option.count)}
                  checked={year === String(option.year)}
                  onChange={() => {
                    const selectedYear = String(option.year);
                    setYear(year === selectedYear ? "" : selectedYear);
                    setPage(1);
                    setLoading(true);
                  }}
                />
              ))}
            </div>
          </FilterSection>
        </FilterSidebar>

        <main className="page-main">
          {!loading && (
            <Pagination
              compact
              current={page}
              total={totalPages}
              perPage={PER_PAGE}
              unitLabel="records"
              totalResults={total}
              onChange={(nextPage) => {
                if (nextPage !== page) setLoading(true);
                setPage(nextPage);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          <div className="pub-results-header">
            <p className="pub-results-text">
              Showing <strong>{firstItem} – {lastItem}</strong> of{" "}
              <strong>{total.toLocaleString()}</strong> intellectual property records
              {query && <span className="font-normal text-gray-400"> for “<em>{query}</em>”</span>}
            </p>
            <div className="pub-results-controls">
              <div className="pub-sort">
                <label className="pub-sort__label" htmlFor="intellectual-property-sort">Sort by:</label>
                <div className="pub-sort__wrap">
                  <select
                    id="intellectual-property-sort"
                    value={sortBy}
                    onChange={(event) => {
                      setSortBy(event.target.value);
                      setPage(1);
                      setLoading(true);
                    }}
                    className="pub-sort__select"
                    disabled={loading}
                  >
                    <option value="newest">Most Recent</option>
                    <option value="oldest">Oldest First</option>
                    <option value="title">Title A–Z</option>
                    <option value="type">Type A–Z</option>
                  </select>
                  <svg className="pub-sort__chevron" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {filtersError && <p role="alert" className="mb-3 text-sm text-amber-700">{filtersError}</p>}
          {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
          {loading && <p className="py-4 text-sm text-gray-500">Loading intellectual property records...</p>}

          {!loading && !error && records.length > 0 && (
            <div className="flex flex-col gap-4">
              {records.map((record) => (
                <IntellectualPropertyCard key={record.id} record={record} onOpen={openRecord} />
              ))}
            </div>
          )}

          {!loading && !error && records.length === 0 && (
            <div className="py-16 text-center text-gray-400">
              <p className="mb-3 text-4xl">🔍</p>
              <p className="font-semibold text-navy">No intellectual property records found</p>
              <p className="mt-1 text-sm">Try another search or reset the selected filters.</p>
            </div>
          )}

          <Pagination
            current={page}
            total={totalPages}
            perPage={PER_PAGE}
            unitLabel="records"
            totalResults={total}
            onChange={(nextPage) => {
              if (nextPage !== page) setLoading(true);
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </main>
      </div>

      {selectedRecord && (
        <IntellectualPropertyModal
          record={selectedRecord}
          onClose={closeRecord}
          similarRecords={similarRecords}
          similarRecordsLoading={similarRecordsLoading}
          similarRecordsError={similarRecordsError}
          onSelectSimilarRecord={openRecord}
        />
      )}
    </div>
  );
}
