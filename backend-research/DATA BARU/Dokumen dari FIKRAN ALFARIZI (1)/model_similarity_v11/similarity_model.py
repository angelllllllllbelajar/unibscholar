"""Content-based recommendations for UNIB publications and research projects."""
import re
import unicodedata
from functools import lru_cache
from html import unescape

import numpy as np
from scipy import sparse
from sklearn.preprocessing import normalize as l2_normalize


FORMAT = "unib-content-similarity-2"
STOP_WORDS = {
    "a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "of", "on", "or", "the", "to", "using", "with",
    "dan", "di", "dalam", "dari", "dengan", "ke", "pada", "untuk", "serta", "terhadap", "yang",
}

V6_FUNC_STOP = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "have", "in", "into", "is", "it", "its",
    "of", "on", "or", "that", "the", "their", "this", "to", "was", "were", "will", "with", "within", "between",
    "through", "during", "about", "over", "under", "among", "across", "toward", "towards", "upon", "using",
    "based", "via", "vs", "et", "al", "non", "pre", "post", "sub", "per", "can", "how", "what", "why", "does",
    "dan", "di", "dalam", "dari", "dengan", "ke", "pada", "untuk", "serta", "terhadap", "yang", "sebagai",
    "oleh", "melalui", "antara", "atau", "bagi", "atas", "tentang", "secara", "agar", "guna", "menuju",
    "tahun", "masa", "saat", "hingga", "sampai", "adalah", "merupakan", "suatu", "sebuah", "ini", "itu",
    "apa", "apakah", "bagaimana", "mengapa", "akan", "telah", "sudah", "para", "dapat", "bukan",
    "tidak", "lebih", "belum", "baru", "lain", "sendiri", "hanya", "juga", "namun", "tetapi", "karena",
}

V6_METHOD_BOILERPLATE = {
    "studi", "study", "analisis", "analysis", "analyzing", "pengaruh", "effect", "effects", "impact",
    "pengembangan", "development", "developing", "penerapan", "implementasi", "implementation",
    "aplikasi", "application", "evaluasi", "evaluation", "evaluating", "tinjauan", "kajian",
    "perspektif", "perspective", "perspectives", "model", "modeling", "modelling", "metode", "method",
    "pendekatan", "approach", "berbasis", "menggunakan", "upaya", "meningkatkan", "peningkatan",
    "improve", "improving", "enhance", "enhancing", "peran", "role", "faktor", "factors", "hubungan",
    "relationship", "perbandingan", "komparatif", "comparative", "deskriptif", "descriptive", "kasus",
    "case", "investigation", "preliminary", "telaah", "pustaka", "literature", "review", "prosedur",
    "strategi", "optimalisasi", "efektivitas", "effectiveness", "rancang", "bangun", "perancangan",
    "design", "program", "kegiatan", "proses", "hasil", "tingkat", "kualitas", "mutu", "kinerja",
    "kemampuan", "potensi", "karakteristik", "characteristics", "identifikasi", "determinasi",
    "uji", "pengujian", "test", "testing", "experimental", "validation", "validasi", "pemanfaatan",
    "pelatihan", "sosialisasi", "workshop", "berbantuan", "berbeda", "jenis", "waktu",
    "membangun", "membentuk", "pembentukan", "pelaksanaan", "penggunaan", "pembuatan", "penelitian",
    "research",
}

V6_GEO_ADMIN = {
    "bengkulu", "universitas", "university", "provinsi", "propinsi", "kota", "kabupaten", "kecamatan",
    "desa", "kelurahan", "indonesia", "indonesian", "negeri", "daerah", "wilayah", "utara", "selatan",
    "tengah", "barat", "timur", "unib", "fkip", "feb", "faperta", "fisip", "ft", "fmipa", "fh", "fkik",
    "fakultas", "prodi", "jurusan", "pascasarjana", "s1", "s2", "s3", "campus",
    "district", "city", "province", "regency", "village", "north", "south", "central", "west", "east",
    "sumatera", "sumatra", "jawa", "java", "kalimantan", "sulawesi", "papua", "maluku",
}

V6_CONTENT_STOP = V6_FUNC_STOP | V6_METHOD_BOILERPLATE | V6_GEO_ADMIN
V6_ADMIN_TOPIC_RE = re.compile(
    r"\b(penelitian|lapangan|desk\s+study|dalam\s+negeri|luar\s+negeri|kecil|menengah|besar|"
    r"dasar|terapan|pengembangan|kompetitif|nasional|desentralisasi|hibah|skema)\b",
    re.IGNORECASE,
)

V7_METHOD_BOILERPLATE = {
    "studi", "study", "analisis", "analysis", "analyzing", "pengaruh", "effect", "effects", "impact",
    "pengembangan", "development", "developing", "penerapan", "implementasi", "implementation",
    "aplikasi", "application", "evaluasi", "evaluation", "evaluating", "tinjauan", "kajian",
    "perspektif", "perspective", "perspectives", "model", "modeling", "modelling", "metode", "method",
    "pendekatan", "approach", "berbasis", "menggunakan", "upaya", "meningkatkan", "peningkatan",
    "improve", "improving", "enhance", "enhancing", "peran", "role", "faktor", "factors", "hubungan",
    "relationship", "perbandingan", "komparatif", "comparative", "deskriptif", "descriptive", "kasus",
    "case", "investigation", "preliminary", "telaah", "pustaka", "literature", "review", "prosedur",
    "strategi", "optimalisasi", "efektivitas", "effectiveness", "rancang", "bangun", "perancangan",
    "design", "program", "kegiatan", "proses", "identifikasi", "determinasi",
    "uji", "pengujian", "test", "testing", "pemanfaatan", "pelatihan", "sosialisasi", "workshop",
    "berbantuan", "berbeda", "jenis", "waktu", "pelaksanaan", "penggunaan", "pembuatan", "penelitian",
    "research",
}

V7_GEO_ADMIN = {
    "bengkulu", "universitas", "university", "provinsi", "propinsi", "kota", "kabupaten", "kecamatan",
    "desa", "kelurahan", "indonesia", "indonesian", "negeri", "daerah", "wilayah", "utara", "selatan",
    "tengah", "barat", "timur", "unib", "fkip", "feb", "faperta", "fisip", "ft", "fmipa", "fh", "fkik",
    "fakultas", "prodi", "jurusan", "pascasarjana", "s1", "s2", "s3", "campus",
    "district", "city", "province", "regency", "village", "north", "south", "central", "west", "east",
    "senior", "junior", "high", "school", "sekolah", "dasar", "menengah", "tinggi",
}

V7_CONTENT_STOP = V6_FUNC_STOP | V7_METHOD_BOILERPLATE | V7_GEO_ADMIN

V8_SPELL_FIXES = (
    (re.compile(r"\bcoporate\b"), "corporate"),
    (re.compile(r"\bresponbility\b"), "responsibility"),
    (re.compile(r"\bundergraduated\b"), "undergraduate"),
    (re.compile(r"\befesiensi\b"), "efisiensi"),
    (re.compile(r"\befektifitas\b"), "efektivitas"),
    (re.compile(r"\baktifitas\b"), "aktivitas"),
    (re.compile(r"\bproduktifitas\b"), "produktivitas"),
    (re.compile(r"\bkreatifitas\b"), "kreativitas"),
    (re.compile(r"\bkomsumsi\b"), "konsumsi"),
    (re.compile(r"\bekslusif\b"), "eksklusif"),
    (re.compile(r"\bkontitusi\b"), "konstitusi"),
    (re.compile(r"\bpaska\b"), "pasca"),
    (re.compile(r"\bpropinsi\b"), "provinsi"),
    (re.compile(r"\banalisa\b"), "analisis"),
    (re.compile(r"\bpraktek\b"), "praktik"),
    (re.compile(r"\bkearifanan\b"), "kearifan"),
    (re.compile(r"\btradisionil\b"), "tradisional"),
    (re.compile(r"\bproject\s+base\s+learning\b"), "project based learning"),
    (re.compile(r"\bproblem\s+base\s+learning\b"), "problem based learning"),
    (re.compile(r"\bpost\s+partum\b"), "postpartum"),
)

V8_NO_STEM_S = {
    "analisis", "sintesis", "hipotesis", "diagnosis", "krisis", "basis", "dosis", "tesis",
    "otomatis", "kronis", "klinis", "teknis", "etis", "praktis", "ekonomis", "strategis",
    "geografis", "biologis", "psikologis", "sosiologis", "ekologis", "pedagogis",
    "metodologis", "patologis", "fisiologis", "farmakologis", "histologis", "morfologis",
    "proses", "akses", "sukses", "stres", "feses", "kasus", "fokus", "siklus", "status",
    "virus", "kaktus", "kampus", "sensus", "konsensus", "jenis", "etnis", "bisnis",
    "medis", "manis", "garis", "kritis", "analitis", "empiris", "teoritis",
    "sistematis", "tematis", "dramatis", "problematis", "dinamis", "harmonis",
    "optimis", "pesimis", "nasionalis", "jurnalis", "spesialis", "katalis", "propolis",
    "epidermis", "dermis", "sepsis", "fibrosis", "nekrosis", "apoptosis", "mitosis",
    "osmosis", "tuberkulosis", "osteoporosis", "aterosklerosis", "endometriosis",
    "metagenomics", "genomics", "proteomics", "metabolomics", "bioinformatics",
    "physics", "mathematics", "statistics", "economics", "politics", "ethics",
    "gymnastics", "athletics", "aquatics", "aerobics", "ergonomics", "mechanics",
    "dynamics", "kinematics", "thermodynamics", "hydrodynamics", "aerodynamics",
    "electronics", "photonics", "mechatronics", "robotics", "informatics",
    "linguistics", "phonetics", "semantics", "pragmatics", "stylistics",
    "pediatrics", "geriatrics", "obstetrics", "orthopedics", "prosthetics",
    "news", "series", "species", "diabetes", "herpes", "caries", "rabies", "scabies",
    "facies", "feces", "menses", "lenses", "axes", "bases", "crises", "theses",
    "gas", "glas", "kelas", "jelas", "lepas", "kertas", "batas", "atas", "panas",
    "beras", "keras", "teras", "luas", "puas", "ruas", "kuas", "tuas", "buas",
    "emas", "kemas", "lemas", "cemas", "remas", "timnas", "dinas", "nanas",
    "kualitas", "kuantitas", "aktivitas", "efektivitas", "produktivitas", "kreativitas",
    "intensitas", "kapasitas", "stabilitas", "mobilitas", "fleksibilitas", "aksesibilitas",
    "akuntabilitas", "validitas", "reliabilitas", "komunitas", "universitas", "fakultas",
    "otoritas", "prioritas", "mayoritas", "minoritas", "identitas", "entitas", "integritas",
    "solidaritas", "popularitas", "kredibilitas", "profitabilitas", "likuiditas",
    "solvabilitas", "volatilitas", "elastisitas", "komoditas", "fasilitas", "utilitas",
    "fertilitas", "mortalitas", "morbiditas", "obesitas", "imunitas", "toksisitas",
    "viskositas", "porositas", "densitas", "biodiversitas", "diversitas", "kompleksitas",
    "sensitivitas", "spesifisitas",
}

