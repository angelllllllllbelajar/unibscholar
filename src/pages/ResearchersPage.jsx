import React, { useState, useEffect, useMemo } from "react";
import SearchBar from "../components/shared/SearchBar";
import {
  FilterSidebar,
  FilterSection,
  FilterCheckRow,
  FilterSearch,
  FilterLink,
} from "../components/shared/FilterSidebar";
import ResearcherCard from "../components/researchers/ResearcherCard";
import Pagination from "../components/publications/Pagination";
import { getResearcherHIndex } from "../utils/researcherMetrics";
import {
  sdgFilters,
  networks,
} from "../data/researchersData";
import "../styles/pages/researchers.css";

const FILTER_INITIAL_COUNT = 4;
const RESEARCHERS_PER_PAGE = 6;

const STATIC_FACULTIES = [
  "FKIK", "FT", "FMIPA", "FEB", "FKIP", "FH", "FISIP", "FP"
];

const RESEARCHER_TOPIC_RULES = [
  { pattern: /PENDIDIKAN|BIMBINGAN|BAHASA/, topic: "Education & Learning" },
  { pattern: /PETERNAKAN|PERIKANAN|KELAUTAN|TERNAK|PAKAN/, topic: "Fisheries & Animal Science" },
  { pattern: /NUTRISI|GIZI|KEDOKTERAN|FARMASI|KEPERAWATAN|KEBIDANAN|PSIKOLOGI|KESEHATAN/, topic: "Health & Nutrition" },
  { pattern: /PERTANIAN|AGRO|AGRIBISNIS|PROTEKSI TANAMAN|ILMU TANAH|PANGAN/, topic: "Agriculture & Food Science" },
  { pattern: /BENCANA|MITIGASI|BANJIR|LONGSOR|GEMPA|TSUNAMI|ERUPSI/, topic: "Disaster Risk Reduction & Mitigation" },
  { pattern: /KEHUTANAN|LINGKUNGAN|SUMBER DAYA ALAM/, topic: "Environment & Waste Management" },
  { pattern: /HUKUM|KENOTARIATAN|ADMINISTRASI PUBLIK|PEMERINTAHAN|KEBIJAKAN/, topic: "Law & Governance" },
  { pattern: /PARIWISATA|WISATA/, topic: "Tourism & Regional Development" },
  { pattern: /EKONOMI|MANAJEMEN|AKUNTANSI/, topic: "Economics & Entrepreneurship" },
  { pattern: /MATEMATIKA|STATISTIKA/, topic: "Mathematics & Statistics" },
  { pattern: /FISIKA|GEOFISIKA/, topic: "Physics & Earth Sciences" },
  { pattern: /INFORMATIKA|SISTEM INFORMASI|TEKNOLOGI INFORMASI|KOMPUTER/, topic: "Technology & Information Systems" },
  { pattern: /TEKNIK|SIPIL|ELEKTRO|MESIN|ARSITEKTUR/, topic: "Infrastructure & Engineering" },
  { pattern: /SOSIAL|POLITIK|KOMUNIKASI|SOSIOLOGI|JURNALISTIK|LINGUISTIK|SASTRA|PERPUSTAKAAN|SAINS INFORMASI/, topic: "Social, Cultural & Communication Studies" },
  { pattern: /BIOLOGI|KIMIA|LABORATORIUM/, topic: "Chemistry & Biotechnology" },
];

const FACULTY_TOPIC_MAP = {
  FKIK: "Health & Nutrition",
  FT: "Infrastructure & Engineering",
  FEB: "Economics & Entrepreneurship",
  FKIP: "Education & Learning",
  FH: "Law & Governance",
  FISIP: "Social, Cultural & Communication Studies",
  FP: "Agriculture & Food Science",
};

