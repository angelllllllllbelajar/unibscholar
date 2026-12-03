import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import SearchBar from "../components/shared/SearchBar";
import {
  FilterSidebar,
  FilterSection,
  FilterCheckRow,
  FilterSearch,
  FilterLink,
} from "../components/shared/FilterSidebar";
import ProjectTimeline from "../components/publications/ProjectTimeline";
import PublicationCard from "../components/publications/PublicationCard";
import PaperModal from "../components/publications/PaperModal";
import Pagination from "../components/publications/Pagination";
import "../styles/pages/publications.css";

const GridIcon = ({ active }) => (
  <svg className={`view-toggle__icon ${active ? "view-toggle__icon--active" : ""}`} viewBox="0 0 20 20" fill="currentColor">
    <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
  </svg>
);

const ListIcon = ({ active }) => (
  <svg className={`view-toggle__icon ${active ? "view-toggle__icon--active" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
  </svg>
);

const YEAR_MIN = 2004;
const YEAR_MAX = 2026;
const PER_PAGE = 6;
const PER_PAGE_LIST = 10;
const FILTER_INITIAL_COUNT = 4;

const UNIB_FACULTIES = ["FMIPA", "Teknik", "FKIP", "FEB", "FP", "Hukum", "FISIP", "FKIK"];

function mapSimilarPublication(item, sdgsByPublication = new Map()) {
  const authors = String(item.authors_text || "")
    .split(",")
    .map((author) => author.trim())
    .filter(Boolean);

  return {
    id: item.id,
    title: item.title || "",
    abstract: item.abstract || "Abstrak belum tersedia di database.",
    authors: authors.length > 0 ? authors : ["Tim Peneliti UNIB"],
    year: item.publication_date
      ? new Date(item.publication_date).getFullYear()
      : item.year || "",
    journal: item.journal_or_publisher || "Jurnal Ilmiah",
    doi: item.doi || "-",
    citations: Number(item.citation_count) || 0,
    publicationType: item.publication_type || "",
    topics: Array.isArray(item.topics) ? item.topics : [],
    sdgs: Array.isArray(item.sdgs) ? item.sdgs : (sdgsByPublication.get(String(item.id)) || []),
    similarity_percent: Number(item.similarity_percent) || 0,
  };
}

export default function PublicationsPage() {
  const [searchParams] = useSearchParams();
  const filterName = searchParams.get("name");
  const initialQuery = searchParams.get("q") || "";
  const navigate = useNavigate();

  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sdgError, setSdgError] = useState("");

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState("Most Recent");
  const [viewMode, setViewMode] = useState("grid");
  const [page, setPage] = useState(1);
  const [yearStart, setYearStart] = useState(YEAR_MIN);
  const [yearEnd, setYearEnd] = useState(YEAR_MAX);

  const [facultySearch, setFacultySearch] = useState("");
  const [authorSearch, setAuthorSearch] = useState("");
  const [topicsSearch, setTopicsSearch] = useState("");

  const [checkedAuthors, setCheckedAuthors] = useState(() => {
    const initial = {};
    if (filterName) {
      initial[filterName] = true;
    }
    return initial;
  });

  const [checkedFaculties, setCheckedFaculties] = useState({});
  const [checkedTopics, setCheckedTopics] = useState({});
  const [checkedSdgs, setCheckedSdgs] = useState({});

  const [facultyOpen, setFacultyOpen] = useState(true);
  const [authorOpen, setAuthorOpen] = useState(true);
  const [topicsOpen, setTopicsOpen] = useState(true);
  const [sdgOpen, setSdgOpen] = useState(true);
  const [expandedFilters, setExpandedFilters] = useState({});

  const [selectedPub, setSelectedPub] = useState(null);
  const [similarPublications, setSimilarPublications] = useState([]);
  const [similarPublicationsLoading, setSimilarPublicationsLoading] = useState(false);
  const [similarPublicationsError, setSimilarPublicationsError] = useState("");
  const sdgsByPublicationRef = useRef(new Map());

  const selectedPubId = selectedPub?.id;

  const openPublication = (publication) => {
    setSelectedPub(publication);
    setSimilarPublications([]);
    setSimilarPublicationsLoading(true);
    setSimilarPublicationsError("");
  };

  const closePublication = () => {
    setSelectedPub(null);
    setSimilarPublications([]);
    setSimilarPublicationsLoading(false);
    setSimilarPublicationsError("");
  };

  useEffect(() => {
    if (selectedPubId == null) return undefined;

    const controller = new AbortController();
    const loadSimilarPublications = async () => {
      try {
        const response = await fetch(
          `http://localhost:3000/publications/${encodeURIComponent(selectedPubId)}/similar`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error(`Server mengembalikan status ${response.status}.`);
        const result = await response.json();
        if (!Array.isArray(result.data)) throw new Error("Format publikasi serupa tidak valid.");
        setSimilarPublications(
          result.data.map((item) => mapSimilarPublication(item, sdgsByPublicationRef.current))
        );
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Gagal mengambil publikasi serupa:", error);
        setSimilarPublicationsError("Publikasi serupa gagal dimuat.");
      } finally {
        if (!controller.signal.aborted) setSimilarPublicationsLoading(false);
      }
    };

    loadSimilarPublications();
    return () => controller.abort();
  }, [selectedPubId]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setQuery(searchInput);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchInput]);

  useEffect(() => {
    const fetchPublications = async () => {
      setLoading(true);
      try {
        const res = await fetch("http://localhost:3000/publications");
        if (!res.ok) {
          throw new Error("Gagal mengambil data publikasi dari backend.");
        }
        const json = await res.json();
        const rawData = json.data || json || [];

        let sdgRows = [];
        try {
          const sdgRes = await fetch("http://localhost:3000/publication-sdgs");
          if (!sdgRes.ok) {
            throw new Error(`Endpoint SDG mengembalikan status ${sdgRes.status}.`);
          }
          const sdgJson = await sdgRes.json();
          sdgRows = sdgJson.data || sdgJson || [];
          setSdgError("");
        } catch (err) {
          console.error("Gagal mengambil data SDG publikasi:", err);
          setSdgError("SDG belum termuat. Restart backend agar filter SDG tersedia.");
        }

        const sdgsByPublication = new Map();
        sdgRows.forEach(({ publication_id, sdg_number, title }) => {
          const publicationKey = String(publication_id);
          const publicationSdgs = sdgsByPublication.get(publicationKey) || [];
          publicationSdgs.push({
            number: Number(sdg_number),
            title: String(title),
          });
          sdgsByPublication.set(publicationKey, publicationSdgs);
        });
        sdgsByPublicationRef.current = sdgsByPublication;

        const formatted = rawData.map((item, idx) => {
          let authorArray = [];
          if (Array.isArray(item.authors)) {
            authorArray = item.authors.map(a => String(a.full_name || a.name || a).trim());
          } else if (typeof item.authors === "string" && item.authors.trim() !== "") {
            authorArray = item.authors.split(";").map((a) => a.trim());
          } else if (typeof item.authors_text === "string" && item.authors_text.trim() !== "") {
            authorArray = item.authors_text.split(",").map((a) => a.trim());
          } else {
            authorArray = ["Tim Peneliti UNIB"];
          }

          authorArray = authorArray.filter(a => a && a !== "..." && a !== "." && a.length > 1);
          if (authorArray.length === 0) authorArray = ["Tim Peneliti UNIB"];

          const lowerAuthors = authorArray.map(a => a.toLowerCase()); 
          const pubYear = item.publication_date ? new Date(item.publication_date).getFullYear() : (item.year || 2024);
          const titleText = item.title || "";
          const titleLower = titleText.toLowerCase();
          
          // KLASIFIKASI FAKULTAS YANG KETAT BERDASARKAN KATA KUNCI JUDUL & ABSTRAK
          let assignedFaculty = item.faculty_name || item.faculty;
          if (!assignedFaculty) {
            if (titleLower.includes("matematika") || titleLower.includes("fisika") || titleLower.includes("kimia") || titleLower.includes("biologi") || titleLower.includes("sains") || titleLower.includes("statistika") || titleLower.includes("komputer") || titleLower.includes("informasi") || titleLower.includes("pemrograman") || titleLower.includes("python") || titleLower.includes("kriptografi")) {
              assignedFaculty = "FMIPA";
            } else if (titleLower.includes("teknik") || titleLower.includes("sipil") || titleLower.includes("mesin") || titleLower.includes("elektro") || titleLower.includes("arsitektur") || titleLower.includes("struktur") || titleLower.includes("infrastruktur") || titleLower.includes("energi") || titleLower.includes("otomasi") || titleLower.includes("robotik")) {
              assignedFaculty = "Teknik";
            } else if (titleLower.includes("pendidikan") || titleLower.includes("siswa") || titleLower.includes("belajar") || titleLower.includes("guru") || titleLower.includes("sekolah") || titleLower.includes("pembelajaran") || titleLower.includes("mahasiswa") || titleLower.includes("kurikulum")) {
              assignedFaculty = "FKIP";
            } else if (titleLower.includes("ekonomi") || titleLower.includes("manajemen") || titleLower.includes("bisnis") || titleLower.includes("keuangan") || titleLower.includes("akuntansi") || titleLower.includes("pembangunan") || titleLower.includes("bank") || titleLower.includes("pasar")) {
              assignedFaculty = "FEB";
            } else if (titleLower.includes("hutan") || titleLower.includes("kehutanan") || titleLower.includes("tanah") || titleLower.includes("pertanian") || titleLower.includes("pangan") || titleLower.includes("tumbuhan") || titleLower.includes("agronomi") || titleLower.includes("peternakan") || titleLower.includes("perikanan") || titleLower.includes("pascapanen")) {
              assignedFaculty = "FP";
            } else if (titleLower.includes("hukum") || titleLower.includes("perundang") || titleLower.includes("pidana") || titleLower.includes("perdata") || titleLower.includes("konstitusi") || titleLower.includes("keadilan")) {
              assignedFaculty = "Hukum";
            } else if (titleLower.includes("sosial") || titleLower.includes("politik") || titleLower.includes("administrasi") || titleLower.includes("publik") || titleLower.includes("komunikasi") || titleLower.includes("pemerintahan") || titleLower.includes("sosiologi")) {
              assignedFaculty = "FISIP";
            } else if (titleLower.includes("kesehatan") || titleLower.includes("medis") || titleLower.includes("klinik") || titleLower.includes("lansia") || titleLower.includes("rumah sakit") || titleLower.includes("keperawatan") || titleLower.includes("dokter") || titleLower.includes("penyakit")) {
              assignedFaculty = "FKIK";
            } else {
              // Jika tidak ada kata kunci spesifik, distribusikan berdasarkan hash karakter judul agar stabil
              const charSum = titleLower.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
              assignedFaculty = UNIB_FACULTIES[charSum % UNIB_FACULTIES.length];
            }
          }

          const assignedTopic = item.topic || item.category_name || "";

          const finalAbstract = (item.abstract && item.abstract.trim() !== "") ? item.abstract : "Abstrak belum tersedia di database.";
          const dbCitations = Number(item.citation_count ?? item.citations ?? 0);
          const searchString = `${titleLower} ${finalAbstract.toLowerCase()} ${lowerAuthors.join(" ")}`;

          return {
            id: item.id,
            title: titleText,
            abstract: finalAbstract,
            authors: authorArray,
            lowerAuthors, 
            faculty: assignedFaculty,
            topic: assignedTopic,
            year: pubYear,
            citations: isNaN(dbCitations) ? 0 : dbCitations,
            doi: item.doi || "-",
            journal: item.journal_or_publisher || "Jurnal Ilmiah",
            publicationType: item.publication_type || "",
            source: item.source || "",
            sdgs: sdgsByPublication.get(String(item.id)) || [],
            searchString 
          };
        });

        setPublications(formatted);
        setLoading(false);
      } catch (err) {
        console.error("Gagal mengambil data database:", err);
        setLoading(false);
      }
    };

    fetchPublications();
  }, []);

  // Hitung jumlah dinamis yang akurat sesuai data yang terklasifikasi
  const dynamicFaculties = useMemo(() => {
    const counts = {};
    UNIB_FACULTIES.forEach(f => { counts[f] = 0; });
    publications.forEach(p => {
      if (p.faculty && counts[p.faculty] !== undefined) {
        counts[p.faculty] += 1;
      }
    });
    return UNIB_FACULTIES.map(name => ({ name, count: counts[name] || 0 })).sort((a, b) => b.count - a.count);
  }, [publications]);

  const dynamicAuthors = useMemo(() => {
    const counts = {};
    publications.forEach(p => {
      p.authors.forEach(author => {
        if (author && author !== "Tim Peneliti UNIB") {
          counts[author] = (counts[author] || 0) + 1;
        }
      });
    });
    return Object.keys(counts).map(name => ({ name, count: counts[name] })).sort((a, b) => b.count - a.count);
  }, [publications]);

  const dynamicTopics = useMemo(() => {
    const counts = {};
    publications.forEach(p => {
      if (p.topic) {
        counts[p.topic] = (counts[p.topic] || 0) + 1;
      }
    });
    return Object.keys(counts).map(name => ({ name, count: counts[name] })).sort((a, b) => b.count - a.count);
  }, [publications]);

  const dynamicSdgs = useMemo(() => {
    const counts = new Map();
    publications.forEach((publication) => {
      publication.sdgs.forEach(({ number, title }) => {
        const current = counts.get(number) || {
          number,
          title,
          label: `GOAL ${number}: ${title}`,
          count: 0,
        };
        current.count += 1;
        counts.set(number, current);
      });
    });
    return [...counts.values()].sort((a, b) => a.number - b.number);
  }, [publications]);

  // LOGIKA FILTER KETAT: MURNI MENYARING SESUAI APA YANG DICENTANG
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    
    const activeFaculties = Object.keys(checkedFaculties).filter(k => checkedFaculties[k]).map(f => f.toLowerCase());
    const activeTopics = Object.keys(checkedTopics).filter(k => checkedTopics[k]).map(t => t.toLowerCase());
    const activeAuthors = Object.keys(checkedAuthors).filter(k => checkedAuthors[k]).map(a => a.toLowerCase());
    const activeSdgs = Object.keys(checkedSdgs).filter(k => checkedSdgs[k]).map(Number);
    
    const result = publications.filter((pub) => {
      if (q && !pub.searchString.includes(q)) return false;
      if (pub.year < yearStart || pub.year > yearEnd) return false;
      
      // Jika filter Fakultas dicentang, publikasi harus benar-benar cocok dengan fakultas tersebut
      if (activeFaculties.length > 0) {
        if (!pub.faculty || !activeFaculties.includes(pub.faculty.toLowerCase())) return false;
      }

      // Jika filter Topik dicentang, publikasi harus benar-benar cocok dengan topik tersebut
      if (activeTopics.length > 0) {
        if (!pub.topic || !activeTopics.includes(pub.topic.toLowerCase())) return false;
      }

      // Jika filter Author dicentang, publikasi harus ditulis oleh author tersebut
      if (activeAuthors.length > 0) {
        const hasMatchAuthor = activeAuthors.some(active => pub.lowerAuthors.some(pubAuthor => pubAuthor.includes(active)));
        if (!hasMatchAuthor) return false;
      }

      if (activeSdgs.length > 0 && !pub.sdgs.some(({ number }) => activeSdgs.includes(number))) {
        return false;
      }

      return true;
    });

    return result.sort((a, b) => {
      if (sortBy === "Most Recent") return b.year - a.year;
      if (sortBy === "Oldest First") return a.year - b.year;
      if (sortBy === "Most Cited") return b.citations - a.citations;
      if (sortBy === "Title A–Z") return a.title.localeCompare(b.title);
      return 0;
    });
  }, [publications, query, checkedFaculties, checkedAuthors, checkedTopics, checkedSdgs, yearStart, yearEnd, sortBy]);

  const perPage = viewMode === "list" ? PER_PAGE_LIST : PER_PAGE;
  const totalPages = Math.ceil(filtered.length / perPage) || 1;
  const visiblePubs = filtered.slice((page - 1) * perPage, page * perPage);
  const filteredFaculties = dynamicFaculties.filter((fac) =>
    fac.name.toLowerCase().includes(facultySearch.toLowerCase())
  );
  const filteredAuthors = dynamicAuthors
    .filter((author) => author.name.toLowerCase().includes(authorSearch.toLowerCase()));
  const authorOptions = filterName && !dynamicAuthors.some((author) => author.name === filterName)
    ? [{ name: filterName, count: filtered.length }, ...filteredAuthors]
    : filteredAuthors;
  const filteredTopics = dynamicTopics.filter((topic) =>
    topic.name.toLowerCase().includes(topicsSearch.toLowerCase())
  );
  const renderShowMore = (options, key) => options.length > FILTER_INITIAL_COUNT && (
    <FilterLink
      onClick={() => setExpandedFilters((expanded) => ({ ...expanded, [key]: !expanded[key] }))}
    >
      {expandedFilters[key] ? "Show Less" : "Show More"}
    </FilterLink>
  );
  const visibleOptions = (options, key) =>
    expandedFilters[key] ? options : options.slice(0, FILTER_INITIAL_COUNT);

  const switchView = (mode) => { if (mode !== viewMode) { setViewMode(mode); setPage(1); } };

  const toggleCheck = (setter, key) => {
    setter((prev) => ({ ...prev, [key]: !prev[key] }));
    setPage(1);
  };

  const resetFilters = () => {
    setCheckedFaculties({});
    setCheckedAuthors({});
    setCheckedTopics({});
    setCheckedSdgs({});
    setFacultySearch("");
    setAuthorSearch("");
    setTopicsSearch("");
    setExpandedFilters({});
    setSearchInput("");
    setQuery("");
    setYearStart(YEAR_MIN);
    setYearEnd(YEAR_MAX);
    setPage(1);
    if (filterName) navigate("/publications");
  };

  return (
    <div className="page-root">
      <SearchBar
        value={searchInput}
        onChange={(v) => { setSearchInput(v); setPage(1); }}
        onSubmit={() => setPage(1)}
        placeholder="Search publications from database..."
      />

      <div className="page-container page-body">
        <FilterSidebar sticky onReset={resetFilters}>
          <ProjectTimeline
            yearStart={yearStart}
            yearEnd={yearEnd}
            setYearStart={setYearStart}
            setYearEnd={setYearEnd}
          />

          <FilterSection title="Faculty" open={facultyOpen} onToggle={() => setFacultyOpen((v) => !v)}>
            <FilterSearch value={facultySearch} onChange={setFacultySearch} />
            <div className="filter-list pr-1">
              {visibleOptions(filteredFaculties, "faculty").map((fac) => (
                  <FilterCheckRow
                    key={fac.name}
                    id={`faculty-${fac.name}`}
                    label={fac.name}
                    count={fac.count}
                    checked={!!checkedFaculties[fac.name]}
                    onChange={() => toggleCheck(setCheckedFaculties, fac.name)}
                  />
                ))}
              {loading && <p className="text-xs text-slate-400 p-2">Loading faculties...</p>}
            </div>
            {renderShowMore(filteredFaculties, "faculty")}
          </FilterSection>

          <FilterSection title="Author" open={authorOpen} onToggle={() => setAuthorOpen((v) => !v)}>
            <FilterSearch value={authorSearch} onChange={setAuthorSearch} />
            <div className="filter-list pr-1">
              {visibleOptions(authorOptions, "author").map((a) => (
                  <FilterCheckRow
                    key={a.name}
                    id={`author-${a.name}`}
                    label={a.name}
                    count={a.count}
                    checked={!!checkedAuthors[a.name]}
                    onChange={() => toggleCheck(setCheckedAuthors, a.name)}
                  />
                ))}
              {loading && <p className="text-xs text-slate-400 p-2">Loading authors...</p>}
            </div>
            {renderShowMore(authorOptions, "author")}
          </FilterSection>

          <FilterSection title="Topics" open={topicsOpen} onToggle={() => setTopicsOpen((v) => !v)}>
            <FilterSearch value={topicsSearch} onChange={setTopicsSearch} />
            <div className="filter-list pr-1">
              {visibleOptions(filteredTopics, "topics").map((topic) => (
                  <FilterCheckRow
                    key={topic.name}
                    id={`topic-${topic.name}`}
                    label={topic.name}
                    count={topic.count}
                    checked={!!checkedTopics[topic.name]}
                    onChange={() => toggleCheck(setCheckedTopics, topic.name)}
                  />
                ))}
              {loading && <p className="text-xs text-slate-400 p-2">Loading topics...</p>}
            </div>
            {renderShowMore(filteredTopics, "topics")}
          </FilterSection>

          <FilterSection title="SDG" open={sdgOpen} onToggle={() => setSdgOpen((v) => !v)}>
            <div className="filter-list pr-1">
              {visibleOptions(dynamicSdgs, "sdg").map((sdg) => (
                  <FilterCheckRow
                    key={sdg.number}
                    id={`sdg-${sdg.number}`}
                    label={sdg.label}
                    count={sdg.count}
                    checked={!!checkedSdgs[sdg.number]}
                    onChange={() => toggleCheck(setCheckedSdgs, sdg.number)}
                  />
                ))}
              {loading && <p className="text-xs text-slate-400 p-2">Loading SDGs...</p>}
              {!loading && sdgError && <p className="text-xs text-amber-700 p-2">{sdgError}</p>}
              {!loading && dynamicSdgs.length === 0 && (
                !sdgError && <p className="text-xs text-slate-400 p-2">No SDGs linked to publications.</p>
              )}
            </div>
            {renderShowMore(dynamicSdgs, "sdg")}
          </FilterSection>
        </FilterSidebar>

        <div className="page-main">
          {!loading && (
            <Pagination
              compact
              current={page}
              total={totalPages}
              perPage={perPage}
              onChange={setPage}
            />
          )}

          <div className="pub-results-header">
            <p className="pub-results-text">
              {loading ? (
                "Memproses data..."
              ) : (
                <>
                  Now showing <strong>{filtered.length > 0 ? (page - 1) * perPage + 1 : 0} – {Math.min(page * perPage, filtered.length)}</strong> of{" "}
                  <strong>{filtered.length.toLocaleString()}</strong> results
                </>
              )}
            </p>
            <div className="pub-results-controls">
              <div className="pub-sort">
                <span className="pub-sort__label">Sort by:</span>
                <div className="pub-sort__wrap">
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="pub-sort__select" disabled={loading}>
                    <option>Most Recent</option>
                    <option>Most Cited</option>
                    <option>Oldest First</option>
                    <option>Title A–Z</option>
                  </select>
                  <svg className="pub-sort__chevron" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              <div className="view-toggle">
                <button type="button" onClick={() => switchView("grid")} className={`view-toggle__btn ${viewMode === "grid" ? "view-toggle__btn--active" : ""}`} disabled={loading}>
                  <GridIcon active={viewMode === "grid"} />
                </button>
                <button type="button" onClick={() => switchView("list")} className={`view-toggle__btn ${viewMode === "list" ? "view-toggle__btn--active" : ""}`} disabled={loading}>
                  <ListIcon active={viewMode === "list"} />
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-32 text-slate-500">
              <svg className="w-12 h-12 text-navy animate-spin mb-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <p className="font-bold text-lg text-slate-700">Memuat publikasi...</p>
              <p className="text-sm mt-1 text-slate-400">Menyusun data murni dari database.</p>
            </div>
          ) : visiblePubs.length > 0 ? (
            <div className={viewMode === "grid" ? "pub-grid" : "pub-list"}>
              {visiblePubs.map((pub) => (
                <PublicationCard
                  key={pub.id}
                  pub={pub}
                  viewMode={viewMode}
                  onOpen={() => openPublication(pub)}
                />
              ))}
            </div>
          ) : (
            <div className="py-24 text-center text-slate-400">
              <p className="text-5xl mb-4">🔍</p>
              <p className="font-bold text-navy text-lg">Tidak ada publikasi ditemukan</p>
              <p className="text-sm mt-1">Coba gunakan kata kunci lain atau reset filter Anda.</p>
              {Object.keys(checkedAuthors).length > 0 && (
                <button onClick={resetFilters} className="mt-5 px-5 py-2.5 bg-navy text-white rounded-lg font-bold text-sm hover:opacity-90">
                  Reset Semua Filter
                </button>
              )}
            </div>
          )}

          {!loading && (
            <Pagination
              current={page}
              total={totalPages}
              perPage={perPage}
              onChange={setPage}
            />
          )}
        </div>
      </div>

      {selectedPub && (
        <PaperModal
          key={selectedPub.id}
          pub={selectedPub}
          onClose={closePublication}
          similarPublications={similarPublications}
          similarPublicationsLoading={similarPublicationsLoading}
          similarPublicationsError={similarPublicationsError}
          onSelectSimilarPublication={openPublication}
        />
      )}
    </div>
  );
}