V8_CONCEPT_RULES = (
    (re.compile(r"\b(ecotourism|ekowisata|eduekowisata)\b"), "ekowisata pariwisata"),
    (re.compile(r"\b(tourism|pariwisata|wisatawan|tourist)\b"), "pariwisata wisata"),
    (re.compile(r"\b(nutrition|nutritional|nutrisi|gizi|nutrient)\b"), "nutrisi gizi"),
    (re.compile(r"\b(turbine|turbin)\b"), "turbin"),
    (re.compile(r"\b(earthquake|seismic|gempa|seismik)\b"), "gempa earthquake"),
    (re.compile(r"\b(community\s+forest|social\s+forestry|hutan\s+kemasyarakatan|perhutanan\s+sosial)\b"), "hutan_kemasyarakatan hutan"),
    (re.compile(r"\b(carbon\s+pool|carbon\s+stock|stok\s+karbon|cadangan\s+karbon)\b"), "stok_karbon karbon"),
    (re.compile(r"\b(nurse|nursing|perawat|keperawatan)\b"), "perawat"),
    (re.compile(r"\b(midwife|midwifery|bidan|kebidanan)\b"), "kebidanan"),
    (re.compile(r"\b(breastfeeding|lactation|air\s+susu\s+ibu|\basi\b|menyusui|laktasi|galaktagog|galagtagog)\b"), "asi menyusui"),
    (re.compile(r"\b(postpartum|nifas|pascapersalinan)\b"), "postpartum nifas"),
    (re.compile(r"\b(massage|pijat)\b"), "pijat massage"),
    (re.compile(r"\b(productivity|produktivitas)\b"), "produktivitas"),
    (re.compile(r"\b(employee|pegawai|karyawan|worker|labour|labor|tenaga\s+kerja)\b"), "pegawai karyawan"),
    (re.compile(r"\b(undergraduate|mahasiswa)\b"), "mahasiswa student"),
    (re.compile(r"\b(student|siswa|peserta\s+didik)\b"), "siswa student"),
    (re.compile(r"\b(teacher|guru|pendidik)\b"), "guru teacher"),
    (re.compile(r"\b(learning\s+outcome|learning\s+result|learning\s+achievement|practicum\s+learning\s+result|practicum\s+learning\s+outcome|hasil\s+belajar|prestasi\s+belajar)\b"), "hasil_belajar"),
    (re.compile(r"\b(problem\s+solving|pemecahan\s+masalah)\b"), "pemecahan_masalah"),
    (re.compile(r"\b(critical\s+thinking|berpikir\s+kritis)\b"), "berpikir_kritis"),
    (re.compile(r"\b(virtual\s+reality|augmented\s+reality|\bvr\b|\bvar\s+3d\b|3d\s+visualization)\b"), "virtual_reality_3d"),
    (re.compile(r"\b(physical\s+education|pendidikan\s+jasmani|penjas|pjok)\b"), "pendidikan_jasmani"),
    (re.compile(r"\b(disaster\s+preparedness|disaster\s+mitigation|kesiapsiagaan\s+bencana|mitigasi\s+bencana)\b"), "mitigasi_kesiapsiagaan_bencana"),
    (re.compile(r"\b(price|harga)\b"), "harga"),
    (re.compile(r"\b(volatility|volatilitas)\b"), "volatilitas"),
    (re.compile(r"\b(chili|chilli|cabai|cabe)\b"), "cabai"),
    (re.compile(r"\b(poverty|kemiskinan)\b"), "kemiskinan"),
    (re.compile(r"\b(efficiency|efisiensi)\b"), "efisiensi"),
    (re.compile(r"\b(coastal|pesisir)\b"), "pesisir"),
    (re.compile(r"\b(disparity|inequality|disparitas|ketimpangan)\b"), "disparitas ketimpangan"),
    (re.compile(r"\b(accountant|accounting|akuntansi|akuntan)\b"), "akuntansi"),
    (re.compile(r"\b(corporate|company|perusahaan|korporasi)\b"), "perusahaan"),
    (re.compile(r"\b(responsibility|tanggung\s+jawab)\b"), "tanggung_jawab"),
    (re.compile(r"\b(customer|consumer|pelanggan|konsumen)\b"), "pelanggan konsumen"),
    (re.compile(r"\b(satisfaction|kepuasan)\b"), "kepuasan"),
    (re.compile(r"\b(cracker|kerupuk|opak)\b"), "kerupuk"),
    (re.compile(r"\b(home\s+industry|industri\s+rumah\s+tangga)\b"), "home_industry"),
    (re.compile(r"\b(catalyst|catalytic|photocatalyst|katalis|fotokatalis)\b"), "katalis"),
    (re.compile(r"\b(palm\s+kernel|bungkil\s+sawit|inti\s+sawit|cangkang\s+sawit)\b"), "inti_sawit"),
    (re.compile(r"\b(hydroponic|hidroponik)\b"), "hidroponik"),
    (re.compile(r"\b(fertilizer|pupuk|hara)\b"), "pupuk hara"),
    (re.compile(r"\b(peradilan\s+anak|peradilan\s+pidana\s+anak|juvenile\s+justice|anak\s+berkonflik\s+hukum|anak\s+berkonflik\s+dengan\s+hukum)\b"), "peradilan_anak"),
    (re.compile(r"\b(environmental\s+law|hukum\s+lingkungan|hukum\s+pidana\s+lingkungan)\b"), "hukum_lingkungan"),
    (re.compile(r"\b(skill|ability|capability|kemampuan|keterampilan)\b"), "kemampuan_keterampilan"),
    (re.compile(r"\b(rice\s+husk|sekam\s+padi|jerami\s+padi|rice\s+straw)\b"), "residu_padi"),
    (re.compile(r"\b(manga|cartoon|comic|ecomic|komik|anime)\b"), "media_komik_kartun"),
)

V8_TOPIC_CLUSTERS = (
    (re.compile(r"\b(kesehatan|kebidanan|keperawatan|kedokteran|dokter|gizi|farmasi)\b"), "cluster_kesehatan"),
    (re.compile(r"\b(kesehatan|kebidanan|keperawatan|kedokteran|dokter)\b"), "cluster_klinis_maternal"),
    (re.compile(r"\b(kimia|material\s+maju|farmasi|fisika)\b"), "cluster_kimia_material"),
    (re.compile(r"\b(pangan|teknologi\s+hasil\s+pertanian|teknologi\s+industri\s+pertanian|agroekoteknologi|agroteknologi|agribisnis|pertanian|biologi|pengelolaan\s+sumber\s+daya\s+alam|ilmu\s+tanah|proteksi\s+tanaman|peternakan|perikanan|kelautan)\b"), "cluster_pangan_pertanian_hayati"),
    (re.compile(r"\b(ekonomi|manajemen|akuntansi|bisnis)\b"), "cluster_ekonomi_bisnis"),
    (re.compile(r"\b(pendidikan|sosial\s+humaniora|seni|budaya)\b"), "cluster_pendidikan_soshum"),
    (re.compile(r"\b(komunikasi|jurnalistik|sosiologi|kesejahteraan\s+sosial|administrasi)\b"), "cluster_sosial_komunikasi"),
    (re.compile(r"\b(informatika|sistem\s+informasi|teknik|rekayasa|energi)\b"), "cluster_teknik_komputasi"),
)

V8_GENERIC_ACADEMIC_TOKENS = {
    "pembelajaran", "learning", "media", "siswa", "student", "mahasiswa", "guru", "teacher",
    "pendidikan", "education", "educational", "hasil", "outcome", "result", "hasil_belajar",
    "kemampuan", "keterampilan", "skill", "ability", "kemampuan_keterampilan",
    "persepsi", "perception", "sikap", "attitude", "pengetahuan", "knowledge",
    "kinerja", "performance", "kualitas", "quality", "faktor", "factor",
    "masyarakat", "community", "pemberdayaan", "empowerment", "empowering",
    "industri", "industry", "usaha", "business", "sistem", "system",
    "teknologi", "technology", "digital", "indonesia", "nasional",
}

SUPPORTED_FORMATS = {
    FORMAT,
    "unib-content-similarity-3",
    "unib-content-similarity-4",
    "unib-content-similarity-5",
    "unib-content-similarity-6",
    "unib-content-similarity-7",
    "unib-content-similarity-8",
    "unib-content-similarity-9",
    "unib-content-similarity-10",
    "unib-content-similarity-11",
}

V9_EXTRA_STOP = {
    "increasing", "increase", "knowledge", "pengetahuan", "pengabdian", "pkm",
    "aged", "age", "years", "year", "usia", "umur", "kelas", "semester", "tingkat", "grade",
    "sma", "smp", "smk", "slb", "mts", "man", "sdn", "smpn", "sman", "smkn",
    "xi", "xii", "ii", "iii", "iv", "vi", "vii", "viii", "ix",
}
V9_CONTENT_STOP = V7_CONTENT_STOP | V9_EXTRA_STOP

V9_GENERIC_ACADEMIC = V8_GENERIC_ACADEMIC_TOKENS | {
    "pelajar", "inovasi", "innovation", "layanan", "pelayanan", "service",
    "publik", "public", "pengelolaan", "management", "manajemen",
    "komunitas", "desa", "daerah", "lokal", "local", "berkelanjutan", "sustainable",
}

V9_PRE_RULES = (
    (re.compile(r"\bdesa\s+wisata\b"), "desa_wisata ekowisata pariwisata"),
    (re.compile(r"\bkepala\s+sekolah\b"), "kepala_sekolah manajerial"),
    (re.compile(r"\bkurikulum\s+merdeka\b"), "kurikulum_merdeka"),
    (re.compile(r"\bkernell\b"), "kernel"),
    (re.compile(r"\bproject\s+based\s+learning\b"), "project based learning pjbl"),
    (re.compile(r"\bpjbl\b"), "pjbl project based learning"),
    (re.compile(r"\bproblem\s+based\s+learning\b"), "problem based learning pbl"),
)

V9_EXTRA_CONCEPT = (
    (re.compile(r"\b(cluster|clustering|grouping|medoid|kmedoid|clarans|kmean)\b"), "clustering_pengelompokan"),
    (re.compile(r"\b(preparasi|preparation|sintesis|synthesis)\b"), "sintesis_preparasi"),
    (re.compile(r"\b(degradasi|degradation|reduksi|reduction|eliminasi|elimination|removing|removal|adsorpsi|adsorption|adsorben|adsorbent)\b"), "degradasi_adsorpsi"),
    (re.compile(r"\b(manajerial|managerial)\b"), "manajerial"),
    (re.compile(r"\b(kepemimpinan|leadership)\b"), "kepemimpinan"),
    (re.compile(r"\b(peramalan|forecasting|arima|garch|arch)\b"), "peramalan_deret_waktu"),
    (re.compile(r"\b(komoditas|commodity)\b"), "komoditas"),
    (re.compile(r"\b(palm\s+oil|kelapa\s+sawit|sawit)\b"), "kelapa_sawit"),
    (re.compile(r"\b(badminton|bulutangkis|bulu\s+tangkis|tennis|tenis|futsal|football|sepakbola|sepak\s+bola|volleyball|voli|basketball|basket|sport|olahraga)\b"), "cabang_olahraga"),
    (re.compile(r"\b(newborn|bayi|balita|pregnancy|pregnant|hamil|kehamilan|maternal|antenatal|nifas|postpartum|menyusui|asi|laktasi)\b"), "kesehatan_ibu_anak"),
)

V10_EXTRA_STOP = V9_EXTRA_STOP | {
    "correlation", "correlations", "korelasi", "influence", "influences", "influencing",
    "affect", "affects", "affecting", "associated", "association", "determinant", "determinants",
    "analysing", "optimizing", "optimization", "optimasi", "addressing", "elevate", "elevating",
    "jacq", "linn", "roxb", "willd", "merr", "lamk", "blume", "elaeis", "guineensis",
    "mata", "kuliah", "matakuliah", "perkuliahan",
}
V10_CONTENT_STOP = V7_CONTENT_STOP | V10_EXTRA_STOP