function getResearcherTopic(item, department, faculty) {
  const storedTopics = Array.isArray(item.topics)
    ? item.topics.map((topic) => typeof topic === "string" ? topic : topic?.name)
    : String(item.expertise || "").split(/[,;]/);
  const primaryStoredTopic = storedTopics.find((topic) => String(topic || "").trim());
  if (primaryStoredTopic) return String(primaryStoredTopic).trim();

  const departmentTopic = RESEARCHER_TOPIC_RULES.find((rule) => rule.pattern.test(department));
  if (!departmentTopic && faculty === "FMIPA") return "";
  return departmentTopic?.topic || FACULTY_TOPIC_MAP[faculty] || "Community Empowerment";
}

export default function ResearchersPage() {
  const [searchQuery, setSearchQuery]          = useState("");
  const [topicSearch, setTopicSearch]          = useState("");
  const [checkedFaculties, setCheckedFaculties] = useState({});
  const [checkedTopics, setCheckedTopics]      = useState({});
  const [checkedSdgs, setCheckedSdgs]          = useState({});
  const [checkedNetworks, setCheckedNetworks]  = useState({});
  const [checkedUniversities, setCheckedUniversities] = useState({});
  const [sortBy, setSortBy]                    = useState("Most Cited");
  const [currentPage, setCurrentPage]          = useState(1);
  const [expandedFilters, setExpandedFilters]  = useState({});

  const [facultyOpen, setFacultyOpen]   = useState(true);
  const [topicsOpen, setTopicsOpen]     = useState(true);
  const [sdgOpen, setSdgOpen]           = useState(true);
  const [networkOpen, setNetworkOpen]   = useState(true);

  const [researchers, setResearchers] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);

  // Fetch data peneliti beserta publikasi/topik riil dari backend
  useEffect(() => {
    const fetchResearchersFromBackend = async () => {
      setLoading(true);
      try {
        const response = await fetch("http://localhost:3000/researchers");
        if (!response.ok) {
          throw new Error("Gagal mengambil data dari server backend.");
        }
        const result = await response.json();
        const rawData = result.data || result || [];
        
        const formatted = rawData.map((item) => {
          const dept = (item.department || item.faculty_name || item.faculty || "").toUpperCase();
          let assignedFaculty = "";

          if (dept.includes("KEDOKTERAN") || dept.includes("FARMASI") || dept.includes("KEPERAWATAN") || dept.includes("KEBIDANAN") || dept.includes("PSIKOLOGI")) {
            assignedFaculty = "FKIK";
          } else if (dept.includes("TEKNIK") || dept.includes("SIPIL") || dept.includes("ELEKTRO") || dept.includes("MESIN") || dept.includes("INFORMATIKA") || dept.includes("SISTEM INFORMASI")) {
            assignedFaculty = "FT";
          } else if (dept.includes("MATEMATIKA") || dept.includes("BIOLOGI") || dept.includes("KIMIA") || dept.includes("FISIKA") || dept.includes("STATISTIKA")) {
            assignedFaculty = "FMIPA";
          } else if (dept.includes("EKONOMI") || dept.includes("MANAJEMEN") || dept.includes("AKUNTANSI")) {
            assignedFaculty = "FEB";
          } else if (dept.includes("PENDIDIKAN") || dept.includes("BIMBINGAN") || dept.includes("BAHASA")) {
            assignedFaculty = "FKIP";
          } else if (dept.includes("HUKUM")) {
            assignedFaculty = "FH";
          } else if (dept.includes("SOSIAL") || dept.includes("POLITIK") || dept.includes("KOMUNIKASI")) {
            assignedFaculty = "FISIP";
          } else if (dept.includes("PERTANIAN") || dept.includes("AGRO") || dept.includes("KEHUTANAN") || dept.includes("PETERNAKAN") || dept.includes("PROTEKSI TANAMAN") || dept.includes("AGRIBISNIS")) {
            assignedFaculty = "FP";
          } else {
            assignedFaculty = item.faculty_name || item.faculty || "Lainnya";
          }

          const primaryTopic = getResearcherTopic(item, dept, assignedFaculty);

          return {
            ...item,
            faculty_mapped: String(assignedFaculty).trim().toUpperCase(),
            topics_array: primaryTopic ? [primaryTopic] : [],
            sdg_numbers: Array.isArray(item.sdg_numbers) ? item.sdg_numbers.map(Number) : [],
          };
        });

        setResearchers(formatted);
        setLoading(false);
      } catch (err) {
        console.error("Error koneksi backend:", err);
        setError("Gagal terhubung ke backend port 3000. Pastikan server backend menyala!");
        setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      fetchResearchersFromBackend();
    }, 300);

    return () => clearTimeout(timer);
  }, []);

  const toggleCheck = (setter, id) => {
    setter((prev) => ({ ...prev, [id]: !prev[id] }));
    setCurrentPage(1);
  };

  const resetFilters = () => {
    setCheckedFaculties({});
    setCheckedTopics({});
    setCheckedSdgs({});
    setCheckedNetworks({});
    setCheckedUniversities({});
    setSearchQuery("");
    setTopicSearch("");
    setSortBy("Most Cited");
    setExpandedFilters({});
    setCurrentPage(1);
  };

  // 1. Hitung jumlah data per Fakultas secara dinamis
  const facultyCounts = useMemo(() => {
    const counts = {};
    STATIC_FACULTIES.forEach(f => {
      counts[f] = researchers.filter(r => r.faculty_mapped === f).length;
    });
    return counts;
  }, [researchers]);

  // 2. Ekstrak daftar Topics ilmiah secara dinamis dari database peneliti
  const dynamicTopics = useMemo(() => {
    const counts = {};
    researchers.forEach(r => {
      if (r.topics_array && Array.isArray(r.topics_array)) {
        r.topics_array.forEach(topic => {
          const cleanTopic = String(topic).trim();
          if (cleanTopic && cleanTopic.length > 2) {
            counts[cleanTopic] = (counts[cleanTopic] || 0) + 1;
          }
        });
      }
    });

    return Object.keys(counts)
      .map(name => ({ name, count: counts[name] }))
      .sort((a, b) => b.count - a.count);
  }, [researchers]);
  const filteredTopics = dynamicTopics.filter((topic) =>
    topic.name.toLowerCase().includes(topicSearch.toLowerCase())
  );
  const renderShowMore = (optionCount, key) => optionCount > FILTER_INITIAL_COUNT && (
    <FilterLink
      onClick={() => setExpandedFilters((expanded) => ({ ...expanded, [key]: !expanded[key] }))}
    >
      {expandedFilters[key] ? "Show Less" : "Show More"}
    </FilterLink>
  );
  const visibleOptions = (options, key) =>
    expandedFilters[key] ? options : options.slice(0, FILTER_INITIAL_COUNT);

  // 3. Hitung jumlah data per SDG secara dinamis
  const sdgCounts = useMemo(() => {
    const counts = {};
    sdgFilters.forEach(s => {
      const sdgNumber = Number(String(s.id).replace(/^sdg/, ""));
      counts[s.id] = researchers.filter((researcher) =>
        Array.isArray(researcher.sdg_numbers) &&
        researcher.sdg_numbers.some((number) => Number(number) === sdgNumber)
      ).length;
    });
    return counts;
  }, [researchers]);

  // 4. Logika Filter Aktif: Menyaring peneliti berdasarkan Fakultas & Topik Ilmiah yang dicentang
  const filteredResearchers = useMemo(() => {
    const activeFaculties = Object.keys(checkedFaculties).filter(k => checkedFaculties[k]);
    const activeTopics = Object.keys(checkedTopics).filter(k => checkedTopics[k]);
    const activeSdgs = Object.keys(checkedSdgs).filter(k => checkedSdgs[k]);

    const selectedSdgNumbers = activeSdgs
      .map((id) => Number(String(id).replace(/^sdg/, "")))
      .filter((number) => Number.isInteger(number) && number >= 1 && number <= 17);
    const normalizedSearch = searchQuery.trim().toLocaleLowerCase("id");

    const result = researchers.filter((r) => {
      if (normalizedSearch) {
        const searchableText = `${r.full_name || r.name || ""} ${r.sinta_id || ""}`.toLocaleLowerCase("id");
        if (!searchableText.includes(normalizedSearch)) return false;
      }

      // Filter Fakultas
      if (activeFaculties.length > 0) {
        const isMatchFaculty = activeFaculties.some(fac => 
          r.faculty_mapped === fac.toUpperCase()
        );
        if (!isMatchFaculty) return false;
      }

      // Filter Topics Ilmiah (Pencocokan akurat dengan topik yang dicentang)
      if (activeTopics.length > 0) {
        const rTopics = r.topics_array || [];
        const isMatchTopic = activeTopics.some(activeTop => 
          rTopics.some(t => t.toLowerCase() === activeTop.toLowerCase())
        );
        if (!isMatchTopic) return false;
      }

      // Filter SDGs
      if (selectedSdgNumbers.length > 0) {
        const researcherSdgs = Array.isArray(r.sdg_numbers) ? r.sdg_numbers : [];
        if (!researcherSdgs.some((number) => selectedSdgNumbers.includes(Number(number)))) return false;
      }

      return true;
    });

    return result.sort((a, b) => {
      if (sortBy === "Most Cited") {
        const cA = Number(a.citations_count) || 0;
        const cB = Number(b.citations_count) || 0;
        return cB - cA;
      } else if (sortBy === "Alphabetical") {
        const nameA = String(a.full_name || a.name || "").trim();
        const nameB = String(b.full_name || b.name || "").trim();
        return nameA.localeCompare(nameB, "id", { sensitivity: "base" });
      } else if (sortBy === "H-Index") {
        const hIndexDifference = getResearcherHIndex(b) - getResearcherHIndex(a);
        if (hIndexDifference !== 0) return hIndexDifference;
        return (a.full_name || a.name || "").localeCompare(b.full_name || b.name || "");
      }
      return 0;
    });
  }, [researchers, searchQuery, checkedFaculties, checkedTopics, checkedSdgs, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredResearchers.length / RESEARCHERS_PER_PAGE));
  const visibleResearchers = filteredResearchers.slice(
    (currentPage - 1) * RESEARCHERS_PER_PAGE,
    currentPage * RESEARCHERS_PER_PAGE
  );

  return (
    <div className="page-root">
      <SearchBar
        value={searchQuery}
        onChange={(value) => { setSearchQuery(value); setCurrentPage(1); }}
        onSubmit={() => setCurrentPage(1)}
        placeholder="Cari nama peneliti atau SINTA ID..."
      />

      {!loading && !error && filteredResearchers.length > 0 && (
        <div className="page-container researchers-pagination-top">
          <Pagination
            current={currentPage}
            total={totalPages}
            perPage={RESEARCHERS_PER_PAGE}
            totalResults={filteredResearchers.length}
            unitLabel="researchers"
            onChange={setCurrentPage}
          />
        </div>
      )}

      <div className="page-container page-body">
        <FilterSidebar sticky onReset={resetFilters}>
          {/* FILTER: FACULTY */}
          <FilterSection title="Faculty" open={facultyOpen} onToggle={() => setFacultyOpen((v) => !v)}>
            <div className="filter-list pr-1">
              {visibleOptions(STATIC_FACULTIES, "faculty").map((facName) => (
                <FilterCheckRow
                  key={facName}
                  id={`faculty-${facName}`}
                  label={facName}
                  count={facultyCounts[facName] || 0}
                  checked={!!checkedFaculties[facName]}
                  onChange={() => toggleCheck(setCheckedFaculties, facName)}
                />
              ))}
            </div>
            {renderShowMore(STATIC_FACULTIES.length, "faculty")}
          </FilterSection>

          {/* FILTER: TOPICS (Gaya ITB Scholar dari Database) */}
          <FilterSection title="Topics" open={topicsOpen} onToggle={() => setTopicsOpen((v) => !v)}>
            <FilterSearch value={topicSearch} onChange={setTopicSearch} />
            <div className="filter-list pr-1">
              {dynamicTopics.length > 0 ? (
                visibleOptions(filteredTopics, "topics").map((t) => (
                    <FilterCheckRow
                      key={t.name}
                      id={`topic-${t.name}`}
                      label={t.name}
                      count={t.count}
                      checked={!!checkedTopics[t.name]}
                      onChange={() => toggleCheck(setCheckedTopics, t.name)}
                    />
                  ))
              ) : (
                <p className="text-xs text-gray-400 p-2">Tidak ada topik ditemukan</p>
              )}
            </div>
            {renderShowMore(filteredTopics.length, "topics")}
          </FilterSection>

          {/* FILTER: SDG */}
          <FilterSection title="SDG" open={sdgOpen} onToggle={() => setSdgOpen((v) => !v)}>
            <div className="filter-list pr-1">
              {visibleOptions(sdgFilters, "sdg").map((s) => (
                <FilterCheckRow
                  key={s.id}
                  id={`sdg-${s.id}`}
                  label={s.label}
                  count={sdgCounts[s.id] || 0}
                  checked={!!checkedSdgs[s.id]}
                  onChange={() => toggleCheck(setCheckedSdgs, s.id)}
                />
              ))}
            </div>
            {renderShowMore(sdgFilters.length, "sdg")}
          </FilterSection>

          <FilterSection title="Network" open={networkOpen} onToggle={() => setNetworkOpen((v) => !v)}>
            <div className="filter-list pr-1">
              {networks.map((n) => (
                <div key={n.id}>
                  <FilterCheckRow
                    key={n.id}
                    id={`network-${n.id}`}
                    label={n.label}
                    count={n.count}
                    checked={!!checkedNetworks[n.id]}
                    onChange={() => toggleCheck(setCheckedNetworks, n.id)}
                  />
                  {checkedNetworks[n.id] && (
                    <>
                      <div className="filter-sublist">
                        {visibleOptions(n.universities, `network-${n.id}`).map((u) => (
                          <FilterCheckRow
                            key={u.id}
                            id={`uni-${u.id}`}
                            label={u.label}
                            count={u.count}
                            checked={!!checkedUniversities[u.id]}
                            onChange={() => toggleCheck(setCheckedUniversities, u.id)}
                          />
                        ))}
                      </div>
                      {renderShowMore(n.universities, `network-${n.id}`)}
                    </>
                  )}
                </div>
              ))}
            </div>
          </FilterSection>
        </FilterSidebar>

        <div className="page-main">
          <div className="results-header">
            <p className="results-header__text">
              Menampilkan data dari <strong>Database MySQL</strong> (Total: <strong>{filteredResearchers.length}</strong> data termuat)
            </p>
            <div className="results-header__sort">
              <label htmlFor="researchers-sort">Sort by:</label>
              <select
                id="researchers-sort"
                value={sortBy}
                onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}
                className="sort-select"
              >
                <option value="Most Cited">Most Cited</option>
                <option value="Alphabetical">Alphabetical</option>
                <option value="H-Index">H-Index</option>
              </select>
            </div>
          </div>

          {loading && <p style={{ padding: '20px', fontStyle: 'italic' }}>Memuat data dari server backend...</p>}
          {error && <p style={{ padding: '20px', color: 'red', fontWeight: 'bold' }}>{error}</p>}

          {!loading && !error && (
            <div className="researcher-grid">
              {filteredResearchers.length > 0 ? (
                visibleResearchers.map((r) => (
                  <ResearcherCard key={r.id || r.sinta_id} researcher={r} />
                ))
              ) : (
                <p style={{ padding: '20px' }}>Tidak ada peneliti yang ditemukan untuk filter tersebut.</p>
              )}
            </div>
          )}

          {!loading && !error && filteredResearchers.length > 0 && (
            <Pagination
              current={currentPage}
              total={totalPages}
              perPage={RESEARCHERS_PER_PAGE}
              totalResults={filteredResearchers.length}
              unitLabel="researchers"
              onChange={setCurrentPage}
            />
          )}
        </div>
      </div>
    </div>
  );
}