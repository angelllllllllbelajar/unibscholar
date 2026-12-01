const SDG_TITLE_RULES = [
  { goal: 1, terms: ["poverty", "kemiskinan"] },
  { goal: 2, terms: ["agriculture", "agricultural", "agronomy", "farmer", "farming", "coffee", "cocoa", "pertanian", "rice", "padi", "petani", "shallot", "onion", "corn", "maize", "chili", "anthracnose", "biopesticide", "crop", "cultivation", "budidaya", "sayuran", "fruit", "apple", "postharvest", "food", "biscuits", "bee pollen", "banana", "oil palm", "palm oil", "rubber", "pangan", "jajanan", "pakan", "feed", "protein"] },
  { goal: 3, terms: ["health", "medical", "medicine", "patient", "disease", "clinical", "obesity", "obese", "cognitive", "polymorphism", "smoking", "tobacco", "cancer", "diagnosis", "diagnostic", "screening", "lesion", "antifungal", "antibacterial", "antimicrobial", "neurodegeneration", "neuroprotective", "multiple sclerosis", "toxoplasmosis", "toksoplasmosis", "parasitology", "parasitologi", "kecacingan", "microbiology", "mikrobiologi", "farmasi", "pharmacy", "pharmaceutical", "pharmaceutics", "antioxidant", "nutrition", "nutrient", "micronutrient", "estrogen", "kesehatan", "klinis", "hearing", "balita", "gambling", "judi online"] },
  { goal: 4, terms: ["education", "learning", "teaching", "school", "student", "teacher", "instruction", "instructional", "literacy", "keaksaraan", "curriculum", "pedagogy", "educational", "classroom", "module", "modul", "lkpd", "pembelajaran", "pendidikan", "scholar", "speaking", "bahasa", "penutur", "course", "mathematics", "math", "assessment", "exam", "test", "writing", "early childhood", "paud", "kkn"] },
  { goal: 5, terms: ["gender", "women", "woman", "perempuan"] },
  { goal: 6, terms: ["water", "sanitation", "watershed", "groundwater", "wastewater", "air bersih", "sumber daya air"] },
  { goal: 7, terms: ["energy", "renewable", "energi", "electricity", "solar", "wind power", "biomass", "briquette", "briket", "geothermal", "panas bumi", "reactor", "nuclear"] },
  { goal: 8, terms: ["employment", "workforce", "livelihood", "entrepreneur", "business", "job satisfaction", "job engagement", "decent work", "economic growth", "economic", "market", "brand loyalty", "consumer", "compensation", "employee", "finance", "financial", "belanja", "tenaga kerja", "trademark", "service mark"] },
  { goal: 9, terms: ["technology", "technological", "teknologi", "innovation", "inovasi", "engineering", "rekayasa", "machine learning", "transplanter", "artificial intelligence", "dsp", "reactor", "patent", "invention", "device", "processor", "software", "dashboard", "framework", "industrial design", "metal-organic", "cryptocurrency", "qris", "information system", "information behavior", "data-centric", "algorithm", "computational", "spatial analysis", "three-dimensional", "modelling", "geophysical", "gravity anomaly", "nanoparticle", "nanomaterial", "3d printing", "3d modeling", "hydrothermal", "synthesis", "composite", "simulation", "telecom", "logistics", "automation", "industrial", "plc", "sensor", "hmi", "clustering", "k-means", "forecasting", "welding", "instrument", "ft-ir", "platform", "research", "penelitian", "regression", "kernel"] },
  { goal: 10, terms: ["inequality", "inequalities", "disparity", "disparities", "ketimpangan", "special needs", "berkebutuhan khusus", "disability", "underdeveloped region"] },
  { goal: 11, terms: ["urban", "city", "cities", "perkotaan", "earthquake", "seismic", "disaster risk", "risk mapping", "settlement", "microzonation"] },
  { goal: 12, terms: ["waste", "limbah", "sampah", "recycling", "circular economy", "consumption", "production", "slaughterhouse", "by-product", "coconut shell", "maggot", "magot", "ecobrick", "green chemistry", "palm oil", "rubber", "soap", "resin", "certification"] },
  { goal: 13, terms: ["climate", "climate change", "sea level", "satellite altimetry", "perubahan iklim", "emission", "emissions", "carbon", "karbon"] },
  { goal: 14, terms: ["mangrove", "marine", "ocean", "coastal", "sea level", "fishery", "fish", "aquatic", "laut", "pesisir"] },
  { goal: 15, terms: ["forest", "hutan", "mangrove", "biodiversity", "biodiversitas", "rafflesia", "orchid", "botanical", "soil", "plant", "tumbuhan", "vegetation", "morphological diversity", "shallot", "oil palm", "palm oil", "biopesticide", "pesticide", "pestisida", "natural resource", "sumber daya alam"] },
  { goal: 16, terms: ["law", "legal", "hukum", "corruption", "liability", "justice", "governance", "regulation", "regulatory", "policy", "criminal", "customary", "prosecution", "legislation", "council", "government", "voter", "voting", "election", "social capital"] },
  { goal: 17, terms: ["partnership", "collaboration", "cooperation", "community-based", "community service", "pengabdian", "kemitraan", "kolaborasi", "kkn"] },
];

export function suggestSdgsFromTitle(title) {
  const normalizedTitle = String(title ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return SDG_TITLE_RULES
    .filter(({ terms }) => terms.some((term) => normalizedTitle.includes(term)))
    .map(({ goal }) => goal);
}

export function resolveSdgs(title, value) {
  const rawSdgs = Array.isArray(value)
    ? value
    : String(value ?? "").match(/\d+/g) ?? [];
  const sdgs = [...new Set(rawSdgs.map(Number).filter((goal) => Number.isInteger(goal) && goal >= 1 && goal <= 17))];
  return sdgs.length ? sdgs : suggestSdgsFromTitle(title);
}