V10_GENERIC_ACADEMIC = V9_GENERIC_ACADEMIC | {
    "siswi", "bijak", "era", "teori", "theory", "pulau", "island", "sumatera", "sumatra",
    "jawa", "java", "yuridis", "juridical", "limbah", "waste", "sampah", "pantai",
    "ukm", "umkm", "issue", "issues", "masalah", "permasalahan", "problematika",
}

V10_PRE_RULES = V9_PRE_RULES + (
    (re.compile(r"\biltisol\b"), "ultisol"),
    (re.compile(r"\bguinneensis\b"), "guineensis"),
    (re.compile(r"\bhipermesis\b"), "hiperemesis emesis"),
    (re.compile(r"\b(media\s+social|social\s+media|media\s+sosial)\b"), "media_sosial media sosial"),
    (re.compile(r"\b(laut\s+cina\s+selatan|laut\s+china\s+selatan|south\s+china\s+sea)\b"), "laut_cina_selatan laut cina"),
    (re.compile(r"\bpengelolaan\s+(uang|kas|keuangan)\b"), "pengelolaan_keuangan keuangan kas uang"),
    (re.compile(r"\bliterasi\s+keuangan\b"), "pengelolaan_keuangan keuangan kas uang"),
    (re.compile(r"\b(pelayanan\s+publik|public\s+service)\b"), "pelayanan_publik pelayanan publik"),
)

V10_EXTRA_CONCEPT = V9_EXTRA_CONCEPT + (
    (re.compile(r"\b(fraud|kecurangan|whistleblowing|penyelewengan)\b"), "fraud_kecurangan"),
    (re.compile(r"\b(tax|taxes|taxation|taxpayer|pajak|perpajakan)\b"), "pajak_perpajakan"),
    (re.compile(r"\b(uang|kas|keuangan|finansial|financial)\b"), "keuangan_kas_uang"),
    (re.compile(r"\b(rainfall|humidity|monsoon|enso|curah\s+hujan|kelembaban|angin|cuaca|iklim)\b"), "cuaca_iklim_hujan"),
    (re.compile(r"\b(briket|briquette|biobriket)\b"), "briket_energi"),
    (re.compile(r"\b(tapioka|kanji|perekat)\b"), "perekat_tapioka"),
    (re.compile(r"\b(media\s+tanam|ultisol|sub\s+soil|bibit|nursery|pembibitan)\b"), "media_tanam_bibit"),
    (re.compile(r"\b(herbal|kunyit|jahe|temulawak|rimpang|fitofarmaka|hepatoprotektor|analgetik)\b"), "obat_herbal_ekstrak"),
    (re.compile(r"\b(elektromedis|biomedis|non\s+invasive|alat\s+ukur|detak\s+jantung|doppler|sensor\s+medis)\b"), "alat_elektromedis"),
    (re.compile(r"\b(atlet|athlete|atletik|athletics|imagery|senam|gymnastics)\b"), "olahraga_atlet_penjas"),
    (re.compile(r"\b(kandungan\s+gizi|kadar|beta\s+karoten|postbiotik|ready\s+to\s+eat|umur\s+simpan)\b"), "gizi_teknologi_pangan"),
    (re.compile(r"\b(bimbingan\s+kelompok|bimbingan\s+klasikal|bk\s+klasikal|konseling\s+kelompok|layanan\s+bimbingan|rpl)\b"), "layanan_bimbingan_konseling"),
    (re.compile(r"\b(teaching\s+material|instructional\s+material|learning\s+material|bahan\s+ajar|modul\s+ajar|buku\s+ajar)\b"), "bahan_ajar_modul"),
)

V10_TOPIC_CLUSTERS = V8_TOPIC_CLUSTERS + (
    (re.compile(r"\b(pangan|teknologi\s+hasil\s+pertanian|teknologi\s+industri\s+pertanian|gizi)\b"), "cluster_pangan_gizi_pengolahan"),
)

V11_EXTRA_STOP = V10_EXTRA_STOP | {
    "kejadian", "incident", "incidence", "periode", "period", "membuat", "membangun",
    "ingin", "kembali", "perbandingan", "comparison", "comparing", "ministry", "kementerian",
    "regional", "office", "kanwil", "kantor", "number", "nomor", "concerning", "tentang",
    "lampung", "bandar", "jember", "malang", "singosari", "jombang", "kendal", "martapura",
    "bantul", "cimahi", "pasawaran", "muaragembong", "lubuklinggau", "kepahiang", "seluma",
    "kaur", "lebong", "mukomuko", "gorontalo", "bogor", "batam", "agam", "tapanuli",
    "sawah", "lebar", "ratu", "agung", "bangkahulu", "beringin", "selebar", "gubernur",
    "pematang", "sepang", "melele", "sagara", "malakoni", "kubang", "pondok", "mukti",
    "belitar", "seberang", "demang", "mangkurajo", "inderalaya", "kolaka", "polewali", "mandar",
}
V11_CONTENT_STOP = V7_CONTENT_STOP | V11_EXTRA_STOP

V11_GENERIC_ACADEMIC = V10_GENERIC_ACADEMIC | {
    "bahan", "ajar", "modul", "emodul", "buku", "teks", "bahan_ajar_modul",
    "peraturan", "perundang", "undangan", "undang", "pasal", "ayat", "perlindungan",
    "kecepatan", "ukuran", "nilai", "value", "values", "rattus", "norvegicus", "tikus",
    "mencit", "mus", "musculus", "galur", "sprague", "dawley", "wistar", "balb",
    "kadar", "ekstrak", "extract", "extracts", "etanol", "ethanol", "metanol", "methanol",
    "vitro", "vivo", "silico", "dosis", "pemberian", "perlakuan",
}

V11_PRE_RULES = V10_PRE_RULES + (
    (re.compile(r"\b(banjir\s+rob|banjir|flood|floods|flooding)\b"), "banjir_flood banjir"),
    (re.compile(r"\b(administrative\s+bureaucracy\s+reform|bureaucracy\s+reform|reformasi\s+birokrasi)\b"), "reformasi_birokrasi birokrasi"),
    (re.compile(r"\b(virtual\s+tour)\b"), "virtual_tour"),
    (re.compile(r"\b(reforma\s+agraria|redistribusi\s+tanah|hukum\s+agraria)\b"), "reforma_hukum_agraria agraria"),
    (re.compile(r"\b(pertanggungjawaban\s+pidana|tindak\s+pidana|hukum\s+pidana)\b"), "hukum_tindak_pidana pidana"),
    (re.compile(r"\b(merek\s+hijau|green\s+brand|green\s+marketing|inovasi\s+hijau|akuntansi\s+hijau)\b"), "keberlanjutan_hijau"),
)

V11_EXTRA_CONCEPT = V10_EXTRA_CONCEPT + (
    (re.compile(r"\b(banjir|flood|floods|flooding|rob)\b"), "bencana_banjir"),
    (re.compile(r"\b(sig|gis|sistem\s+informasi\s+geografis|geographic\s+information\s+system|penginderaan\s+jauh|remote\s+sensing|pemetaan|peta)\b"), "sig_pemetaan_spasial"),
    (re.compile(r"\b(civic|pkn|ppkn|kewarganegaraan|moral|karakter)\b"), "pendidikan_nilai_moral_pkn"),
    (re.compile(r"\b(case\s+method|berbasis\s+kasus|studi\s+kasus)\b"), "metode_kasus_case_method"),
    (re.compile(r"\b(learning\s+cycle|inquiry|discovery|poe)\b"), "model_inkuiri_learning_cycle"),
    (re.compile(r"\b(kimia|senyawa|campuran|zat|adiktif|larutan|penyangga|redoks|organik|biokimia)\b"), "materi_kimia_ipa"),
    (re.compile(r"\b(diabetes|melitus|glukosa|hiperglikemia|antidiabetes|insulin)\b"), "diabetes_glukosa"),
    (re.compile(r"\b(probiotik|lactobacillus|plantarum|bakteri\s+asam\s+laktat)\b"), "probiotik_bal"),
    (re.compile(r"\b(terumbu\s+karang|coral\s+reef|ikan\s+karang|kelinci\s+laut|nudibranch|ekosistem\s+laut)\b"), "ekosistem_terumbu_karang"),
    (re.compile(r"\b(komitmen\s+organisasi|organizational\s+commitment|citizenship|ocb|kewargaan\s+organisasi|person\s+organization\s+fit)\b"), "komitmen_perilaku_organisasi"),
    (re.compile(r"\b(jamur\s+tiram|pleurotus|baglog|serbuk\s+gergaji|serbuk\s+kayu)\b"), "budidaya_jamur_baglog"),
    (re.compile(r"\b(introvert|extrovert|speaking|berbicara)\b"), "keterampilan_berbicara_speaking"),
    (re.compile(r"\b(short\s+story|cerpen|cerita\s+pendek|novel|sastra|literary)\b"), "karya_sastra_cerpen"),
    (re.compile(r"\b(blended\s+learning|flipped\s+classroom|hybrid\s+learning|trello)\b"), "blended_flipped_learning"),
    (re.compile(r"\b(wacana|discourse|linguistik|buku\s+teks)\b"), "kajian_wacana_buku_teks"),
    (re.compile(r"\b(ketahanan\s+pangan|food\s+security|ketersediaan\s+pangan|rumah\s+tangga)\b"), "ketahanan_pangan_rumah_tangga"),
    (re.compile(r"\b(kampanye|campaign|brand|branding|positioning|persuasif|persuasive)\b"), "komunikasi_kampanye_branding"),
    (re.compile(r"\b(karbon\s+aktif|activated\s+carbon|biochar|komposit|cangkang|keramik|insulasi)\b"), "material_karbon_komposit"),
    (re.compile(r"\b(padi\s+gogo|seedborne|matriconditioning|benih|seed|varietas\s+padi|galur\s+padi|blas|blast)\b"), "agronomi_benih_padi"),
    (re.compile(r"\b(motorik|kinestetik|anak\s+usia\s+dini|paud)\b"), "motorik_kinestetik_paud"),
    (re.compile(r"\b(ekonomi\s+islam|makroekonomi\s+islam|pembangunan\s+islam|ekonomi\s+pembangunan\s+berkelanjutan|ekonomi\s+berkelanjutan)\b"), "ekonomi_pembangunan_islam_berkelanjutan"),
)


def repair_mojibake(text):
    text = str(text or "")
    # Repair common UTF-8 punctuation that was decoded as Windows-1252 and
    # then exported as HTML entities (for example, â€™ -> ’).
    text = re.sub(r"\ufffd\s*\u20ac\s*\u2122", "’", text)
    text = re.sub(r"\ufffd\s*\u20ac\s*\u201c", "–", text)
    text = re.sub(r"\ufffd\s*\u20ac\s*\u0153", "“", text)
    text = re.sub(r"\ufffd\s*\u20ac\s*\u02dc", "‘", text)
    text = re.sub(r"\ufffd\s*\u20ac\s*\u009d", "”", text)
    text = re.sub(r"\ufffd\s*\u20ac", '"', text)
    text = re.sub(r'"\s*\u0153', '"', text)
    for broken, repaired in (
        ("\u00e2\u20ac\u2122", "’"),
        ("\u00e2\u20ac\u201c", "–"),
        ("\u00e2\u20ac\u0153", "“"),
        ("\u00e2\u20ac\u02dc", "‘"),
        ("\u00e2\u20ac\u009d", "”"),
        ("\u20ac\u2122", "’"),
        ("\u20ac\u201c", "–"),
        ("\u20ac\u0153", "“"),
        ("\u20ac\u02dc", "‘"),
        ("\u20ac\u009d", "”"),
        ("\u00e2\u20ac", '"'),
    ):
        text = text.replace(broken, repaired)
    for _ in range(2):
        if not any(marker in text for marker in ("Ã", "Â", "â")):
            break
        try:
            repaired = text.encode("latin-1").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            break
        if repaired == text:
            break
        text = repaired
    return text


