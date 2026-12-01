export function getResearcherHIndex(researcher) {
  const hIndex = [
    researcher.scopus_h_index,
    researcher.google_scholar_h_index,
    researcher.h_index,
  ]
    .map(Number)
    .find((value) => Number.isFinite(value) && value > 0);

  return hIndex ?? null;
}
