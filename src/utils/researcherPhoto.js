export function getResearcherPhotoUrl(researcher) {
  const sintaId = String(researcher?.sinta_id || "").trim();
  return /^\d+$/.test(sintaId)
    ? `/researcher-photos/${sintaId}.jpg`
    : null;
}