def clean_text(text):
    text = str(text or "")
    for _ in range(2):
        text = unescape(text)
    text = repair_mojibake(text)
    return " ".join(text.replace("\ufffd", " ").split())


def normalize_title(text):
    text = unicodedata.normalize("NFKC", clean_text(text)).casefold()
    text = re.sub(r"[^\w]+", " ", text, flags=re.UNICODE)
    return " ".join(text.split())


@lru_cache(maxsize=100000)
def _cached_normalize_title(text):
    """Normalize stored catalog titles for legacy indexes with stale keys."""
    return normalize_title(text)


def _as_text(value, field_name="metadata"):
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, (list, tuple, set)):
        parts = []
        seen = set()
        for item in value:
            if item is None:
                continue
            if not isinstance(item, str):
                raise ValueError(f"{field_name} items must be strings")
            text = item.strip()
            if not text:
                continue
            key = normalize_title(text) or text.casefold()
            if key not in seen:
                seen.add(key)
                parts.append(text)
        return " ; ".join(parts)
    raise ValueError(f"{field_name} must be a string or list of strings")


def _record_metadata(record):
    """Return topic and explicit keywords, adapting older catalogs where project topics were stored as keywords."""
    topic = clean_text(_as_text(record.get("research_topic"), field_name="research_topic"))
    keywords = clean_text(_as_text(record.get("keywords"), field_name="keywords"))
    if "research_topic" not in record and record.get("item_type") == "project":
        topic = keywords
        keywords = clean_text(_as_text(record.get("explicit_keywords"), field_name="keywords"))
    return topic, keywords


def _metadata_text(topic, keywords):
    fields = []
    for value in (topic, keywords):
        value = clean_text(_as_text(value))
        if value and normalize_title(value) not in {normalize_title(old) for old in fields}:
            fields.append(value)
    return " ; ".join(fields)


def clean_topic_for_matching(text, strip_placeholder=False):
    """Strip administrative SINTA grant terms from BIDANG FOKUS for topic similarity matching."""
    cleaned = V6_ADMIN_TOPIC_RE.sub(" ", clean_text(text))
    if strip_placeholder:
        cleaned = re.sub(r"\bfokus\b", " ", cleaned, flags=re.IGNORECASE)
    return " ".join(cleaned.split())


def clean_topic_v10(text):
    """Strip administrative grant terms and generic 'FOKUS' placeholders for v10."""
    return clean_topic_for_matching(text, strip_placeholder=True)


def tokenize_v6(text, stop_words):
    """Extract normalized alphanumeric tokens excluding stop_words."""
    return " ".join(
        token
        for token in re.findall(r"[a-z0-9]+", normalize_title(text))
        if len(token) > 1 and token not in stop_words
    )


def dehyphen_text(text):
    """Expand hyphenated compounds so forms like eco-literacy and ecoliteracy both match."""
    return re.sub(r"([A-Za-z0-9]+)-([A-Za-z0-9]+)", r"\1\2 \1 \2", str(text or ""))


def stem_token_v8(tok):
    """Safely normalize English plural inflections while protecting Latin/Indonesian -is/-as/-us stems."""
    if len(tok) <= 3 or tok in V8_NO_STEM_S:
        return tok
    if tok.endswith("ies") and len(tok) > 4:
        return tok[:-3] + "y"
    if tok.endswith(("sses", "xes", "ches", "shes")) and len(tok) > 5:
        return tok[:-2]
    if tok.endswith("s") and not tok.endswith(("ss", "us", "is", "as", "os", "ys")):
        return tok[:-1]
    return tok


def _expand_topic_with_clusters(text, cluster_rules, strip_placeholder=False):
    """Clean administrative SINTA suffixes and attach macro-domain cluster tags."""
    base = clean_topic_for_matching(text, strip_placeholder=strip_placeholder)
    if not strip_placeholder and not base:
        base = clean_text(text)
    if not base:
        return ""
    low = base.casefold()
    extras = [tag for rx, tag in cluster_rules if rx.search(low)]
    return " ".join([base] + extras).strip()


def expand_topic_v8(text):
    """Clean administrative SINTA suffixes and attach shared macro-domain cluster tags."""
    return _expand_topic_with_clusters(text, V8_TOPIC_CLUSTERS, strip_placeholder=False)


def expand_topic_v10(text):
    """Clean placeholder/administrative terms and attach v10 macro-domain cluster tags."""
    return _expand_topic_with_clusters(text, V10_TOPIC_CLUSTERS, strip_placeholder=True)


def tokenize_concept_v8(text, stop_words):
    """Extract spell-normalized, lightly stemmed, bilingual concept tokens and canonical phrase tags."""
    norm = normalize_title(dehyphen_text(text))
    for rx, rep in V8_SPELL_FIXES:
        norm = rx.sub(rep, norm)
    toks = [
        stem_token_v8(tok)
        for tok in re.findall(r"[a-z0-9]+", norm)
        if len(tok) > 1 and tok not in stop_words
    ]
    joined = " ".join(toks)
    extras = [tag for rx, tag in V8_CONCEPT_RULES if rx.search(joined)]
    return " ".join(
        tok
        for tok in (joined + " " + " ".join(extras)).split()
        if tok not in stop_words
    )


def tokenize_specific_v8(text):
    """Extract deduplicated domain-specific concept tokens, preventing generic term repetition inflation."""
    con = tokenize_concept_v8(text, V7_CONTENT_STOP)
    seen = set()
    uniq = []
    for tok in con.split():
        if tok not in V8_GENERIC_ACADEMIC_TOKENS and tok not in seen:
            seen.add(tok)
            uniq.append(tok)
    if not uniq:
        for tok in con.split():
            if tok not in seen:
                seen.add(tok)
                uniq.append(tok)
    return " ".join(uniq)


def _tokenize_concept_with_rules(text, stop_words, pre_rules, concept_rules):
    """Normalize text with spell/phrase rules and append matched domain concept tags."""
    norm = normalize_title(dehyphen_text(text))
    for rx, rep in V8_SPELL_FIXES:
        norm = rx.sub(rep, norm)
    for rx, rep in pre_rules:
        norm = rx.sub(rep, norm)
    toks = [
        stem_token_v8(tok)
        for tok in re.findall(r"[a-z0-9_]+", norm)
        if len(tok) > 1 and not tok.isdigit() and tok not in stop_words
    ]
    joined = " ".join(toks)
    extras = [tag for rx, tag in concept_rules if rx.search(joined)]
    return " ".join(
        tok
        for tok in (joined + " " + " ".join(extras)).split()
        if not tok.isdigit() and tok not in stop_words
    )


def _tokenize_specific_from_concept(concept_text, generic_tokens):
    """Deduplicate domain-specific tokens while falling back to all tokens if none remain."""
    seen = set()
    uniq = []
    for tok in concept_text.split():
        if tok not in generic_tokens and not tok.isdigit() and tok not in seen:
            seen.add(tok)
            uniq.append(tok)
    if not uniq:
        for tok in concept_text.split():
            if tok not in seen:
                seen.add(tok)
                uniq.append(tok)
    return " ".join(uniq)


def tokenize_concept_v9(text, stop_words):
    """Extract v9 concept tokens preserving phrase compounds, acronyms, and domain synonyms."""
    return _tokenize_concept_with_rules(text, stop_words, V9_PRE_RULES, V8_CONCEPT_RULES + V9_EXTRA_CONCEPT)


def tokenize_specific_v9(text):
    """Extract deduplicated domain-specific concept tokens for v9 Stage-1 coordination and Stage-2 MaxSim."""
    return _tokenize_specific_from_concept(tokenize_concept_v9(text, V9_CONTENT_STOP), V9_GENERIC_ACADEMIC)


def tokenize_concept_v10(text, stop_words=V10_CONTENT_STOP):
    """Extract v10 concept tokens preserving expanded phrase compounds and domain concept tags."""
    return _tokenize_concept_with_rules(text, stop_words, V10_PRE_RULES, V8_CONCEPT_RULES + V10_EXTRA_CONCEPT)


def tokenize_specific_v10(text):
    """Extract deduplicated domain-specific concept tokens for v10 Stage-1 coordination and Stage-2 MaxSim."""
    return _tokenize_specific_from_concept(tokenize_concept_v10(text, V10_CONTENT_STOP), V10_GENERIC_ACADEMIC)


def tokenize_concept_v11(text, stop_words=V11_CONTENT_STOP):
    """Extract v11 concept tokens suppressing local proper names, lab species, and generic containers."""
    return _tokenize_concept_with_rules(text, stop_words, V11_PRE_RULES, V8_CONCEPT_RULES + V11_EXTRA_CONCEPT)


def tokenize_specific_v11(text):
    """Extract deduplicated domain-specific concept tokens for v11 Stage-1 coordination and Stage-2 MaxSim."""
    return _tokenize_specific_from_concept(tokenize_concept_v11(text, V11_CONTENT_STOP), V11_GENERIC_ACADEMIC)


def _near_duplicate_titles(norm_a, norm_b, jaccard_threshold=0.88, long_jaccard_threshold=None):
    """Return True if two normalized titles represent near-duplicate variants of the same work."""
    if not norm_a or not norm_b:
        return False
    if norm_a == norm_b:
        return True
    toks_a = norm_a.split()
    toks_b = norm_b.split()
    short_t, long_t = (toks_a, toks_b) if len(toks_a) <= len(toks_b) else (toks_b, toks_a)
    if len(short_t) >= 6:
        if long_t[:len(short_t)] == short_t:
            return True
        set_a = {t for t in toks_a if len(t) > 1 and t not in V6_FUNC_STOP}
        set_b = {t for t in toks_b if len(t) > 1 and t not in V6_FUNC_STOP}
        if set_a and set_b:
            union = len(set_a | set_b)
            thresh = long_jaccard_threshold if (long_jaccard_threshold is not None and len(short_t) >= 8) else jaccard_threshold
            if union and (len(set_a & set_b) / union) >= thresh:
                return True
    return False


def _bm25_scores(bm25_index, query_text):
    """Score normalized Okapi BM25 overlap in [0, 1] from a serialized sparse BM25 dict."""
    vectorizer = bm25_index["vectorizer"]
    doc_matrix = bm25_index["doc_matrix"]
    idf = bm25_index["idf"]
    avgdl = float(bm25_index["avgdl"])
    k1 = float(bm25_index["k1"])
    b = float(bm25_index["b"])

    q = vectorizer.transform([query_text]).tocsr()
    if q.nnz == 0:
        return np.zeros(doc_matrix.shape[0], dtype=np.float32)
    q_weights = idf[q.indices] * ((q.data * (k1 + 1.0)) / (q.data + k1))
    q_vec = sparse.csr_matrix((q_weights, q.indices, q.indptr), shape=q.shape, dtype=np.float32)
    raw = (doc_matrix @ q_vec.T).toarray().ravel()
    q_len = float(q.sum())
    q_norm = k1 * (1.0 - b + b * (q_len / max(avgdl, 1e-6)))
    ideal = float(np.sum(
        idf[q.indices]
        * ((q.data * (k1 + 1.0)) / (q.data + q_norm))
        * ((q.data * (k1 + 1.0)) / (q.data + k1))
    ))
    if ideal <= 0:
        return np.zeros_like(raw)
    return np.clip(raw / ideal, 0.0, 1.0)


