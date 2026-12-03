export const facultyOptions = [
  "FKIP",
  "FH",
  "FEB",
  "FISIP",
  "FP",
  "FMIPA",
  "FT",
  "FKIK",
];

export const rankOptions = [
  "Asisten Ahli (Assistant Professor)",
  "Lektor (Lecturer)",
  "Lektor Kepala (Associate Professor)",
  "Full Professor (Guru Besar)",
];

export const createProfileFields = [
  { key: "name",  label: "Full Name & Academic Titles",  mono: false, required: true,  placeholder: "Contoh: Dr. Nama Dosen, M.Kom." },
  { key: "nidn",  label: "Employee / Faculty ID (NIDN)", mono: true,  required: true,  placeholder: "00xxxxxxxx" },
  { key: "email", label: "Official University Email",    mono: false, required: true,  placeholder: "nama@unib.ac.id" },
];

export const createExternalIds = [
  { key: "orcid",   label: "ORCID ID",          placeholder: "0000-0000-0000-0000" },
  { key: "scopus",  label: "Scopus Author ID",  placeholder: "Scopus Author ID" },
  { key: "scholar", label: "Google Scholar ID", placeholder: "Google Scholar ID" },
];

export const sdgGoalOptions = [
  { num: "01", label: "No Poverty",                            color: "#e11d48" },
  { num: "03", label: "Good Health & Well-being",              color: "#16a34a" },
  { num: "04", label: "Quality Education",                     color: "#e11d48" },
  { num: "06", label: "Clean Water & Sanitation",              color: "#2563eb" },
  { num: "07", label: "Affordable & Clean Energy",             color: "#f59e0b" },
  { num: "09", label: "Industry, Innovation & Infrastructure", color: "#ea580c" },
  { num: "11", label: "Sustainable Cities & Communities",      color: "#16a34a" },
  { num: "13", label: "Climate Action",                        color: "#16a34a" },
];
