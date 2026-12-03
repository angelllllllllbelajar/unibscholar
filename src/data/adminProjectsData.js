export const PROJECT_SCHEME_OPTIONS = ["Kemdiktisaintek", "LPDP", "PNBP/BLU UNIB"];

export const PROJECT_TOPIC_FORM_OPTIONS = [
  "Agriculture & Food Science",
  "Coastal & Marine Resources",
  "Community Empowerment",
  "Disaster Risk Reduction & Mitigation",
  "Education & Learning",
  "Environment & Forestry",
  "Health & Nutrition",
  "Renewable Energy & Engineering",
  "Technology & Information Systems",
];

export const PROJECT_FISCAL_YEAR_OPTIONS = [
  "2026 (Active Fiscal Year)",
  "2025",
  "2024",
  "2023",
];

export const PROJECT_SCHEME_FORM_OPTIONS = [
  "Penelitian Fundamental Unib",
  "Penelitian Terapan (PT-Unib)",
  "PNBP/BLU UNIB",
  "PKDN-Unib",
  "Kemdiktisaintek",
  "LPDP RISPRO",
];

export const UNIB_FACULTY_FULL_OPTIONS = [
  "Faculty of Teacher Training & Education (FKIP)",
  "Faculty of Law (FH)",
  "Faculty of Economics & Business (FEB)",
  "Faculty of Social & Political Sciences (FISIP)",
  "Faculty of Agriculture (FP)",
  "Faculty of Mathematics & Natural Sciences (FMIPA)",
  "Faculty of Engineering (FT)",
  "Faculty of Medicine & Health Sciences (FKIK)",
];

export const PROJECT_STATUS_FORM_OPTIONS = [
  "Pending Institutional Review",
  "Ongoing",
  "Completed",
];

export const facultyAbbrev = (value) => {
  const match = value.match(/\(([^)]+)\)\s*$/);
  return match ? match[1] : value.trim();
};

export const facultyFullName = (abbrev) =>
  UNIB_FACULTY_FULL_OPTIONS.find((option) => option.endsWith(`(${abbrev})`)) ?? abbrev;