def _score_v6(bundle, title, query_topic, query_keywords):
    """Score candidates for unib-content-similarity-6 using BM25 content tokens and gated topics."""
    items = bundle["items"]
    count = len(items)
    topic_to_title_scores = np.zeros(count, dtype=float)
    keyword_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_candidate_scores = np.zeros(count, dtype=float)
    metadata_queries = [
        (kind, value)
        for kind, value in (("topic", query_topic), ("keyword", query_keywords))
        if value
    ]

    q_content = tokenize_v6(title, V6_CONTENT_STOP) or tokenize_v6(title, V6_FUNC_STOP) or normalize_title(title)
    q_func = tokenize_v6(title, V6_FUNC_STOP) or normalize_title(title)

    s_bmc = _bm25_scores(bundle["title_content_bm25"], q_content).astype(float)
    s_bmf = _bm25_scores(bundle["title_func_bm25"], q_func).astype(float)
    s_ch = np.clip(
        (bundle["title_char_matrix"] @ bundle["title_char_vectorizer"].transform([q_content]).T)
        .toarray().ravel().astype(float),
        0.0, 1.0,
    )
    q_svd = l2_normalize(bundle["semantic_svd"].transform(bundle["semantic_vectorizer"].transform([q_content])))
    semantic_scores = np.clip(
        np.maximum(0.0, (bundle["semantic_matrix"] @ q_svd.T).ravel().astype(float)),
        0.0, 1.0,
    )
    title_scores = np.clip((0.60 * s_bmc + 0.15 * s_bmf + 0.15 * s_ch) / 0.90, 0.0, 1.0)
    title_base = 0.60 * s_bmc + 0.15 * s_bmf + 0.15 * s_ch + 0.10 * semantic_scores

    has_metadata = np.asarray(bundle["has_metadata"], dtype=bool)
    gated_topic_scores = np.zeros(count, dtype=float)
    kw_cand_scores = np.zeros(count, dtype=float)

    if query_topic:
        q_topic_clean = clean_topic_for_matching(query_topic) or query_topic
        topic_cand_scores = np.clip(
            (bundle["metadata_matrix"] @ bundle["metadata_vectorizer"].transform([q_topic_clean]).T)
            .toarray().ravel().astype(float),
            0.0, 1.0,
        )
        topic_gate = np.minimum(1.0, title_base / 0.08)
        gated_topic_scores = topic_cand_scores * topic_gate

    if query_keywords:
        q_kw_c = tokenize_v6(query_keywords, V6_CONTENT_STOP) or tokenize_v6(query_keywords, V6_FUNC_STOP) or normalize_title(query_keywords)
        q_kw_f = tokenize_v6(query_keywords, V6_FUNC_STOP) or normalize_title(query_keywords)
        kw_bmc = _bm25_scores(bundle["title_content_bm25"], q_kw_c).astype(float)
        kw_bmf = _bm25_scores(bundle["title_func_bm25"], q_kw_f).astype(float)
        kw_ch = np.clip(
            (bundle["title_char_matrix"] @ bundle["title_char_vectorizer"].transform([q_kw_c]).T)
            .toarray().ravel().astype(float),
            0.0, 1.0,
        )
        keyword_to_title_scores = 0.70 * kw_bmc + 0.15 * kw_bmf + 0.15 * kw_ch
        q_kw_meta = clean_topic_for_matching(query_keywords) or query_keywords
        kw_cand_scores = np.clip(
            (bundle["metadata_matrix"] @ bundle["metadata_vectorizer"].transform([q_kw_meta]).T)
            .toarray().ravel().astype(float),
            0.0, 1.0,
        )

    if query_topic and query_keywords:
        scores = 0.70 * title_base + 0.30 * keyword_to_title_scores
        if has_metadata.any():
            scores[has_metadata] = (
                0.62 * title_base[has_metadata]
                + 0.28 * keyword_to_title_scores[has_metadata]
                + 0.06 * gated_topic_scores[has_metadata]
                + 0.04 * kw_cand_scores[has_metadata]
            )
        metadata_to_title_scores = keyword_to_title_scores
        metadata_to_candidate_scores = 0.6 * gated_topic_scores + 0.4 * kw_cand_scores
    elif query_keywords:
        scores = 0.70 * title_base + 0.30 * keyword_to_title_scores
        if has_metadata.any():
            scores[has_metadata] = (
                0.65 * title_base[has_metadata]
                + 0.30 * keyword_to_title_scores[has_metadata]
                + 0.05 * kw_cand_scores[has_metadata]
            )
        metadata_to_title_scores = keyword_to_title_scores
        metadata_to_candidate_scores = kw_cand_scores
    elif query_topic:
        scores = title_base.copy()
        if has_metadata.any():
            scores[has_metadata] = 0.92 * title_base[has_metadata] + 0.08 * gated_topic_scores[has_metadata]
        metadata_to_title_scores = np.zeros(count, dtype=float)
        metadata_to_candidate_scores = gated_topic_scores
    else:
        scores = title_base

    return (
        np.clip(scores, 0.0, 1.0),
        title_scores,
        semantic_scores,
        None,
        topic_to_title_scores,
        keyword_to_title_scores,
        metadata_to_title_scores,
        metadata_to_candidate_scores,
        metadata_queries,
    )


def _score_v7(bundle, title, query_topic, query_keywords):
    """Score candidates for unib-content-similarity-7 (balanced BM25 + TF-IDF + clean char + gated topic)."""
    items = bundle["items"]
    count = len(items)
    topic_to_title_scores = np.zeros(count, dtype=float)
    keyword_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_candidate_scores = np.zeros(count, dtype=float)
    metadata_queries = [
        (kind, value)
        for kind, value in (("topic", query_topic), ("keyword", query_keywords))
        if value
    ]

    dt = dehyphen_text(title)
    q_content = tokenize_v6(dt, V7_CONTENT_STOP) or tokenize_v6(title, V6_FUNC_STOP) or normalize_title(title)
    q_func = tokenize_v6(dt, V6_FUNC_STOP) or normalize_title(title)

    s_bmc = _bm25_scores(bundle["title_content_bm25"], q_content).astype(float)
    s_tfc = np.clip(
        (bundle["title_content_tfidf_matrix"] @ bundle["title_content_tfidf_vectorizer"].transform([q_content]).T)
        .toarray().ravel().astype(float),
        0.0, 1.0,
    )
    s_bmf = _bm25_scores(bundle["title_func_bm25"], q_func).astype(float)
    s_ch = np.clip(
        (bundle["title_char_matrix"] @ bundle["title_char_vectorizer"].transform([q_content]).T)
        .toarray().ravel().astype(float),
        0.0, 1.0,
    )
    q_svd = l2_normalize(bundle["semantic_svd"].transform(bundle["semantic_vectorizer"].transform([q_content])))
    semantic_scores = np.clip(
        np.maximum(0.0, (bundle["semantic_matrix"] @ q_svd.T).ravel().astype(float)),
        0.0, 1.0,
    )
    title_scores = np.clip((0.35 * s_bmc + 0.25 * s_tfc + 0.15 * s_bmf + 0.17 * s_ch) / 0.92, 0.0, 1.0)
    title_base = 0.35 * s_bmc + 0.25 * s_tfc + 0.15 * s_bmf + 0.17 * s_ch + 0.08 * semantic_scores

    has_metadata = np.asarray(bundle["has_metadata"], dtype=bool)
    gated_topic_scores = np.zeros(count, dtype=float)
    kw_cand_scores = np.zeros(count, dtype=float)

    if query_topic:
        q_topic_clean = clean_topic_for_matching(query_topic) or query_topic
        topic_cand_scores = np.clip(
            (bundle["metadata_matrix"] @ bundle["metadata_vectorizer"].transform([q_topic_clean]).T)
            .toarray().ravel().astype(float),
            0.0, 1.0,
        )
        topic_gate = np.minimum(1.0, title_base / 0.06)
        gated_topic_scores = topic_cand_scores * topic_gate

    if query_keywords:
        q_kw_dt = dehyphen_text(query_keywords)
        q_kw_c = tokenize_v6(q_kw_dt, V7_CONTENT_STOP) or tokenize_v6(query_keywords, V6_FUNC_STOP) or normalize_title(query_keywords)
        q_kw_f = tokenize_v6(q_kw_dt, V6_FUNC_STOP) or normalize_title(query_keywords)
        kw_bmc = _bm25_scores(bundle["title_content_bm25"], q_kw_c).astype(float)
        kw_tfc = np.clip(
            (bundle["title_content_tfidf_matrix"] @ bundle["title_content_tfidf_vectorizer"].transform([q_kw_c]).T)
            .toarray().ravel().astype(float),
            0.0, 1.0,
        )
        kw_bmf = _bm25_scores(bundle["title_func_bm25"], q_kw_f).astype(float)
        kw_ch = np.clip(
            (bundle["title_char_matrix"] @ bundle["title_char_vectorizer"].transform([q_kw_c]).T)
            .toarray().ravel().astype(float),
            0.0, 1.0,
        )
        keyword_to_title_scores = 0.45 * kw_bmc + 0.25 * kw_tfc + 0.15 * kw_bmf + 0.15 * kw_ch
        q_kw_meta = clean_topic_for_matching(query_keywords) or query_keywords
        kw_cand_scores = np.clip(
            (bundle["metadata_matrix"] @ bundle["metadata_vectorizer"].transform([q_kw_meta]).T)
            .toarray().ravel().astype(float),
            0.0, 1.0,
        )

    if query_topic and query_keywords:
        scores = 0.70 * title_base + 0.30 * keyword_to_title_scores
        if has_metadata.any():
            scores[has_metadata] = (
                0.60 * title_base[has_metadata]
                + 0.28 * keyword_to_title_scores[has_metadata]
                + 0.08 * gated_topic_scores[has_metadata]
                + 0.04 * kw_cand_scores[has_metadata]
            )
        metadata_to_title_scores = keyword_to_title_scores
        metadata_to_candidate_scores = (2.0 / 3.0) * gated_topic_scores + (1.0 / 3.0) * kw_cand_scores
    elif query_keywords:
        scores = 0.70 * title_base + 0.30 * keyword_to_title_scores
        if has_metadata.any():
            scores[has_metadata] = (
                0.65 * title_base[has_metadata]
                + 0.30 * keyword_to_title_scores[has_metadata]
                + 0.05 * kw_cand_scores[has_metadata]
            )
        metadata_to_title_scores = keyword_to_title_scores
        metadata_to_candidate_scores = kw_cand_scores
    elif query_topic:
        scores = title_base.copy()
        if has_metadata.any():
            scores[has_metadata] = 0.86 * title_base[has_metadata] + 0.14 * gated_topic_scores[has_metadata]
        metadata_to_title_scores = np.zeros(count, dtype=float)
        metadata_to_candidate_scores = gated_topic_scores
    else:
        scores = title_base

    return (
        np.clip(scores, 0.0, 1.0),
        title_scores,
        semantic_scores,
        None,
        topic_to_title_scores,
        keyword_to_title_scores,
        metadata_to_title_scores,
        metadata_to_candidate_scores,
        metadata_queries,
    )


def _sparse_cos(matrix, vectorizer, text):
    """Compute clipped [0, 1] dot-product similarity for L2-normalized TF-IDF matrices."""
    return np.clip(
        (matrix @ vectorizer.transform([text]).T).toarray().ravel().astype(float),
        0.0,
        1.0,
    )


