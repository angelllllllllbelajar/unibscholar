export const sdgFilters = [
  { id: "sdg1",  label: "GOAL 1: No Poverty" },
  { id: "sdg2",  label: "GOAL 2: Zero Hunger" },
  { id: "sdg3",  label: "GOAL 3: Good Health and Well-Being" },
  { id: "sdg4",  label: "GOAL 4: Quality Education" },
  { id: "sdg5",  label: "GOAL 5: Gender Equality" },
  { id: "sdg6",  label: "GOAL 6: Clean Water and Sanitation" },
  { id: "sdg7",  label: "GOAL 7: Affordable and Clean Energy" },
  { id: "sdg8",  label: "GOAL 8: Decent Work and Economic Growth" },
  { id: "sdg9",  label: "GOAL 9: Industry, Innovation and Infrastructure" },
  { id: "sdg10", label: "GOAL 10: Reduced Inequalities" },
  { id: "sdg11", label: "GOAL 11: Sustainable Cities and Communities" },
  { id: "sdg12", label: "GOAL 12: Responsible Consumption and Production" },
  { id: "sdg13", label: "GOAL 13: Climate Action" },
  { id: "sdg14", label: "GOAL 14: Life Below Water" },
  { id: "sdg15", label: "GOAL 15: Life on Land" },
  { id: "sdg16", label: "GOAL 16: Peace, Justice and Strong Institutions" },
  { id: "sdg17", label: "GOAL 17: Partnerships for the Goals" },
];

export const sourceBadges = [
  { label: "ORCID",          url: "https://orcid.org",             variant: "orcid" },
  { label: "Scopus",         url: "https://www.scopus.com",        variant: "scopus" },
  { label: "SINTA",          url: "https://sinta.kemdikbud.go.id", variant: "sinta" },
  { label: "Google Scholar", url: "https://scholar.google.com",    variant: "gs" },
];

export function getResearcherSourceBadges(researcher) {
  if (!researcher) return [];
  const hasValue = (value) => Boolean(String(value || "").trim());
  return sourceBadges.filter((badge) => {
    if (badge.variant === "orcid") return hasValue(researcher.orcid);
    if (badge.variant === "scopus") {
      return hasValue(researcher.scopus_id) || Number(researcher.scopus_h_index) > 0;
    }
    if (badge.variant === "sinta") return hasValue(researcher.sinta_id);
    if (badge.variant === "gs") {
      return hasValue(researcher.scholar_id) || Number(researcher.google_scholar_h_index) > 0;
    }
    return false;
  });
}
