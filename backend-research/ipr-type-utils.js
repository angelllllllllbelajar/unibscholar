function cleanIprNumber(value) {
  if (value === null || value === undefined) return null;
  const cleaned = String(value)
    .normalize('NFKC')
    .replace(/^[:;\s,\-–—]+/, '')
    .trim();
  return cleaned || null;
}

function normalizeIprTypeFromNumber(applicationNumber, fallbackType = null) {
  const cleanedNumber = cleanIprNumber(applicationNumber);
  const fallback = fallbackType === null || fallbackType === undefined
    ? null
    : String(fallbackType).trim() || null;

  if (!cleanedNumber) return fallback;

  const upper = cleanedNumber.toUpperCase();
  if (/^(EC|C)\d/.test(upper)) return 'Hak Cipta';
  if (/^(S00|IDS|SID)/.test(upper)) return 'Paten Sederhana';
  if (/^(P00|IDP|PID)/.test(upper)) return 'Paten';
  if (/^(DID|IDM|J00|D00)/.test(upper)) return 'Merek';
  if (/^(A00|IDD)/.test(upper)) return 'Desain Industri';
  if (/(PVHP|PPVTS|PV\.?220|\/PVL\/|PNRMTS)/.test(upper)) {
    return 'Perlindungan Varietas Tanaman';
  }
  return fallback;
}

module.exports = {
  cleanIprNumber,
  normalizeIprTypeFromNumber,
};