def _score_v8(bundle, title, query_topic, query_keywords):
    """Score candidates for unib-content-similarity-8 (bilingual concepts, stemming, specific coordination, topic clusters)."""
    items = bundle["items"]
    count = len(items)
    topic_to_title_scores = np.zeros(count, dtype=float)
    keyword_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_candidate_scores = np.zeros(count, dtype=float)
    metadata_queries = [
        (kind, value)
        for kind, value in (("topic", query_topic), ("keyword", query_keywords))
        if value
    ]

    dt = dehyphen_text(title)
    q_content = tokenize_v6(dt, V7_CONTENT_STOP) or tokenize_v6(title, V6_FUNC_STOP) or normalize_title(title)
    q_concept = tokenize_concept_v8(title, V7_CONTENT_STOP) or q_content
    q_specific = tokenize_specific_v8(title) or q_concept
    q_func = tokenize_v6(dt, V6_FUNC_STOP) or normalize_title(title)

    s_bmc = _bm25_scores(bundle["title_content_bm25"], q_content).astype(float)
    s_bm_con = _bm25_scores(bundle["title_concept_bm25"], q_concept).astype(float)
    s_bm_spec = _bm25_scores(bundle["title_specific_bm25"], q_specific).astype(float)
    s_tf_con = _sparse_cos(bundle["title_concept_tfidf_matrix"], bundle["title_concept_tfidf_vectorizer"], q_concept)
    s_bmf = _bm25_scores(bundle["title_func_bm25"], q_func).astype(float)
    s_ch = _sparse_cos(bundle["title_char_matrix"], bundle["title_char_vectorizer"], q_content)
    q_svd = l2_normalize(bundle["semantic_svd"].transform(bundle["semantic_vectorizer"].transform([q_content])))
    semantic_scores = np.clip(
        np.maximum(0.0, (bundle["semantic_matrix"] @ q_svd.T).ravel().astype(float)),
        0.0,
        1.0,
    )

    title_scores = np.clip(
        (0.18 * s_bmc + 0.22 * s_bm_con + 0.16 * s_bm_spec + 0.18 * s_tf_con + 0.08 * s_bmf + 0.11 * s_ch) / 0.93,
        0.0,
        1.0,
    )
    title_base = (
        0.18 * s_bmc
        + 0.22 * s_bm_con
        + 0.16 * s_bm_spec
        + 0.18 * s_tf_con
        + 0.08 * s_bmf
        + 0.11 * s_ch
        + 0.07 * semantic_scores
    )

    has_metadata = np.asarray(bundle["has_metadata"], dtype=bool)
    gated_topic_scores = np.zeros(count, dtype=float)
    kw_cand_scores = np.zeros(count, dtype=float)

    if query_topic:
        topic_words = set(re.findall(r"[a-z0-9]+", normalize_title(clean_topic_for_matching(query_topic))))
        q_no_topic = " ".join(t for t in q_specific.split() if t not in topic_words) or q_specific
        s_gate = _bm25_scores(bundle["title_specific_bm25"], q_no_topic).astype(float)
        q_topic_exp = expand_topic_v8(query_topic) or query_topic
        topic_cand_scores = _sparse_cos(bundle["metadata_matrix"], bundle["metadata_vectorizer"], q_topic_exp)
        topic_gate = np.minimum(1.0, (0.4 * title_base + 0.6 * s_gate) / 0.10)
        gated_topic_scores = topic_cand_scores * topic_gate

    if query_keywords:
        q_kw_dt = dehyphen_text(query_keywords)
        q_kw_con = tokenize_concept_v8(query_keywords, V7_CONTENT_STOP) or tokenize_v6(query_keywords, V6_FUNC_STOP) or normalize_title(query_keywords)
        q_kw_spec = tokenize_specific_v8(query_keywords) or q_kw_con
        q_kw_c = tokenize_v6(q_kw_dt, V7_CONTENT_STOP) or tokenize_v6(query_keywords, V6_FUNC_STOP) or normalize_title(query_keywords)
        q_kw_f = tokenize_v6(q_kw_dt, V6_FUNC_STOP) or normalize_title(query_keywords)

        kw_bm_con = _bm25_scores(bundle["title_concept_bm25"], q_kw_con).astype(float)
        kw_bm_spec = _bm25_scores(bundle["title_specific_bm25"], q_kw_spec).astype(float)
        kw_tf_con = _sparse_cos(bundle["title_concept_tfidf_matrix"], bundle["title_concept_tfidf_vectorizer"], q_kw_con)
        kw_bmf = _bm25_scores(bundle["title_func_bm25"], q_kw_f).astype(float)
        kw_ch = _sparse_cos(bundle["title_char_matrix"], bundle["title_char_vectorizer"], q_kw_c)
        keyword_to_title_scores = 0.35 * kw_bm_con + 0.20 * kw_bm_spec + 0.20 * kw_tf_con + 0.10 * kw_bmf + 0.15 * kw_ch
        q_kw_meta = expand_topic_v8(query_keywords) or query_keywords
        kw_cand_scores = _sparse_cos(bundle["metadata_matrix"], bundle["metadata_vectorizer"], q_kw_meta)

    if query_topic and query_keywords:
        scores = 0.70 * title_base + 0.30 * keyword_to_title_scores
        if has_metadata.any():
            scores[has_metadata] = (
                0.60 * title_base[has_metadata]
                + 0.28 * keyword_to_title_scores[has_metadata]
                + 0.08 * gated_topic_scores[has_metadata]
                + 0.04 * kw_cand_scores[has_metadata]
            )
        metadata_to_title_scores = keyword_to_title_scores
        metadata_to_candidate_scores = (2.0 / 3.0) * gated_topic_scores + (1.0 / 3.0) * kw_cand_scores
    elif query_keywords:
        scores = 0.70 * title_base + 0.30 * keyword_to_title_scores
        if has_metadata.any():
            scores[has_metadata] = (
                0.65 * title_base[has_metadata]
                + 0.30 * keyword_to_title_scores[has_metadata]
                + 0.05 * kw_cand_scores[has_metadata]
            )
        metadata_to_title_scores = keyword_to_title_scores
        metadata_to_candidate_scores = kw_cand_scores
    elif query_topic:
        scores = 0.88 * title_base + 0.12 * gated_topic_scores
        metadata_to_title_scores = np.zeros(count, dtype=float)
        metadata_to_candidate_scores = gated_topic_scores
    else:
        scores = title_base

    return (
        np.clip(scores, 0.0, 1.0),
        title_scores,
        semantic_scores,
        None,
        topic_to_title_scores,
        keyword_to_title_scores,
        metadata_to_title_scores,
        metadata_to_candidate_scores,
        metadata_queries,
    )


def _maxsim_score_candidates(bundle, q_text, cand_indices, sym=0.20):
    """Compute symmetric IDF-weighted ColBERT-style MaxSim over PPMI-SVD word embeddings."""
    vocab = bundle["word_vocab"]
    word_idf = bundle["word_idf"]
    word_emb = bundle["word_embeddings"]
    doc_tok_ids = bundle["doc_token_ids"]

    qtids = list({vocab[t] for t in q_text.split() if t in vocab})
    out = np.zeros(len(cand_indices), dtype=float)
    if not qtids or not len(cand_indices):
        return out
    Q = word_emb[qtids]
    qw = word_idf[qtids].astype(float)
    qw_sum = float(qw.sum())
    if qw_sum <= 0:
        return out
    for k, di in enumerate(cand_indices):
        dtids = doc_tok_ids[di]
        if not dtids:
            continue
        sims = Q @ word_emb[dtids].T
        q2d = float(np.dot(qw, np.maximum(0.0, sims.max(axis=1))) / qw_sum)
        if sym > 0:
            dw = word_idf[dtids].astype(float)
            dw_sum = float(dw.sum())
            d2q = float(np.dot(dw, np.maximum(0.0, sims.max(axis=0))) / dw_sum) if dw_sum > 0 else 0.0
            out[k] = (1.0 - sym) * q2d + sym * d2q
        else:
            out[k] = q2d
    return np.clip(out, 0.0, 1.0)


