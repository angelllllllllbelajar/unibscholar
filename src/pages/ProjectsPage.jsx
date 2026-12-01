import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import SearchBar from "../components/shared/SearchBar";
import {
  FilterSidebar,
  FilterSection,
  FilterCheckRow,
  FilterSearch,
  FilterLink,
} from "../components/shared/FilterSidebar";
import ProjectTimeline from "../components/publications/ProjectTimeline";
import Pagination from "../components/publications/Pagination";
import ProjectCard from "../components/projects/ProjectCard";
import ProjectModal from "../components/projects/ProjectModal";
import { PROJECTS_PER_PAGE, YEAR_MIN, YEAR_MAX } from "../data/projectsData";
import "../styles/pages/publications.css";

const API_URL = "http://localhost:3000";
const FILTER_INITIAL_COUNT = 4;
const SDG_GOALS = [
  "GOAL 1: No Poverty",
  "GOAL 2: Zero Hunger",
  "GOAL 3: Good Health and Well-Being",
  "GOAL 4: Quality Education",
  "GOAL 5: Gender Equality",
  "GOAL 6: Clean Water and Sanitation",
  "GOAL 7: Affordable and Clean Energy",
  "GOAL 8: Decent Work and Economic Growth",
  "GOAL 9: Industry, Innovation and Infrastructure",
  "GOAL 10: Reduced Inequalities",
  "GOAL 11: Sustainable Cities and Communities",
  "GOAL 12: Responsible Consumption and Production",
  "GOAL 13: Climate Action",
  "GOAL 14: Life Below Water",
  "GOAL 15: Life on Land",
  "GOAL 16: Peace, Justice and Strong Institutions",
  "GOAL 17: Partnerships for the Goals",
];

function parseSdgNumbers(value) {
  const values = Array.isArray(value) ? value : String(value || "").split(/[;,|]+/);
  return [...new Set(values
    .map((item) => Number(String(item).trim().replace(/^SDG\s*/i, "")))
    .filter((number) => Number.isInteger(number) && number >= 1 && number <= 17))];
}

function parseKeywords(value) {
  const values = Array.isArray(value) ? value : String(value || "").split(/[;,|\r\n]+/);
  return [...new Set(values.map((item) => String(item).trim()).filter(Boolean))];
}

function mapProject(record) {
  const contributors = String(record.members || "")
    .split(/[;|\r\n]+/)
    .map((name) => name.trim())
    .filter((name) => name && name.toLowerCase() !== String(record.leader_name || "").trim().toLowerCase());

  return {
    id: record.id,
    sourceId: record.source_id,
    sourceType: record.source_type,
    sourceLabel: record.source_label,
    year: record.year,
    title: record.title,
    code: `Record #${record.source_id}`,
    program: record.scheme || "",
    abstract: record.summary || "",
    leadPI: record.leader_name || "Not recorded",
    contributors,
    extraCount: Math.max(0, contributors.length - 2),
    fundingSource: record.funding_source || "",
    fundingAmount: record.funding_amount,
    location: record.location || "",
    detailUrl: record.detail_url || "",
    sdgs: parseSdgNumbers(record.sdg_numbers),
    keywords: parseKeywords(record.keywords),
    topics: parseKeywords(record.topics),
    similarityPercent: Number(record.similarity_percent) || 0,
  };
}

