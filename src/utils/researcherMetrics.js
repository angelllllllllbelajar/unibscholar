export function getResearcherHIndex(researcher) {
  const raw = researcher?.scopus_h_index;
  if (raw === null || raw === undefined || raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