def _score_ppmi_maxsim(
    bundle,
    title,
    query_topic,
    query_keywords,
    tokenize_concept_fn,
    tokenize_specific_fn,
    clean_topic_fn,
    expand_topic_fn,
    conflict_multiplier,
    item_type=None,
    eval_indices=None,
    ignore_empty_cleaned_topic=False,
    content_stop=V9_CONTENT_STOP,
    base_weights=(0.18, 0.22, 0.16, 0.18, 0.08, 0.11, 0.07),
):
    """Shared scorer for v9/v10/v11 combining Stage-1 BM25/TF-IDF/char/LSA + RM3 + topic gating + Stage-2 MaxSim."""
    items = bundle["items"]
    count = len(items)
    topic_to_title_scores = np.zeros(count, dtype=float)
    keyword_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_candidate_scores = np.zeros(count, dtype=float)

    effective_topic = query_topic
    if ignore_empty_cleaned_topic and query_topic:
        effective_topic = clean_topic_fn(query_topic)
    metadata_queries = [
        (kind, value)
        for kind, value in (("topic", effective_topic), ("keyword", query_keywords))
        if value
    ]

    dt = dehyphen_text(title)
    q_content = tokenize_v6(dt, content_stop) or tokenize_v6(title, V6_FUNC_STOP) or normalize_title(title)
    q_concept = tokenize_concept_fn(title) or q_content
    q_specific = tokenize_specific_fn(title) or q_concept
    q_func = tokenize_v6(dt, V6_FUNC_STOP) or normalize_title(title)

    s_bmc = _bm25_scores(bundle["title_content_bm25"], q_content).astype(float)
    s_bm_con = _bm25_scores(bundle["title_concept_bm25"], q_concept).astype(float)
    s_bm_spec = _bm25_scores(bundle["title_specific_bm25"], q_specific).astype(float)
    s_tf_con = _sparse_cos(bundle["title_concept_tfidf_matrix"], bundle["title_concept_tfidf_vectorizer"], q_concept)
    s_bmf = _bm25_scores(bundle["title_func_bm25"], q_func).astype(float)
    s_ch = _sparse_cos(bundle["title_char_matrix"], bundle["title_char_vectorizer"], q_content)
    q_svd = l2_normalize(bundle["semantic_svd"].transform(bundle["semantic_vectorizer"].transform([q_content])))
    semantic_scores = np.clip(
        np.maximum(0.0, (bundle["semantic_matrix"] @ q_svd.T).ravel().astype(float)),
        0.0,
        1.0,
    )

    w_bmc, w_bm_con, w_bm_spec, w_tf_con, w_bmf, w_ch, w_sem = base_weights
    title_norm_denom = max(1.0 - w_sem, 1e-9)
    title_scores = np.clip(
        (w_bmc * s_bmc + w_bm_con * s_bm_con + w_bm_spec * s_bm_spec + w_tf_con * s_tf_con + w_bmf * s_bmf + w_ch * s_ch)
        / title_norm_denom,
        0.0,
        1.0,
    )
    base = (
        w_bmc * s_bmc
        + w_bm_con * s_bm_con
        + w_bm_spec * s_bm_spec
        + w_tf_con * s_tf_con
        + w_bmf * s_bmf
        + w_ch * s_ch
        + w_sem * semantic_scores
    )

    # RM3 pseudo-relevance feedback over high-confidence Stage-1 hits
    type_indices = bundle.get("type_indices") or {
        kind: np.array([i for i, rec in enumerate(items) if rec["item_type"] == kind], dtype=int)
        for kind in ("publication", "project")
    }
    scope_arr = type_indices[item_type] if item_type in type_indices else np.arange(count, dtype=int)
    if len(scope_arr):
        qnorm = normalize_title(title)
        cand_norms = bundle.get("_runtime_normalized_titles")
        k_top = min(10, len(scope_arr) - 1)
        top_local = scope_arr[np.argpartition(-base[scope_arr], k_top)[:min(10, len(scope_arr))]] if k_top >= 0 else scope_arr
        fb_ids = []
        for idx in sorted(top_local, key=lambda x: -base[x]):
            if base[idx] < 0.15:
                continue
            cn = cand_norms[idx] if cand_norms is not None else _cached_normalize_title(items[idx]["title"])
            if _near_duplicate_titles(qnorm, cn, long_jaccard_threshold=0.82):
                continue
            fb_ids.append(int(idx))
            if len(fb_ids) >= 8:
                break
        if len(fb_ids) >= 2:
            fb_arr = np.array(fb_ids, dtype=int)
            fb_vec = bundle["title_concept_tfidf_matrix"][fb_arr].multiply(base[fb_arr][:, None]).sum(axis=0)
            fb_vec = l2_normalize(sparse.csr_matrix(fb_vec))
            s_rm3 = np.clip((bundle["title_concept_tfidf_matrix"] @ fb_vec.T).toarray().ravel().astype(float), 0.0, 1.0)
            base = 0.94 * base + 0.06 * s_rm3

    has_metadata = np.asarray(bundle["has_metadata"], dtype=bool)
    has_research_topic = np.asarray(bundle["has_research_topic"], dtype=bool)
    gated_topic_scores = np.zeros(count, dtype=float)
    topic_cand_scores = np.zeros(count, dtype=float)
    kw_cand_scores = np.zeros(count, dtype=float)

    if effective_topic:
        topic_words = set(re.findall(r"[a-z0-9]+", normalize_title(clean_topic_fn(effective_topic))))
        q_no_topic = " ".join(t for t in q_specific.split() if t not in topic_words) or q_specific
        s_gate = _bm25_scores(bundle["title_specific_bm25"], q_no_topic).astype(float)
        q_topic_exp = expand_topic_fn(effective_topic) or effective_topic
        topic_cand_scores = _sparse_cos(bundle["metadata_matrix"], bundle["metadata_vectorizer"], q_topic_exp)
        topic_gate = np.minimum(1.0, (0.4 * base + 0.6 * s_gate) / 0.10)
        gated_topic_scores = topic_cand_scores * topic_gate

    if query_keywords:
        q_kw_dt = dehyphen_text(query_keywords)
        q_kw_con = tokenize_concept_fn(query_keywords) or tokenize_v6(query_keywords, V6_FUNC_STOP) or normalize_title(query_keywords)
        q_kw_spec = tokenize_specific_fn(query_keywords) or q_kw_con
        q_kw_c = tokenize_v6(q_kw_dt, content_stop) or tokenize_v6(query_keywords, V6_FUNC_STOP) or normalize_title(query_keywords)
        q_kw_f = tokenize_v6(q_kw_dt, V6_FUNC_STOP) or normalize_title(query_keywords)

        kw_bm_con = _bm25_scores(bundle["title_concept_bm25"], q_kw_con).astype(float)
        kw_bm_spec = _bm25_scores(bundle["title_specific_bm25"], q_kw_spec).astype(float)
        kw_tf_con = _sparse_cos(bundle["title_concept_tfidf_matrix"], bundle["title_concept_tfidf_vectorizer"], q_kw_con)
        kw_bmf = _bm25_scores(bundle["title_func_bm25"], q_kw_f).astype(float)
        kw_ch = _sparse_cos(bundle["title_char_matrix"], bundle["title_char_vectorizer"], q_kw_c)
        keyword_to_title_scores = 0.35 * kw_bm_con + 0.20 * kw_bm_spec + 0.20 * kw_tf_con + 0.10 * kw_bmf + 0.15 * kw_ch
        q_kw_meta = expand_topic_fn(query_keywords) or query_keywords
        kw_cand_scores = _sparse_cos(bundle["metadata_matrix"], bundle["metadata_vectorizer"], q_kw_meta)

    if effective_topic and query_keywords:
        stage1 = 0.70 * base + 0.30 * keyword_to_title_scores
        if has_metadata.any():
            stage1[has_metadata] = (
                0.60 * base[has_metadata]
                + 0.28 * keyword_to_title_scores[has_metadata]
                + 0.08 * gated_topic_scores[has_metadata]
                + 0.04 * kw_cand_scores[has_metadata]
            )
        conflict_mask = has_research_topic & (topic_cand_scores <= 1e-6) & (base < 0.35)
        stage1[conflict_mask] *= conflict_multiplier
        metadata_to_title_scores = keyword_to_title_scores
        metadata_to_candidate_scores = (2.0 / 3.0) * gated_topic_scores + (1.0 / 3.0) * kw_cand_scores
    elif query_keywords:
        stage1 = 0.70 * base + 0.30 * keyword_to_title_scores
        if has_metadata.any():
            stage1[has_metadata] = (
                0.65 * base[has_metadata]
                + 0.30 * keyword_to_title_scores[has_metadata]
                + 0.05 * kw_cand_scores[has_metadata]
            )
        metadata_to_title_scores = keyword_to_title_scores
        metadata_to_candidate_scores = kw_cand_scores
    elif effective_topic:
        stage1 = 0.88 * base + 0.12 * gated_topic_scores
        conflict_mask = has_research_topic & (topic_cand_scores <= 1e-6) & (base < 0.35)
        stage1[conflict_mask] *= conflict_multiplier
        metadata_to_title_scores = np.zeros(count, dtype=float)
        metadata_to_candidate_scores = gated_topic_scores
    else:
        stage1 = base.copy()

    # Stage-2 ColBERT-style MaxSim rerank on positive-overlap candidates
    if eval_indices is not None:
        rerank_indices = np.array([int(i) for i in eval_indices if stage1[int(i)] > 0.0], dtype=int)
    else:
        rerank_parts = []
        target_types = (item_type,) if item_type in type_indices else ("publication", "project")
        for kind in target_types:
            t_arr = type_indices.get(kind)
            if t_arr is None or not len(t_arr):
                continue
            pos = t_arr[stage1[t_arr] > 0.0]
            if len(pos) > 300:
                pos = pos[np.argpartition(-stage1[pos], 300)[:300]]
            if len(pos):
                rerank_parts.append(pos)
        rerank_indices = np.concatenate(rerank_parts) if rerank_parts else np.array([], dtype=int)

    scores = 0.86 * stage1
    if len(rerank_indices):
        q_maxsim_text = tokenize_specific_fn(f"{title} ; {query_keywords}") if query_keywords else q_specific
        ms = _maxsim_score_candidates(bundle, q_maxsim_text or q_concept, rerank_indices, sym=0.20)
        scores[rerank_indices] = 0.86 * stage1[rerank_indices] + 0.14 * ms

    return (
        np.clip(scores, 0.0, 1.0),
        title_scores,
        semantic_scores,
        None,
        topic_to_title_scores,
        keyword_to_title_scores,
        metadata_to_title_scores,
        metadata_to_candidate_scores,
        metadata_queries,
    )


def _score_v9(bundle, title, query_topic, query_keywords, item_type=None, eval_indices=None):
    """Score candidates for unib-content-similarity-9 (RM3 PRF + PPMI-SVD MaxSim + cross-domain conflict control)."""
    return _score_ppmi_maxsim(
        bundle,
        title,
        query_topic,
        query_keywords,
        tokenize_concept_fn=lambda text: tokenize_concept_v9(text, V9_CONTENT_STOP),
        tokenize_specific_fn=tokenize_specific_v9,
        clean_topic_fn=clean_topic_for_matching,
        expand_topic_fn=expand_topic_v8,
        conflict_multiplier=0.85,
        item_type=item_type,
        eval_indices=eval_indices,
        ignore_empty_cleaned_topic=False,
    )


def _score_v10(bundle, title, query_topic, query_keywords, item_type=None, eval_indices=None):
    """Score candidates for unib-content-similarity-10 with refined boilerplate/concepts, FOKUS guard, and stronger topic conflict penalty."""
    return _score_ppmi_maxsim(
        bundle,
        title,
        query_topic,
        query_keywords,
        tokenize_concept_fn=lambda text: tokenize_concept_v10(text, V10_CONTENT_STOP),
        tokenize_specific_fn=tokenize_specific_v10,
        clean_topic_fn=clean_topic_v10,
        expand_topic_fn=expand_topic_v10,
        conflict_multiplier=0.80,
        item_type=item_type,
        eval_indices=eval_indices,
        ignore_empty_cleaned_topic=True,
    )


def _score_v11(bundle, title, query_topic, query_keywords, item_type=None, eval_indices=None):
    """Score candidates for unib-content-similarity-11 with strict subject coordination and location/organism noise control."""
    return _score_ppmi_maxsim(
        bundle,
        title,
        query_topic,
        query_keywords,
        tokenize_concept_fn=lambda text: tokenize_concept_v11(text, V11_CONTENT_STOP),
        tokenize_specific_fn=tokenize_specific_v11,
        clean_topic_fn=clean_topic_v10,
        expand_topic_fn=expand_topic_v10,
        conflict_multiplier=0.80,
        item_type=item_type,
        eval_indices=eval_indices,
        ignore_empty_cleaned_topic=True,
        content_stop=V11_CONTENT_STOP,
        base_weights=(0.16, 0.22, 0.20, 0.18, 0.07, 0.10, 0.07),
    )


def _score_legacy_v2_to_v5(bundle, title, query_topic, query_keywords):
    """Score candidates for unib-content-similarity-2 through unib-content-similarity-5."""
    items = bundle["items"]
    query_word = bundle["title_word_vectorizer"].transform([title])
    query_char = bundle["title_char_vectorizer"].transform([title])
    word_scores = (bundle["title_word_matrix"] @ query_word.T).toarray().ravel()
    char_scores = (bundle["title_char_matrix"] @ query_char.T).toarray().ravel()
    lexical_title_scores = 0.7 * word_scores + 0.3 * char_scores
    semantic_scores = None
    metadata_query_text = _metadata_text(query_topic, query_keywords)
    if bundle.get("semantic_svd") is not None:
        semantic_text = " ".join(x for x in (title, metadata_query_text) if x)
        semantic_query = bundle["semantic_vectorizer"].transform([semantic_text])
        semantic_query = l2_normalize(bundle["semantic_svd"].transform(semantic_query))
        semantic_scores = np.maximum(0.0, (bundle["semantic_matrix"] @ semantic_query.T).ravel())
    semantic_title_scores = None
    if bundle.get("title_lsa_svd") is not None:
        query_lsa = l2_normalize(bundle["title_lsa_svd"].transform(query_word))
        semantic_title_scores = np.maximum(0.0, (bundle["title_lsa_matrix"] @ query_lsa.T).ravel())
        lsa_weight = float(bundle.get("weights", {}).get("legacy_title_lsa", 0.25))
        title_scores = (1.0 - lsa_weight) * lexical_title_scores + lsa_weight * semantic_title_scores
    else:
        title_scores = lexical_title_scores

    count = len(items)
    topic_to_title_scores = np.zeros(count, dtype=float)
    keyword_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_title_scores = np.zeros(count, dtype=float)
    metadata_to_candidate_scores = np.zeros(count, dtype=float)
    metadata_queries = [("topic", query_topic), ("keyword", query_keywords)]
    metadata_queries = [(kind, value) for kind, value in metadata_queries if value]
    metadata_vectorizer = bundle.get("metadata_vectorizer")
    metadata_matrix = bundle.get("metadata_matrix")
    if metadata_vectorizer is None:
        metadata_vectorizer = bundle.get("keyword_vectorizer")
    if metadata_matrix is None:
        metadata_matrix = bundle.get("keyword_matrix")

    if metadata_queries:
        for kind, value in metadata_queries:
            field_word = bundle["title_word_vectorizer"].transform([value])
            field_char = bundle["title_char_vectorizer"].transform([value])
            field_title_scores = (
                0.7 * (bundle["title_word_matrix"] @ field_word.T).toarray().ravel()
                + 0.3 * (bundle["title_char_matrix"] @ field_char.T).toarray().ravel()
            )
            if kind == "topic":
                topic_to_title_scores = field_title_scores
            else:
                keyword_to_title_scores = field_title_scores
            metadata_to_title_scores += field_title_scores

            if metadata_vectorizer is not None and metadata_matrix is not None:
                field_vector = metadata_vectorizer.transform([value])
                metadata_to_candidate_scores += (
                    metadata_matrix @ field_vector.T
                ).toarray().ravel()

        metadata_to_title_scores /= len(metadata_queries)
        metadata_to_candidate_scores /= len(metadata_queries)

        legacy_has_metadata = bundle.get("has_metadata")
        if legacy_has_metadata is None:
            legacy_has_metadata = bundle.get("has_keywords")
        if legacy_has_metadata is None:
            legacy_has_metadata = [bool(_metadata_text(*_record_metadata(item))) for item in items]
        has_metadata = np.asarray(legacy_has_metadata, dtype=bool)

        weights = bundle.get("weights", {})
        sem_w = float(weights.get("semantic", 0.0)) if semantic_scores is not None else 0.0
        metadata_title_w = float(weights.get(
            "query_metadata_to_title", weights.get("query_keyword_to_title", 0.40)))
        metadata_candidate_w = float(weights.get(
            "query_metadata_to_candidate_metadata",
            weights.get("query_keyword_to_candidate_keywords", 0.10)))
        if (min(sem_w, metadata_title_w, metadata_candidate_w) < 0
                or sem_w + metadata_title_w + metadata_candidate_w > 1):
            raise ValueError("Invalid title/topic/keyword similarity weights")

        title_w_without_candidate_metadata = 1.0 - sem_w - metadata_title_w
        scores = (title_w_without_candidate_metadata * title_scores
                  + metadata_title_w * metadata_to_title_scores)
        if semantic_scores is not None:
            scores += sem_w * semantic_scores
        if has_metadata.any():
            title_w_with_candidate_metadata = 1.0 - sem_w - metadata_title_w - metadata_candidate_w
            scores[has_metadata] = (
                title_w_with_candidate_metadata * title_scores[has_metadata]
                + metadata_title_w * metadata_to_title_scores[has_metadata]
                + metadata_candidate_w * metadata_to_candidate_scores[has_metadata]
            )
            if semantic_scores is not None:
                scores[has_metadata] += sem_w * semantic_scores[has_metadata]
    else:
        metadata_to_candidate_scores = np.zeros(count, dtype=float)
        has_metadata = np.zeros(count, dtype=bool)
        if semantic_scores is not None:
            sem_w = float(bundle.get("weights", {}).get("semantic", 0.05))
            if not 0 <= sem_w <= 1:
                raise ValueError("Invalid semantic similarity weight")
            scores = (1.0 - sem_w) * title_scores + sem_w * semantic_scores
        else:
            scores = title_scores

    return (
        scores,
        title_scores,
        semantic_scores,
        semantic_title_scores,
        topic_to_title_scores,
        keyword_to_title_scores,
        metadata_to_title_scores,
        metadata_to_candidate_scores,
        metadata_queries,
    )