export default function ProjectsPage() {
  const [searchParams] = useSearchParams();
  const researcherId = searchParams.get("researcherId") || "";
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const [yearStart, setYearStart] = useState(YEAR_MIN);
  const [yearEnd, setYearEnd] = useState(YEAR_MAX);
  const [piSearch, setPiSearch] = useState("");
  const [schemeSearch, setSchemeSearch] = useState("");
  const [topicSearch, setTopicSearch] = useState("");
  const [projects, setProjects] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({ sources: [], investigators: [], schemes: [], topics: [] });
  const [selectedProject, setSelectedProject] = useState(null);
  const [expandedFilters, setExpandedFilters] = useState({});
  const [checkedSources, setCheckedSources] = useState({});
  const [checkedPis, setCheckedPis] = useState({});
  const [checkedSchemes, setCheckedSchemes] = useState({});
  const [checkedTopics, setCheckedTopics] = useState({});
  const [checkedSdgs, setCheckedSdgs] = useState({});
  const [sourceOpen, setSourceOpen] = useState(true);
  const [piOpen, setPiOpen] = useState(true);
  const [schemesOpen, setSchemesOpen] = useState(true);
  const [topicsOpen, setTopicsOpen] = useState(true);
  const [sdgOpen, setSdgOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [filtersError, setFiltersError] = useState("");
  const [error, setError] = useState("");
  const [similarProjects, setSimilarProjects] = useState([]);
  const [similarProjectsLoading, setSimilarProjectsLoading] = useState(false);
  const [similarProjectsError, setSimilarProjectsError] = useState("");
  const selectedProjectId = selectedProject?.id;

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams();
      if (piSearch.trim()) params.set("investigatorSearch", piSearch.trim());
      if (schemeSearch.trim()) params.set("schemeSearch", schemeSearch.trim());
      const loadFilters = async () => {
        try {
          const response = await fetch(`${API_URL}/projects/filters?${params}`, { signal: controller.signal });
          if (!response.ok) throw new Error(`Server mengembalikan status ${response.status}.`);
          const result = await response.json();
          if (!Array.isArray(result.sources) || !Array.isArray(result.investigators) ||
              !Array.isArray(result.schemes) || !Array.isArray(result.topics)) {
            throw new Error("Format filter proyek tidak valid.");
          }
          setFilters(result);
          setFiltersError("");
        } catch (fetchError) {
          if (fetchError.name === "AbortError") return;
          console.error("Gagal mengambil filter proyek:", fetchError);
          setFiltersError("Filter proyek gagal dimuat.");
        }
      };

      loadFilters();
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [piSearch, schemeSearch]);

  const selectedSources = Object.keys(checkedSources).filter((value) => checkedSources[value]);
  const selectedPis = Object.keys(checkedPis).filter((value) => checkedPis[value]);
  const selectedSchemes = Object.keys(checkedSchemes).filter((value) => checkedSchemes[value]);
  const selectedTopics = Object.keys(checkedTopics).filter((value) => checkedTopics[value]);
  const selectedSdgs = Object.keys(checkedSdgs).filter((value) => checkedSdgs[value]);
  const selectedFilterKey = JSON.stringify({
    selectedSources,
    selectedPis,
    selectedSchemes,
    selectedTopics,
    selectedSdgs,
  });

  useEffect(() => {
    const controller = new AbortController();
    const {
      selectedSources: sourceFilters,
      selectedPis: investigatorFilters,
      selectedSchemes: schemeFilters,
      selectedTopics: topicFilters,
      selectedSdgs: sdgFilters,
    } = JSON.parse(selectedFilterKey);
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PROJECTS_PER_PAGE),
        sortBy,
      });
      if (researcherId) params.set("researcherId", researcherId);
      if (query.trim()) params.set("search", query.trim());
      if (/^\d{4}$/.test(String(yearStart))) params.set("yearStart", String(yearStart));
      if (/^\d{4}$/.test(String(yearEnd))) params.set("yearEnd", String(yearEnd));
      sourceFilters.forEach((value) => params.append("type", value));
      investigatorFilters.forEach((value) => params.append("leader", value));
      schemeFilters.forEach((value) => params.append("scheme", value));
      topicFilters.forEach((value) => params.append("topic", value));
      sdgFilters.forEach((value) => params.append("sdg", value));

      try {
        const response = await fetch(`${API_URL}/projects?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Server mengembalikan status ${response.status}.`);
        const result = await response.json();
        if (!Array.isArray(result.data) || !result.pagination) {
          throw new Error("Format daftar proyek tidak valid.");
        }
        setProjects(result.data.map(mapProject));
        setTotal(Number(result.pagination.total) || 0);
        setTotalPages(Math.max(1, Number(result.pagination.total_pages) || 1));
        setError("");
      } catch (fetchError) {
        if (fetchError.name === "AbortError") return;
        console.error("Gagal mengambil daftar proyek:", fetchError);
        setProjects([]);
        setTotal(0);
        setTotalPages(1);
        setError("Data proyek gagal dimuat. Pastikan backend dan database tersedia.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [page, query, sortBy, yearStart, yearEnd, selectedFilterKey, researcherId]);

  const openProject = (project) => {
    setSelectedProject(project);
    setSimilarProjects([]);
    setSimilarProjectsLoading(true);
    setSimilarProjectsError("");
  };

  useEffect(() => {
    if (!selectedProjectId) return undefined;

    const controller = new AbortController();
    const loadSimilarProjects = async () => {
      try {
        const response = await fetch(
          `${API_URL}/projects/${encodeURIComponent(selectedProjectId)}/similar`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error(`Server mengembalikan status ${response.status}.`);
        const result = await response.json();
        if (!Array.isArray(result.data)) throw new Error("Format proyek serupa tidak valid.");
        setSimilarProjects(result.data.map(mapProject));
      } catch (fetchError) {
        if (fetchError.name === "AbortError") return;
        console.error("Gagal mengambil proyek serupa:", fetchError);
        setSimilarProjectsError("Proyek serupa gagal dimuat.");
      } finally {
        if (!controller.signal.aborted) setSimilarProjectsLoading(false);
      }
    };

    loadSimilarProjects();
    return () => controller.abort();
  }, [selectedProjectId]);

  const resetFilters = () => {
    const hasProjectFilters =
      selectedSources.length > 0 ||
      selectedPis.length > 0 ||
      selectedSchemes.length > 0 ||
      selectedTopics.length > 0 ||
      selectedSdgs.length > 0 ||
      query.trim() !== "" ||
      yearStart !== YEAR_MIN ||
      yearEnd !== YEAR_MAX ||
      page !== 1;
    if (hasProjectFilters) setLoading(true);
    setCheckedSources({});
    setCheckedPis({});
    setCheckedSchemes({});
    setCheckedTopics({});
    setCheckedSdgs({});
    setPiSearch("");
    setSchemeSearch("");
    setTopicSearch("");
    setQuery("");
    setYearStart(YEAR_MIN);
    setYearEnd(YEAR_MAX);
    setExpandedFilters({});
    setPage(1);
  };

  const toggle = (setter, key) => {
    setLoading(true);
    setter((previous) => ({ ...previous, [key]: !previous[key] }));
    setPage(1);
  };

  const filteredPis = filters.investigators.filter((person) =>
    person.name.toLowerCase().includes(piSearch.trim().toLowerCase())
  );
  const filteredSchemes = filters.schemes.filter((scheme) =>
    scheme.name.toLowerCase().includes(schemeSearch.trim().toLowerCase())
  );
  const filteredTopics = filters.topics.filter((topic) =>
    topic.name.toLowerCase().includes(topicSearch.trim().toLowerCase())
  );
  const visibleOptions = (options, key) =>
    expandedFilters[key] ? options : options.slice(0, FILTER_INITIAL_COUNT);
  const renderShowMore = (options, key) => options.length > FILTER_INITIAL_COUNT && (
    <FilterLink
      onClick={() => setExpandedFilters((expanded) => ({ ...expanded, [key]: !expanded[key] }))}
    >
      {expandedFilters[key] ? "Show Less" : "Show More"}
    </FilterLink>
  );

  const firstItem = total === 0 ? 0 : (page - 1) * PROJECTS_PER_PAGE + 1;
  const lastItem = Math.min(page * PROJECTS_PER_PAGE, total);
  const selectedSourceCount = selectedSources.length;

  return (
    <div className="page-root">
      <SearchBar
        value={query}
        onChange={(value) => { setLoading(true); setQuery(value); setPage(1); }}
        onSubmit={() => { if (page !== 1) setLoading(true); setPage(1); }}
        placeholder="Search projects by title, PI name, or scheme..."
      />

      <div className="page-container page-body">
        <FilterSidebar sticky onReset={resetFilters}>
          <ProjectTimeline
            yearStart={yearStart}
            yearEnd={yearEnd}
            setYearStart={(value) => {
              if (value !== yearStart || page !== 1) setLoading(true);
              setYearStart(value);
              setPage(1);
            }}
            setYearEnd={(value) => {
              if (value !== yearEnd || page !== 1) setLoading(true);
              setYearEnd(value);
              setPage(1);
            }}
            onApply={() => { if (page !== 1) setLoading(true); setPage(1); }}
          />

          <FilterSection
            title={
              <span className="flex items-center gap-2">
                Data Source
                {selectedSourceCount > 0 && (
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      background: "var(--color-navy)",
                      color: "#fff",
                      padding: "1px 7px",
                      borderRadius: "999px",
                    }}
                  >
                    {selectedSourceCount} selected
                  </span>
                )}
              </span>
            }
            open={sourceOpen}
            onToggle={() => setSourceOpen((value) => !value)}
          >
            <div className="filter-list pr-1">
              {visibleOptions(filters.sources, "source").map((source) => (
                <FilterCheckRow
                  key={source.value}
                  id={`source-${source.value}`}
                  label={source.name}
                  count={Number(source.count)}
                  checked={!!checkedSources[source.value]}
                  onChange={() => toggle(setCheckedSources, source.value)}
                />
              ))}
            </div>
            {renderShowMore(filters.sources, "source")}
          </FilterSection>

          <FilterSection title="Principal Investigator (PI)" open={piOpen} onToggle={() => setPiOpen((value) => !value)}>
            <FilterSearch value={piSearch} onChange={setPiSearch} placeholder="Search investigator..." />
            <div className="filter-list pr-1">
              {visibleOptions(filteredPis, "pi").map((person) => (
                <FilterCheckRow
                  key={person.name}
                  id={`pi-${person.name}`}
                  label={person.name}
                  count={Number(person.count)}
                  checked={!!checkedPis[person.name]}
                  onChange={() => toggle(setCheckedPis, person.name)}
                />
              ))}
            </div>
            {renderShowMore(filteredPis, "pi")}
          </FilterSection>

          <FilterSection title="Funding Schemes" open={schemesOpen} onToggle={() => setSchemesOpen((value) => !value)}>
            <FilterSearch value={schemeSearch} onChange={setSchemeSearch} placeholder="Search funding scheme..." />
            <div className="filter-list pr-1">
              {visibleOptions(filteredSchemes, "schemes").map((scheme) => (
                <FilterCheckRow
                  key={scheme.name}
                  id={`scheme-${scheme.name}`}
                  label={scheme.name}
                  count={Number(scheme.count)}
                  checked={!!checkedSchemes[scheme.name]}
                  onChange={() => toggle(setCheckedSchemes, scheme.name)}
                />
              ))}
            </div>
            {renderShowMore(filteredSchemes, "schemes")}
          </FilterSection>

          <FilterSection title="Topics" open={topicsOpen} onToggle={() => setTopicsOpen((value) => !value)}>
            <FilterSearch value={topicSearch} onChange={setTopicSearch} placeholder="Search topics..." />
            <div className="filter-list pr-1">
              {visibleOptions(filteredTopics, "topics").map((topic) => (
                <FilterCheckRow
                  key={topic.name}
                  id={`topic-${topic.name}`}
                  label={topic.name}
                  count={Number(topic.count)}
                  checked={!!checkedTopics[topic.name]}
                  onChange={() => toggle(setCheckedTopics, topic.name)}
                />
              ))}
              {filteredTopics.length === 0 && (
                <p className="px-1 py-1 text-xs text-gray-500">No topics found.</p>
              )}
            </div>
            {renderShowMore(filteredTopics, "topics")}
          </FilterSection>

          <FilterSection
            title={
              <span className="flex items-center gap-2">
                SDG
                {selectedSdgs.length > 0 && (
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      background: "var(--color-navy)",
                      color: "#fff",
                      padding: "1px 7px",
                      borderRadius: "999px",
                    }}
                  >
                    {selectedSdgs.length} selected
                  </span>
                )}
              </span>
            }
            open={sdgOpen}
            onToggle={() => setSdgOpen((value) => !value)}
          >
            <div className="filter-list pr-1">
              {visibleOptions(SDG_GOALS, "sdg").map((goal, index) => {
                const sdgNumber = index + 1;
                return (
                  <FilterCheckRow
                    key={goal}
                    id={`project-sdg-${sdgNumber}`}
                    label={goal}
                    checked={!!checkedSdgs[sdgNumber]}
                    onChange={() => toggle(setCheckedSdgs, sdgNumber)}
                  />
                );
              })}
            </div>
            {renderShowMore(SDG_GOALS, "sdg")}
          </FilterSection>
        </FilterSidebar>

        <div className="page-main">
          {!loading && (
            <Pagination
              compact
              current={page}
              total={totalPages}
              perPage={PROJECTS_PER_PAGE}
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
              Now showing{" "}
              <strong>{firstItem} – {lastItem}</strong> of{" "}
              <strong>{total.toLocaleString()}</strong> research and community service records
              {query && (
                <span className="text-gray-400 font-normal">
                  {" "}for "<em>{query}</em>"
                </span>
              )}
            </p>
            <div className="pub-results-controls">
              <div className="pub-sort">
                <label className="pub-sort__label" htmlFor="projects-sort">Sort by:</label>
                <div className="pub-sort__wrap">
                  <select
                    id="projects-sort"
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
          {loading && <p className="py-4 text-sm text-gray-500">Loading project records...</p>}

          {!loading && !error && projects.length > 0 && (
            <div className="flex flex-col gap-4">
              {projects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onOpen={() => openProject(project)}
                />
              ))}
            </div>
          )}

          {!loading && !error && projects.length === 0 && (
            <div className="py-16 text-center text-gray-400">
              <p className="text-4xl mb-3">🔍</p>
              <p className="font-semibold" style={{ color: "var(--color-navy)" }}>
                {researcherId ? "No project records match this profile and the current filters." : "No project records found"}
              </p>
              <p className="text-sm mt-1">
                {researcherId ? "Clear the search or selected filters to broaden the results." : "Try a different keyword or reset the filters."}
              </p>
            </div>
          )}

          <Pagination
            current={page}
            total={totalPages}
            perPage={PROJECTS_PER_PAGE}
            unitLabel="records"
            totalResults={total}
            onChange={(nextPage) => {
              if (nextPage !== page) setLoading(true);
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
      </div>

      {selectedProject && (
        <ProjectModal
          project={selectedProject}
          onClose={() => setSelectedProject(null)}
          similarProjects={similarProjects}
          similarProjectsLoading={similarProjectsLoading}
          similarProjectsError={similarProjectsError}
          onSelectSimilarProject={openProject}
        />
      )}
    </div>
  );
}