def recommend(bundle, title=None, keywords=None, item_id=None, top_k=5,
              exclude_item_id=None, item_type=None, min_score=0.0, research_topic=None):
    """Recommend records using title, research topic, and keywords when available.

    Similarity scores rank text overlap; they are not calibrated probabilities,
    relevance judgments, or model accuracy.
    """
    if bundle.get("format") not in SUPPORTED_FORMATS:
        raise ValueError("Unsupported similarity model format")
    if type(top_k) is not int or not 1 <= top_k <= 50:
        raise ValueError("top_k must be an integer from 1 to 50")
    if item_id is not None:
        if not isinstance(item_id, str):
            raise ValueError("item_id must be a string")
        item_id = item_id.strip() or None
    if exclude_item_id is not None:
        if not isinstance(exclude_item_id, str):
            raise ValueError("exclude_item_id must be a string")
        exclude_item_id = exclude_item_id.strip() or None
    if item_type is not None:
        if not isinstance(item_type, str):
            raise ValueError("item_type must be 'publication' or 'project'")
        item_type = item_type.strip() or None
        if item_type is not None and item_type not in {"publication", "project"}:
            raise ValueError("item_type must be 'publication' or 'project'")
    if isinstance(min_score, bool) or not isinstance(min_score, (int, float)) or not 0.0 <= float(min_score) <= 1.0:
        raise ValueError("min_score must be a number between 0 and 1")
    min_score = float(min_score)
    items = bundle["items"]
    index = bundle["id_to_index"]
    canonical_titles = bundle.get("_runtime_normalized_titles")
    if canonical_titles is None:
        canonical_titles = [_cached_normalize_title(record["title"]) for record in items]
        bundle["_runtime_normalized_titles"] = canonical_titles
    query_topic = clean_text(_as_text(research_topic, field_name="research_topic"))
    query_keywords = clean_text(_as_text(keywords, field_name="keywords"))
    excluded_ids = {x for x in (item_id, exclude_item_id) if x is not None}
    excluded_titles = set()

    if item_id is not None:
        if item_id not in index:
            raise KeyError(f"Unknown item_id: {item_id}")
        source_idx = index[item_id]
        source = items[source_idx]
        title = source["title"]
        source_topic, source_keywords = _record_metadata(source)
        if research_topic is None:
            query_topic = source_topic
        if keywords is None:
            query_keywords = source_keywords
        excluded_titles.add(source["normalized_title"])
    if not isinstance(title, str) or not title.strip():
        raise ValueError("Provide a nonempty title or known item_id")

    title = clean_text(title).strip()
    if not title:
        raise ValueError("Title is empty after text cleanup")
    model_format = bundle.get("format")
    collapse_near_dupes = model_format in (
        "unib-content-similarity-7",
        "unib-content-similarity-8",
        "unib-content-similarity-9",
        "unib-content-similarity-10",
        "unib-content-similarity-11",
    )
    long_jacc = 0.82 if model_format in (
        "unib-content-similarity-9",
        "unib-content-similarity-10",
        "unib-content-similarity-11",
    ) else None
    if model_format == "unib-content-similarity-11":
        (
            scores,
            title_scores,
            semantic_scores,
            semantic_title_scores,
            topic_to_title_scores,
            keyword_to_title_scores,
            metadata_to_title_scores,
            metadata_to_candidate_scores,
            metadata_queries,
        ) = _score_v11(bundle, title, query_topic, query_keywords, item_type=item_type)
    elif model_format == "unib-content-similarity-10":
        (
            scores,
            title_scores,
            semantic_scores,
            semantic_title_scores,
            topic_to_title_scores,
            keyword_to_title_scores,
            metadata_to_title_scores,
            metadata_to_candidate_scores,
            metadata_queries,
        ) = _score_v10(bundle, title, query_topic, query_keywords, item_type=item_type)
    elif model_format == "unib-content-similarity-9":
        (
            scores,
            title_scores,
            semantic_scores,
            semantic_title_scores,
            topic_to_title_scores,
            keyword_to_title_scores,
            metadata_to_title_scores,
            metadata_to_candidate_scores,
            metadata_queries,
        ) = _score_v9(bundle, title, query_topic, query_keywords, item_type=item_type)
    elif model_format == "unib-content-similarity-8":
        (
            scores,
            title_scores,
            semantic_scores,
            semantic_title_scores,
            topic_to_title_scores,
            keyword_to_title_scores,
            metadata_to_title_scores,
            metadata_to_candidate_scores,
            metadata_queries,
        ) = _score_v8(bundle, title, query_topic, query_keywords)
    elif model_format == "unib-content-similarity-7":
        (
            scores,
            title_scores,
            semantic_scores,
            semantic_title_scores,
            topic_to_title_scores,
            keyword_to_title_scores,
            metadata_to_title_scores,
            metadata_to_candidate_scores,
            metadata_queries,
        ) = _score_v7(bundle, title, query_topic, query_keywords)
    elif model_format == "unib-content-similarity-6":
        (
            scores,
            title_scores,
            semantic_scores,
            semantic_title_scores,
            topic_to_title_scores,
            keyword_to_title_scores,
            metadata_to_title_scores,
            metadata_to_candidate_scores,
            metadata_queries,
        ) = _score_v6(bundle, title, query_topic, query_keywords)
    else:
        (
            scores,
            title_scores,
            semantic_scores,
            semantic_title_scores,
            topic_to_title_scores,
            keyword_to_title_scores,
            metadata_to_title_scores,
            metadata_to_candidate_scores,
            metadata_queries,
        ) = _score_legacy_v2_to_v5(bundle, title, query_topic, query_keywords)

    query_norm = normalize_title(title)
    if query_norm:
        excluded_titles.add(query_norm)
    q_terms = {x for x in re.findall(r"[\w]+", normalize_title(
        " ".join(x for x in (title, query_topic, query_keywords) if x)))
               if x not in STOP_WORDS}
    candidates = []
    for i, record in enumerate(items):
        if (record["item_id"] in excluded_ids or record["normalized_title"] in excluded_titles
                or canonical_titles[i] in excluded_titles):
            continue
        if collapse_near_dupes and any(_near_duplicate_titles(ex, canonical_titles[i], long_jaccard_threshold=long_jacc) for ex in excluded_titles):
            continue
        if item_type and record["item_type"] != item_type:
            continue
        score = float(scores[i])
        if score < min_score or score <= 0:
            continue
        record_topic, record_keywords = _record_metadata(record)
        doc_terms = {x for x in re.findall(r"[\w]+", normalize_title(
            " ".join(x for x in (record["title"], record_topic, record_keywords) if x)))
                     if x not in STOP_WORDS}
        shared = sorted(q_terms & doc_terms)
        candidates.append((score, record, shared, float(title_scores[i]),
                           float(metadata_to_candidate_scores[i]),
                           float(metadata_to_title_scores[i]), float(topic_to_title_scores[i]),
                           float(keyword_to_title_scores[i]),
                           float(semantic_title_scores[i]) if semantic_title_scores is not None else None,
                           float(semantic_scores[i]) if semantic_scores is not None else None))
    candidates.sort(key=lambda x: (-x[0], x[1]["item_id"]))
    results = []
    selected_norms_by_type = {}
    for (score, record, shared, title_score, metadata_score, metadata_title_score,
         topic_title_score, keyword_title_score, legacy_semantic_score, semantic_score) in candidates:
        if collapse_near_dupes:
            cand_norm = canonical_titles[index[record["item_id"]]]
            seen_norms = selected_norms_by_type.setdefault(record["item_type"], [])
            if any(_near_duplicate_titles(cand_norm, prev, long_jaccard_threshold=long_jacc) for prev in seen_norms):
                continue
            seen_norms.append(cand_norm)
        record_topic, record_keywords = _record_metadata(record)
        results.append({
            "item_id": record["item_id"],
            "title": record["title"],
            "item_type": record["item_type"],
            "year": record.get("year"),
            "venue": record.get("venue", ""),
            "contributors": record.get("contributors", []),
            "source_refs": record.get("source_refs", []),
            "research_topic": record_topic,
            "keywords": record_keywords,
            "similarity_score": round(score, 6),
            "similarity_percent": round(score * 100, 1),
            "title_similarity": round(title_score, 6),
            "research_topic_to_title_similarity": round(topic_title_score, 6) if query_topic else None,
            "keyword_to_title_similarity": round(keyword_title_score, 6) if query_keywords else None,
            "metadata_to_title_similarity": round(metadata_title_score, 6) if metadata_queries else None,
            "metadata_similarity": round(metadata_score, 6) if metadata_queries else None,
            "latent_semantic_similarity": round(semantic_score, 6) if semantic_score is not None else None,
            "keyword_similarity": round(metadata_score, 6) if metadata_queries else None,
            "shared_terms": shared[:8],
            "status": "candidate_recommendation",
        })
        if len(results) >= top_k:
            break
    return results
